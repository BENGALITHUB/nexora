import { randomUUID } from "node:crypto";
import { Types } from "mongoose";
import { ApiError } from "../../utils/apiError.js";
import {
    formatPdfCurrency,
    formatPdfDate,
    formatPdfDateTime,
    formatPdfPhone,
    generateNexoraPdf,
} from "../../utils/pdfGenerator.js";
import { sendManpowerEventEmail } from "../../services/email/email.service.js";
import { recordAuditLog } from "../admin/adminAuditLog.model.js";
import { BookingModel, ProviderNotificationModel } from "../providers/provider.model.js";
import { hasValidCoordinates } from "../matching/matching.service.js";
import { UserModel } from "../users/user.model.js";
import {
    GeneratedDocumentModel,
    ManpowerAssignmentModel,
    ManpowerOfferModel,
    ManpowerRequirementModel,
    RequirementStatusHistoryModel,
    WorkerAttendanceModel,
} from "./manpower.model.js";

const VALID_TRANSITIONS: Record<string, string[]> = {
    DRAFT: ["PENDING_REVIEW", "CANCELLED"],
    SUBMITTED: ["APPROVED", "REJECTED", "NEEDS_CLARIFICATION", "CANCELLED", "PENDING_REVIEW"],
    UNDER_REVIEW: ["APPROVED", "REJECTED", "NEEDS_CLARIFICATION", "CANCELLED"],
    PENDING_REVIEW: ["APPROVED", "REJECTED", "NEEDS_CLARIFICATION", "CANCELLED"],
    NEEDS_CLARIFICATION: ["PENDING_REVIEW", "APPROVED", "REJECTED", "CANCELLED"],
    APPROVED: ["SOURCING", "PARTIALLY_ASSIGNED", "ASSIGNED", "CANCELLED"],
    SOURCING: ["PARTIALLY_ASSIGNED", "ASSIGNED", "CANCELLED"],
    PARTIALLY_ASSIGNED: ["ASSIGNED", "SOURCING", "IN_PROGRESS", "CANCELLED"],
    ASSIGNED: ["IN_PROGRESS", "PARTIALLY_ASSIGNED", "CANCELLED"],
    IN_PROGRESS: ["COMPLETED"],
    COMPLETED: [],
    FULFILLED: [],
    REJECTED: [],
    CANCELLED: [],
};

function assertValidTransition(current: string, next: string): void {
    if (current === next) return;
    const allowed = VALID_TRANSITIONS[current] || [];
    if (!allowed.includes(next)) {
        throw new ApiError(
            409,
            "INVALID_STATUS_TRANSITION",
            `Cannot transition requirement from ${current} to ${next}.`
        );
    }
}

function computeEndDate(startDate: string, durationDays: number): string {
    const start = new Date(startDate);
    if (Number.isNaN(start.getTime())) return startDate;
    const end = new Date(start);
    end.setDate(end.getDate() + Math.max(0, durationDays - 1));
    return end.toISOString().slice(0, 10);
}

function datesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
    return aStart <= bEnd && bStart <= aEnd;
}

function haversineKm(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number
): number {
    const toRad = (d: number) => (d * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

async function addStatusHistory(params: {
    requirementId: string;
    previousState: string;
    nextState: string;
    actorId?: string | Types.ObjectId;
    actorRole: "customer" | "admin" | "provider" | "system";
    actorName: string;
    reason?: string;
}): Promise<void> {
    await RequirementStatusHistoryModel.create({
        requirementId: params.requirementId,
        previousState: params.previousState,
        nextState: params.nextState,
        actorId: params.actorId,
        actorRole: params.actorRole,
        actorName: params.actorName,
        reason: params.reason,
        timestamp: new Date(),
    });
}

async function notifyAdminsInAppAndEmail(params: {
    subject: string;
    message: string;
    requirementId: string;
    eventKey: string;
}): Promise<void> {
    const admins = await UserModel.find({ role: "admin", status: "active" })
        .select("_id email fullName")
        .lean();

    await Promise.allSettled(
        admins.map(async (admin) => {
            await ProviderNotificationModel.create({
                recipientId: admin._id,
                type: "ANNOUNCEMENT",
                title: params.subject,
                message: params.message,
                link: "/admin/manpower",
            }).catch(() => {});

            if (admin.email) {
                await sendManpowerEventEmail({
                    recipient: admin.email,
                    recipientId: admin._id as Types.ObjectId,
                    recipientName: admin.fullName || "NEXORA Admin",
                    subject: params.subject,
                    text: params.message,
                    idempotencyKey: `manpower:${params.requirementId}:${params.eventKey}:${admin._id}`,
                    metadata: { requirementId: params.requirementId },
                });
            }
        })
    );
}

async function notifyCustomerEmail(params: {
    customerId: Types.ObjectId;
    requirementId: string;
    subject: string;
    message: string;
    eventKey: string;
}): Promise<void> {
    const customer = await UserModel.findById(params.customerId)
        .select("_id email fullName")
        .lean();
    if (!customer) return;

    await ProviderNotificationModel.create({
        recipientId: customer._id,
        type: "ANNOUNCEMENT",
        title: params.subject,
        message: params.message,
        link: "/customer/manpower",
    }).catch(() => {});

    if (customer.email) {
        await sendManpowerEventEmail({
            recipient: customer.email,
            recipientId: customer._id as Types.ObjectId,
            recipientName: customer.fullName || "NEXORA Customer",
            subject: params.subject,
            text: params.message,
            idempotencyKey: `manpower:${params.requirementId}:${params.eventKey}:${customer._id}`,
            metadata: { requirementId: params.requirementId },
        });
    }
}

export class ManpowerService {
    async createRequirement(customerId: string, data: any) {
        const customer = await UserModel.findById(customerId).lean();
        if (!customer || customer.role !== "customer") {
            throw new ApiError(403, "FORBIDDEN", "Customer account required.");
        }

        if (data.idempotencyKey) {
            const existing = await ManpowerRequirementModel.findOne({
                customerId: customer._id,
                idempotencyKey: data.idempotencyKey,
            }).lean();
            if (existing) return existing;
        }

        const requirementId = `MPR-${new Date().getFullYear()}-${Math.floor(
            100000 + Math.random() * 900000
        )}`;
        const endDate =
            data.endDate || computeEndDate(data.requiredDate, data.durationDays || 1);

        const hasValidCoords =
            typeof data.latitude === "number" &&
            typeof data.longitude === "number" &&
            hasValidCoordinates(data.latitude, data.longitude);
        const location = hasValidCoords
            ? { type: "Point" as const, coordinates: [data.longitude, data.latitude] }
            : undefined;

        const docPayload = {
            requirementId,
            customerId: customer._id,
            customerName: customer.fullName,
            customerPhone: customer.mobile,
            customerEmail: customer.email,
            workTitle: data.workTitle,
            category: data.category,
            workType: `${data.workTitle} (${data.category})`,
            numWorkers: data.numWorkers,
            requiredSkills: data.requiredSkills || [],
            description: data.description,
            address: data.address,
            formattedAddress: data.formattedAddress || data.address,
            placeId: data.placeId,
            city: data.city || customer.location?.city || "Dinhata",
            district: data.district || customer.location?.district || "Cooch Behar",
            state: data.state || customer.location?.state || "West Bengal",
            pinCode: data.pinCode || customer.location?.pinCode || "736135",
            latitude: hasValidCoords ? data.latitude : undefined,
            longitude: hasValidCoords ? data.longitude : undefined,
            location,
            requiredDate: data.requiredDate,
            endDate,
            durationDays: data.durationDays || 1,
            workingHours: data.workingHours || "09:00 AM - 06:00 PM",
            dailyWagePerWorker: data.dailyWagePerWorker,
            budgetEstimated: data.budgetEstimated,
            specialInstructions: data.specialInstructions,
            supportingImages: data.supportingImages || [],
            status: "PENDING_REVIEW" as const,
            ...(data.idempotencyKey ? { idempotencyKey: data.idempotencyKey } : {}),
        };

        let created: any;
        try {
            created = await ManpowerRequirementModel.create(docPayload);
        } catch (err: any) {
            const mongoCode = err?.code ?? err?.cause?.code;
            if (mongoCode === 11000 && !data.idempotencyKey) {
                // Drop legacy compound sparse index that treated undefined idempotencyKey as null
                await ManpowerRequirementModel.collection
                    .dropIndex("customerId_1_idempotencyKey_1")
                    .catch(() => {});
                await ManpowerRequirementModel.syncIndexes().catch(() => {});
                created = await ManpowerRequirementModel.create(docPayload);
            } else {
                throw err;
            }
        }

        await addStatusHistory({
            requirementId: created.requirementId,
            previousState: "NEW",
            nextState: "PENDING_REVIEW",
            actorId: customer._id,
            actorRole: "customer",
            actorName: customer.fullName,
            reason: "Customer submitted manpower requirement for administrative review.",
        });

        await notifyAdminsInAppAndEmail({
            subject: `NEXORA — New Manpower Requirement ${created.requirementId}`,
            message: `${customer.fullName} requested ${created.numWorkers} workers (${created.category}) at ${created.address} starting ${created.requiredDate}. Estimated budget: ₹${created.budgetEstimated}.`,
            requirementId: created.requirementId,
            eventKey: "submitted",
        });

        return created.toObject();
    }

    async getCustomerRequirements(customerId: string) {
        const items = await ManpowerRequirementModel.find({ customerId })
            .sort({ createdAt: -1 })
            .lean();

        const reqIds = items.map((i) => i.requirementId);
        const [assignments, histories] = await Promise.all([
            ManpowerAssignmentModel.find({
                requirementId: { $in: reqIds },
                status: { $nin: ["REPLACED", "CANCELLED"] },
            })
                .select("requirementId assignmentId providerName category status dailyWage startDate endDate arrivedAt startedAt completedAt")
                .lean(),
            RequirementStatusHistoryModel.find({
                requirementId: { $in: reqIds },
            })
                .sort({ timestamp: -1 })
                .lean(),
        ]);

        return items.map((item) => {
            const reqAssignments = assignments.filter(
                (a) => a.requirementId === item.requirementId
            );
            const reqHistory = histories
                .filter((h) => h.requirementId === item.requirementId)
                .slice(0, 8);
            const sup = item.supervisor;
            const safeSupervisor = sup?.name
                ? {
                      name: sup.name,
                      role: sup.role || "Field Supervisor",
                      responsibilities: sup.responsibilities,
                      status: sup.status || "ASSIGNED",
                      phone: sup.shareContactWithCustomer ? sup.phone : undefined,
                      assignedAt: sup.assignedAt,
                  }
                : null;

            return {
                ...item,
                id: String(item._id),
                assignedWorkersCount: reqAssignments.length,
                assignments: reqAssignments,
                supervisor: safeSupervisor,
                history: reqHistory,
            };
        });
    }

    async getRequirementDossier(
        requirementId: string,
        actor: { id: string; role: string }
    ) {
        const query = Types.ObjectId.isValid(requirementId)
            ? { $or: [{ requirementId }, { _id: requirementId }] }
            : { requirementId };

        const reqDoc = await ManpowerRequirementModel.findOne(query).lean();
        if (!reqDoc) {
            throw new ApiError(404, "REQUIREMENT_NOT_FOUND", "Manpower requirement not found.");
        }

        if (actor.role === "customer" && String(reqDoc.customerId) !== actor.id) {
            throw new ApiError(403, "FORBIDDEN", "You can only view your own manpower requirements.");
        }

        if (actor.role === "provider") {
            const [hasOffer, hasAssignment] = await Promise.all([
                ManpowerOfferModel.exists({
                    requirementId: reqDoc.requirementId,
                    providerId: actor.id,
                }),
                ManpowerAssignmentModel.exists({
                    requirementId: reqDoc.requirementId,
                    providerId: actor.id,
                }),
            ]);
            if (!hasOffer && !hasAssignment) {
                throw new ApiError(403, "FORBIDDEN", "You are not authorized to view this requirement.");
            }
        }

        const [offers, assignments, attendance, history, documents] =
            await Promise.all([
                ManpowerOfferModel.find({ requirementId: reqDoc.requirementId })
                    .sort({ createdAt: -1 })
                    .lean(),
                ManpowerAssignmentModel.find({ requirementId: reqDoc.requirementId })
                    .sort({ createdAt: -1 })
                    .lean(),
                WorkerAttendanceModel.find({ requirementId: reqDoc.requirementId })
                    .sort({ date: -1, createdAt: -1 })
                    .lean(),
                RequirementStatusHistoryModel.find({
                    requirementId: reqDoc.requirementId,
                })
                    .sort({ timestamp: -1 })
                    .lean(),
                GeneratedDocumentModel.find({
                    requirementId: reqDoc.requirementId,
                })
                    .sort({ generatedAt: -1 })
                    .lean(),
            ]);

        return {
            requirement: reqDoc,
            offers: actor.role === "admin" ? offers : [],
            assignments:
                actor.role === "provider"
                    ? assignments.filter((a) => String(a.providerId) === actor.id)
                    : assignments,
            attendance:
                actor.role === "provider"
                    ? attendance.filter((a) => String(a.providerId) === actor.id)
                    : attendance,
            history,
            documents,
        };
    }

    async customerConfirmCompletion(
        requirementId: string,
        customerId: string,
        note?: string
    ) {
        const customer = await UserModel.findById(customerId).lean();
        if (!customer) throw new ApiError(403, "FORBIDDEN", "Customer account required.");

        const reqDoc = await ManpowerRequirementModel.findOne({
            requirementId,
            customerId: customer._id,
        });
        if (!reqDoc) {
            throw new ApiError(404, "REQUIREMENT_NOT_FOUND", "Manpower requirement not found.");
        }

        if (reqDoc.status === "COMPLETED" || reqDoc.status === "FULFILLED") {
            return reqDoc.toObject();
        }

        if (!["IN_PROGRESS", "ASSIGNED", "PARTIALLY_ASSIGNED"].includes(reqDoc.status)) {
            throw new ApiError(
                409,
                "COMPLETION_NOT_ALLOWED",
                `Requirement in status ${reqDoc.status} cannot be confirmed as completed.`
            );
        }

        const activeAssignments = await ManpowerAssignmentModel.find({
            requirementId: reqDoc.requirementId,
            status: { $nin: ["REPLACED", "CANCELLED"] },
        }).lean();

        const hasStartedOrCompleted =
            activeAssignments.length > 0 &&
            activeAssignments.some((a) =>
                ["IN_PROGRESS", "COMPLETED", "ARRIVED"].includes(a.status)
            );
        if (!hasStartedOrCompleted && !reqDoc.workCompletedAt) {
            throw new ApiError(
                409,
                "WORK_NOT_STARTED",
                "Workers have not recorded arrival or work completion yet."
            );
        }

        const prevStatus = reqDoc.status;
        reqDoc.status = "COMPLETED";
        reqDoc.workCompletedAt = reqDoc.workCompletedAt || new Date();
        reqDoc.customerConfirmedAt = new Date();
        reqDoc.customerConfirmationNote =
            note || "Customer confirmed satisfactory manpower completion.";
        await reqDoc.save();

        await ManpowerAssignmentModel.updateMany(
            {
                requirementId: reqDoc.requirementId,
                status: { $in: ["CONFIRMED", "DISPATCHED", "ARRIVED", "IN_PROGRESS"] },
            },
            { $set: { status: "COMPLETED", completedAt: new Date() } }
        );

        await addStatusHistory({
            requirementId: reqDoc.requirementId,
            previousState: prevStatus,
            nextState: "COMPLETED",
            actorId: customer._id,
            actorRole: "customer",
            actorName: customer.fullName,
            reason: reqDoc.customerConfirmationNote,
        });

        await notifyAdminsInAppAndEmail({
            subject: `NEXORA — Requirement ${reqDoc.requirementId} Confirmed Complete`,
            message: `Customer ${customer.fullName} confirmed completion for manpower requirement ${reqDoc.requirementId}.`,
            requirementId: reqDoc.requirementId,
            eventKey: "customer_confirmed",
        });

        return reqDoc.toObject();
    }

    async customerCancelRequirement(
        requirementId: string,
        customerId: string,
        reason?: string
    ) {
        const customer = await UserModel.findById(customerId).lean();
        const reqDoc = await ManpowerRequirementModel.findOne({
            requirementId,
            customerId,
        });
        if (!reqDoc) {
            throw new ApiError(404, "REQUIREMENT_NOT_FOUND", "Manpower requirement not found.");
        }
        if (reqDoc.dispatchedAt || ["IN_PROGRESS", "COMPLETED", "FULFILLED"].includes(reqDoc.status)) {
            throw new ApiError(
                409,
                "CANNOT_CANCEL_DISPATCHED",
                "Cannot cancel after crew has been dispatched or work has started."
            );
        }
        const prev = reqDoc.status;
        assertValidTransition(prev, "CANCELLED");
        reqDoc.status = "CANCELLED";
        await reqDoc.save();

        await ManpowerOfferModel.updateMany(
            { requirementId: reqDoc.requirementId, status: "PENDING" },
            { $set: { status: "WITHDRAWN" } }
        );

        await addStatusHistory({
            requirementId: reqDoc.requirementId,
            previousState: prev,
            nextState: "CANCELLED",
            actorId: customer?._id,
            actorRole: "customer",
            actorName: customer?.fullName || "Customer",
            reason: reason || "Cancelled by customer before dispatch.",
        });

        return reqDoc.toObject();
    }

    async adminGetStats() {
        const todayStr = new Date().toISOString().slice(0, 10);

        const [requirements, activeAssignmentsToday] = await Promise.all([
            ManpowerRequirementModel.find().lean(),
            ManpowerAssignmentModel.countDocuments({
                status: { $in: ["DISPATCHED", "ARRIVED", "IN_PROGRESS"] },
                startDate: { $lte: todayStr },
                endDate: { $gte: todayStr },
            }),
        ]);

        const activeStatuses = new Set([
            "PENDING_REVIEW",
            "SUBMITTED",
            "UNDER_REVIEW",
            "APPROVED",
            "SOURCING",
            "PARTIALLY_ASSIGNED",
            "ASSIGNED",
            "IN_PROGRESS",
            "NEEDS_CLARIFICATION",
        ]);

        const activeContracts = requirements.filter((r) => activeStatuses.has(r.status)).length;
        const pendingRequirements = requirements.filter((r) =>
            ["PENDING_REVIEW", "SUBMITTED", "UNDER_REVIEW"].includes(r.status)
        ).length;
        const partiallyAssigned = requirements.filter(
            (r) => r.status === "PARTIALLY_ASSIGNED"
        ).length;

        const nonCancelled = requirements.filter(
            (r) => !["REJECTED", "CANCELLED"].includes(r.status)
        );
        const totalWorkersRequested = nonCancelled.reduce(
            (sum, r) => sum + (r.numWorkers || 0),
            0
        );
        const wageSamples = nonCancelled
            .map((r) => r.dailyWagePerWorker)
            .filter((w): w is number => typeof w === "number" && w > 0);
        const averageDailyWage =
            wageSamples.length > 0
                ? Math.round(wageSamples.reduce((a, b) => a + b, 0) / wageSamples.length)
                : 0;

        const estimatedGmv = nonCancelled.reduce(
            (sum, r) => sum + (r.budgetEstimated || 0),
            0
        );
        const completedGmv = requirements
            .filter((r) => r.status === "COMPLETED" || r.status === "FULFILLED")
            .reduce((sum, r) => sum + (r.budgetEstimated || 0), 0);

        return {
            activeContracts,
            pendingRequirements,
            partiallyAssigned,
            totalWorkersRequested,
            totalDeployedToday: activeAssignmentsToday,
            averageDailyWage,
            manpowerGmvEstimated: estimatedGmv,
            manpowerGmvCompleted: completedGmv,
            totalRequirements: requirements.length,
        };
    }

    async adminGetDirectory(query: {
        page?: number;
        limit?: number;
        search?: string;
        status?: string;
        category?: string;
        region?: string;
        sortBy?: string;
        sortOrder?: "asc" | "desc";
    }) {
        const page = Math.max(1, Number(query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
        const filter: Record<string, unknown> = {};

        if (query.status && query.status !== "ALL") {
            filter.status = query.status;
        }
        if (query.category && query.category !== "ALL") {
            filter.category = query.category;
        }
        if (query.region && query.region !== "ALL") {
            const regRegex = new RegExp(
                `^${query.region.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
                "i"
            );
            filter.$and = [
                ...(Array.isArray(filter.$and) ? (filter.$and as any[]) : []),
                { $or: [{ city: regRegex }, { district: regRegex }] },
            ];
        }
        if (query.search?.trim()) {
            const regex = new RegExp(query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
            filter.$or = [
                { requirementId: regex },
                { customerName: regex },
                { workTitle: regex },
                { workType: regex },
                { category: regex },
                { address: regex },
                { city: regex },
            ];
        }

        const allowedSortFields = new Set([
            "createdAt",
            "budgetEstimated",
            "numWorkers",
            "requiredDate",
            "status",
        ]);
        const sortField =
            query.sortBy && allowedSortFields.has(query.sortBy)
                ? query.sortBy
                : "createdAt";
        const sortDir = query.sortOrder === "asc" ? 1 : -1;

        const [items, totalCount] = await Promise.all([
            ManpowerRequirementModel.find(filter)
                .sort({ [sortField]: sortDir })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            ManpowerRequirementModel.countDocuments(filter),
        ]);

        return {
            items,
            pagination: {
                page,
                limit,
                totalCount,
                totalPages: Math.ceil(totalCount / limit) || 1,
            },
        };
    }

    async adminReviewRequirement(
        requirementId: string,
        admin: { id: string; fullName: string; email: string },
        input: { decision: "APPROVED" | "REJECTED" | "NEEDS_CLARIFICATION"; reason?: string; remarks?: string },
        ip = "127.0.0.1"
    ) {
        const reqDoc = await ManpowerRequirementModel.findOne({ requirementId });
        if (!reqDoc) {
            throw new ApiError(404, "REQUIREMENT_NOT_FOUND", "Manpower requirement not found.");
        }

        if (input.decision === "REJECTED" && (!input.reason || input.reason.trim().length < 5)) {
            throw new ApiError(
                400,
                "REJECTION_REASON_REQUIRED",
                "A rejection reason of at least 5 characters is required."
            );
        }

        const prevStatus = reqDoc.status;
        assertValidTransition(prevStatus, input.decision);

        reqDoc.status = input.decision;
        reqDoc.reviewedBy = new Types.ObjectId(admin.id);
        reqDoc.reviewedByName = admin.fullName;
        reqDoc.reviewedAt = new Date();
        reqDoc.reviewAction = input.decision;
        if (input.remarks) reqDoc.adminRemarks = input.remarks;
        if (input.decision === "REJECTED") {
            reqDoc.rejectionReason = input.reason;
        } else if (input.decision === "NEEDS_CLARIFICATION") {
            reqDoc.clarificationNote = input.reason || input.remarks;
        }
        await reqDoc.save();

        await addStatusHistory({
            requirementId: reqDoc.requirementId,
            previousState: prevStatus,
            nextState: input.decision,
            actorId: admin.id,
            actorRole: "admin",
            actorName: admin.fullName,
            reason: input.reason || input.remarks || `Admin ${input.decision.toLowerCase()}`,
        });

        await recordAuditLog({
            admin,
            action: `MANPOWER_${input.decision}`,
            module: "Manpower Requirements",
            recordId: reqDoc.requirementId,
            reason: input.reason || input.remarks || `Admin marked requirement as ${input.decision}`,
            details: { previousState: prevStatus, nextState: input.decision },
            ip,
        });

        const statusLabel =
            input.decision === "APPROVED"
                ? "Approved for Worker Sourcing"
                : input.decision === "REJECTED"
                  ? "Rejected"
                  : "Clarification Requested";

        await notifyCustomerEmail({
            customerId: reqDoc.customerId,
            requirementId: reqDoc.requirementId,
            subject: `NEXORA — Manpower Requirement ${reqDoc.requirementId}: ${statusLabel}`,
            message:
                input.decision === "APPROVED"
                    ? `Your manpower requirement (${reqDoc.workTitle || reqDoc.workType}) for ${reqDoc.numWorkers} workers has been approved. Our operations desk is now sourcing verified workers.`
                    : input.decision === "REJECTED"
                      ? `Your manpower requirement (${reqDoc.requirementId}) was not approved. Reason: ${input.reason}`
                      : `Our team requested clarification on requirement ${reqDoc.requirementId}: ${input.reason || input.remarks}`,
            eventKey: `review_${input.decision.toLowerCase()}`,
        });

        return reqDoc.toObject();
    }

    async findEligibleWorkers(
        requirementId: string,
        options?: { round?: 1 | 2 | 3; maxRadiusKm?: number }
    ) {
        const reqDoc: any = await ManpowerRequirementModel.findOne({ requirementId }).lean();
        if (!reqDoc) {
            throw new ApiError(404, "REQUIREMENT_NOT_FOUND", "Manpower requirement not found.");
        }

        const startDate = reqDoc.requiredDate;
        const endDate =
            reqDoc.endDate || computeEndDate(reqDoc.requiredDate, reqDoc.durationDays || 1);

        const reqCoords = reqDoc.location?.coordinates;
        const reqLat =
            typeof reqDoc.latitude === "number"
                ? reqDoc.latitude
                : Array.isArray(reqCoords) && reqCoords.length === 2
                  ? Number(reqCoords[1])
                  : null;
        const reqLng =
            typeof reqDoc.longitude === "number"
                ? reqDoc.longitude
                : Array.isArray(reqCoords) && reqCoords.length === 2
                  ? Number(reqCoords[0])
                  : null;
        const coordsValid = hasValidCoordinates(reqLat, reqLng);

        let minKm = 0;
        let maxKm = options?.maxRadiusKm;
        if (options?.round === 1) {
            minKm = 0;
            maxKm = 5;
        } else if (options?.round === 2) {
            minKm = 5;
            maxKm = 10;
        } else if (options?.round === 3) {
            minKm = 10;
            maxKm = 20;
        }

        const baseProviderQuery: Record<string, unknown> = {
            role: "provider",
            status: "active",
            accountStatus: { $in: ["active", null] },
            approvalStatus: "approved",
            "providerProfile.kycStatus": "verified",
            "providerProfile.isAvailable": true,
            "providerProfile.availability": { $ne: "unavailable" },
            "providerProfile.supportsGroupManpower": { $ne: false },
        };

        const loadProviders = async (): Promise<any[]> => {
            if (coordsValid && maxKm) {
                try {
                    const geoNear: Record<string, unknown> = {
                        near: { type: "Point", coordinates: [reqLng as number, reqLat as number] },
                        distanceField: "geoDistanceMeters",
                        maxDistance: maxKm * 1000,
                        spherical: true,
                        query: baseProviderQuery,
                    };
                    if (minKm > 0) {
                        geoNear.minDistance = minKm * 1000;
                    }
                    return await UserModel.aggregate([
                        { $geoNear: geoNear as any },
                        {
                            $project: {
                                fullName: 1,
                                mobile: 1,
                                email: 1,
                                location: 1,
                                providerProfile: 1,
                                geoDistanceMeters: 1,
                            },
                        },
                    ]);
                } catch {
                    // Fallback to standard query if 2dsphere index unavailable in unit tests
                }
            }
            return UserModel.find(baseProviderQuery)
                .select("fullName mobile email location providerProfile")
                .lean();
        };

        const [providers, existingOffers, overlappingAssignments, conflictingBookings, admins] =
            await Promise.all([
                loadProviders(),
                ManpowerOfferModel.find({ requirementId: reqDoc.requirementId }).lean(),
                ManpowerAssignmentModel.find({
                    status: { $in: ["CONFIRMED", "DISPATCHED", "ARRIVED", "IN_PROGRESS"] },
                })
                    .select("providerId requirementId startDate endDate")
                    .lean(),
                BookingModel.find({
                    scheduledDate: startDate,
                    status: {
                        $in: [
                            "PROVIDER_ASSIGNED",
                            "PROVIDER_ACCEPTED",
                            "PROVIDER_EN_ROUTE",
                            "PROVIDER_ARRIVED",
                            "SERVICE_STARTED",
                        ],
                    },
                } as Record<string, any>)
                    .select("providerId")
                    .lean(),
                UserModel.find({ role: "admin", status: "active" })
                    .select("fullName mobile email role")
                    .lean(),
            ]);

        const busyBookingProviders = new Set(
            (conflictingBookings as any[]).map((b) => String(b.providerId))
        );

        const offerByProvider = new Map<string, any>();
        for (const o of existingOffers) {
            offerByProvider.set(String(o.providerId), o);
        }

        const reqSkills = new Set(
            (reqDoc.requiredSkills || []).map((s: string) => s.toLowerCase())
        );

        const eligibleWorkers = providers
            .filter((p) => {
                if (busyBookingProviders.has(String(p._id))) {
                    return false;
                }
                const busy = overlappingAssignments.some(
                    (a) =>
                        String(a.providerId) === String(p._id) &&
                        a.requirementId !== reqDoc.requirementId &&
                        datesOverlap(startDate, endDate, a.startDate, a.endDate)
                );
                return !busy;
            })
            .map((p) => {
                const pp = (p.providerProfile || {}) as Record<string, any>;
                const catMatch =
                    pp.mainCategory?.toLowerCase() ===
                        (reqDoc.category || "").toLowerCase() ||
                    (pp.additionalCategories || []).some(
                        (c: string) =>
                            c.toLowerCase() === (reqDoc.category || "").toLowerCase()
                    );
                const skillsMatched = (pp.skills || []).filter((s: string) =>
                    reqSkills.has(s.toLowerCase())
                ).length;

                let distanceKm: number | null = null;
                const provCoords = pp.coordinates?.coordinates;
                const provCoordsValid =
                    Array.isArray(provCoords) &&
                    provCoords.length === 2 &&
                    hasValidCoordinates(provCoords[1], provCoords[0]);
                if (typeof p.geoDistanceMeters === "number" && Number.isFinite(p.geoDistanceMeters)) {
                    distanceKm = Math.round((p.geoDistanceMeters / 1000) * 10) / 10;
                } else if (coordsValid && provCoordsValid) {
                    distanceKm = haversineKm(
                        reqLat as number,
                        reqLng as number,
                        provCoords[1],
                        provCoords[0]
                    );
                }

                const travelRadiusKm =
                    typeof pp.travelRadiusKm === "number" ? pp.travelRadiusKm : null;
                const roundBand =
                    distanceKm === null
                        ? null
                        : distanceKm <= 5
                          ? 1
                          : distanceKm <= 10
                            ? 2
                            : distanceKm <= 20
                              ? 3
                              : null;

                const existingOffer = offerByProvider.get(String(p._id));

                return {
                    id: String(p._id),
                    fullName: p.fullName,
                    mobile: p.mobile,
                    city: p.location?.city || pp.serviceArea || "Dinhata",
                    mainCategory: pp.mainCategory || "General Helper / Labour",
                    skills: pp.skills || [],
                    yearsExperience: pp.yearsExperience || 0,
                    expectedCharges: pp.expectedCharges || 500,
                    averageRating: pp.averageRating || 5.0,
                    categoryMatch: catMatch,
                    skillsMatched,
                    distanceKm,
                    travelRadiusKm,
                    roundBand,
                    isAvailable: pp.isAvailable !== false,
                    latitude: provCoordsValid ? Number(provCoords[1]) : null,
                    longitude: provCoordsValid ? Number(provCoords[0]) : null,
                    offerStatus: existingOffer?.status || null,
                };
            })
            .filter((w) => {
                if (
                    coordsValid &&
                    typeof w.travelRadiusKm === "number" &&
                    w.distanceKm !== null &&
                    w.distanceKm > w.travelRadiusKm
                ) {
                    return false;
                }
                if (minKm > 0 && coordsValid) {
                    if (w.distanceKm === null || w.distanceKm <= minKm) return false;
                }
                if (maxKm !== undefined && coordsValid) {
                    if (w.distanceKm === null || w.distanceKm > maxKm) return false;
                }
                return true;
            })
            .sort((a, b) => {
                if (a.categoryMatch !== b.categoryMatch) return a.categoryMatch ? -1 : 1;
                if (a.skillsMatched !== b.skillsMatched) return b.skillsMatched - a.skillsMatched;
                if (a.distanceKm !== null && b.distanceKm !== null) {
                    return a.distanceKm - b.distanceKm;
                }
                return b.yearsExperience - a.yearsExperience;
            });

        const eligibleSupervisors = [
            ...admins.map((a) => ({
                id: String(a._id),
                fullName: a.fullName,
                mobile: a.mobile,
                roleLabel: "Operations Admin",
            })),
            ...providers.map((p) => ({
                id: String(p._id),
                fullName: p.fullName,
                mobile: p.mobile,
                roleLabel: `Verified ${p.providerProfile?.mainCategory || "Provider"}`,
            })),
        ];

        return {
            missingCoordinates: !coordsValid,
            workSite: {
                requirementId: reqDoc.requirementId,
                workTitle: reqDoc.workTitle || reqDoc.workType,
                category: reqDoc.category,
                address: reqDoc.formattedAddress || reqDoc.address,
                latitude: coordsValid ? reqLat : null,
                longitude: coordsValid ? reqLng : null,
            },
            eligibleWorkers,
            eligibleSupervisors,
        };
    }

    async sendOffersToWorkers(
        requirementId: string,
        admin: { id: string; fullName: string; email: string },
        providerIds: string[],
        offeredDailyWage?: number
    ) {
        const reqDoc = await ManpowerRequirementModel.findOne({ requirementId });
        if (!reqDoc) {
            throw new ApiError(404, "REQUIREMENT_NOT_FOUND", "Manpower requirement not found.");
        }
        if (!["APPROVED", "SOURCING", "PARTIALLY_ASSIGNED"].includes(reqDoc.status)) {
            throw new ApiError(
                409,
                "REQUIREMENT_NOT_ELIGIBLE",
                `Requirement must be APPROVED or SOURCING before sending worker offers (current: ${reqDoc.status}).`
            );
        }

        const startDate = reqDoc.requiredDate;
        const endDate =
            reqDoc.endDate || computeEndDate(reqDoc.requiredDate, reqDoc.durationDays || 1);
        const wage = offeredDailyWage ?? reqDoc.dailyWagePerWorker ?? 500;

        const providers = await UserModel.find({
            _id: { $in: providerIds },
            role: "provider",
            status: "active",
            approvalStatus: "approved",
            "providerProfile.kycStatus": "verified",
        }).lean();

        const createdOffers: any[] = [];

        for (const provider of providers) {
            const hasOverlap = await ManpowerAssignmentModel.exists({
                providerId: provider._id,
                requirementId: { $ne: reqDoc.requirementId },
                status: { $in: ["CONFIRMED", "DISPATCHED", "ARRIVED", "IN_PROGRESS"] },
                startDate: { $lte: endDate },
                endDate: { $gte: startDate },
            });
            if (hasOverlap) continue;

            const offer = await ManpowerOfferModel.findOneAndUpdate(
                { requirementId: reqDoc.requirementId, providerId: provider._id },
                {
                    $setOnInsert: {
                        offerId: `MPO-${randomUUID().slice(0, 8).toUpperCase()}`,
                        requirementId: reqDoc.requirementId,
                        requirementRef: reqDoc._id,
                        providerId: provider._id,
                        providerName: provider.fullName,
                        providerPhone: provider.mobile,
                        category: reqDoc.category || "General Helper / Labour",
                        workTitle: reqDoc.workTitle || reqDoc.workType,
                        workLocation: `${reqDoc.address}, ${reqDoc.city}`,
                        startDate,
                        endDate,
                        durationDays: reqDoc.durationDays || 1,
                        workingHours: reqDoc.workingHours || "09:00 AM - 06:00 PM",
                        offeredDailyWage: wage,
                        description: reqDoc.description,
                        status: "PENDING",
                        sentBy: admin.id,
                    },
                },
                { upsert: true, returnDocument: "after" }
            );
            createdOffers.push(offer);

            await ProviderNotificationModel.create({
                recipientId: provider._id,
                type: "OFFER",
                title: `New Manpower Job Offer (${reqDoc.requirementId})`,
                message: `${reqDoc.workTitle || reqDoc.workType} at ${reqDoc.address} from ${startDate} (${reqDoc.durationDays}d) at ₹${wage}/day.`,
                link: "/provider/requests",
            }).catch(() => {});

            if (provider.email) {
                await sendManpowerEventEmail({
                    recipient: provider.email,
                    recipientId: provider._id as Types.ObjectId,
                    recipientName: provider.fullName,
                    subject: `NEXORA — New Manpower Assignment Offer (${reqDoc.requirementId})`,
                    text: `You have a new manpower job offer: ${reqDoc.workTitle || reqDoc.workType} at ${reqDoc.address} starting ${startDate} for ${reqDoc.durationDays} day(s) at ₹${wage}/day. Sign in to your Provider Dashboard to accept or decline.`,
                    idempotencyKey: `manpower:${reqDoc.requirementId}:offer:${provider._id}`,
                    metadata: { requirementId: reqDoc.requirementId },
                });
            }
        }

        if (reqDoc.status === "APPROVED" && createdOffers.length > 0) {
            reqDoc.status = "SOURCING";
            await reqDoc.save();
            await addStatusHistory({
                requirementId: reqDoc.requirementId,
                previousState: "APPROVED",
                nextState: "SOURCING",
                actorId: admin.id,
                actorRole: "admin",
                actorName: admin.fullName,
                reason: `Dispatched assignment offers to ${createdOffers.length} eligible worker(s).`,
            });
        }

        return createdOffers;
    }

    async providerGetOffers(providerId: string) {
        return ManpowerOfferModel.find({ providerId })
            .sort({ createdAt: -1 })
            .lean();
    }

    async providerRespondToOffer(
        offerId: string,
        providerId: string,
        action: "accept" | "decline",
        reason?: string
    ) {
        const provider = await UserModel.findById(providerId).lean();
        if (!provider || provider.role !== "provider" || provider.status !== "active") {
            throw new ApiError(403, "FORBIDDEN", "Active provider account required.");
        }
        if (action === "accept" && provider.providerProfile?.kycStatus !== "verified") {
            throw new ApiError(
                403,
                "KYC_REQUIRED",
                "KYC verification is required before accepting manpower offers."
            );
        }

        const existing = await ManpowerOfferModel.findOne({ offerId, providerId }).lean();
        if (!existing) {
            throw new ApiError(404, "OFFER_NOT_FOUND", "Manpower offer not found.");
        }
        if (existing.status !== "PENDING") {
            throw new ApiError(
                409,
                "OFFER_ALREADY_RESPONDED",
                `Offer has already been marked as ${existing.status}.`
            );
        }

        if (action === "accept") {
            const endDate =
                existing.endDate ||
                computeEndDate(existing.startDate, existing.durationDays || 1);
            const hasOverlap = await ManpowerAssignmentModel.exists({
                providerId,
                requirementId: { $ne: existing.requirementId },
                status: { $in: ["CONFIRMED", "DISPATCHED", "ARRIVED", "IN_PROGRESS"] },
                startDate: { $lte: endDate },
                endDate: { $gte: existing.startDate },
            });
            if (hasOverlap) {
                throw new ApiError(
                    409,
                    "SCHEDULE_OVERLAP",
                    "You already have an overlapping confirmed manpower assignment on these dates."
                );
            }
        }

        const nextOfferStatus = action === "accept" ? "ACCEPTED" : "DECLINED";
        const updated = await ManpowerOfferModel.findOneAndUpdate(
            { offerId, providerId, status: "PENDING" },
            {
                $set: {
                    status: nextOfferStatus,
                    respondedAt: new Date(),
                    ...(action === "decline" && reason ? { declineReason: reason } : {}),
                },
            },
            { returnDocument: "after" }
        ).lean();

        if (!updated) {
            throw new ApiError(409, "OFFER_ALREADY_RESPONDED", "Offer was already processed.");
        }

        await notifyAdminsInAppAndEmail({
            subject: `NEXORA — Offer ${nextOfferStatus} (${existing.requirementId})`,
            message: `${provider.fullName} ${action === "accept" ? "accepted" : "declined"} manpower offer ${offerId} for ${existing.requirementId}.`,
            requirementId: existing.requirementId,
            eventKey: `offer_${nextOfferStatus.toLowerCase()}_${providerId}`,
        });

        return updated;
    }

    async adminConfirmCrew(
        requirementId: string,
        admin: { id: string; fullName: string; email: string },
        providerIds: string[],
        ip = "127.0.0.1"
    ) {
        const reqDoc = await ManpowerRequirementModel.findOne({ requirementId });
        if (!reqDoc) {
            throw new ApiError(404, "REQUIREMENT_NOT_FOUND", "Manpower requirement not found.");
        }
        if (
            !["APPROVED", "SOURCING", "PARTIALLY_ASSIGNED", "ASSIGNED"].includes(
                reqDoc.status
            )
        ) {
            throw new ApiError(
                409,
                "INVALID_REQUIREMENT_STATE",
                `Cannot assign crew when requirement status is ${reqDoc.status}.`
            );
        }

        const startDate = reqDoc.requiredDate;
        const endDate =
            reqDoc.endDate || computeEndDate(reqDoc.requiredDate, reqDoc.durationDays || 1);

        const providers = await UserModel.find({
            _id: { $in: providerIds },
            role: "provider",
            status: "active",
            approvalStatus: "approved",
            "providerProfile.kycStatus": "verified",
        }).lean();

        if (providers.length === 0) {
            throw new ApiError(400, "NO_ELIGIBLE_WORKERS", "No eligible verified workers selected.");
        }

        const confirmedList: any[] = [];
        for (const provider of providers) {
            const alreadyAssigned = await ManpowerAssignmentModel.findOne({
                requirementId: reqDoc.requirementId,
                providerId: provider._id,
                status: { $nin: ["REPLACED", "CANCELLED"] },
            }).lean();
            if (alreadyAssigned) {
                confirmedList.push(alreadyAssigned);
                continue;
            }

            const overlap = await ManpowerAssignmentModel.exists({
                providerId: provider._id,
                requirementId: { $ne: reqDoc.requirementId },
                status: { $in: ["CONFIRMED", "DISPATCHED", "ARRIVED", "IN_PROGRESS"] },
                startDate: { $lte: endDate },
                endDate: { $gte: startDate },
            });
            if (overlap) {
                throw new ApiError(
                    409,
                    "WORKER_SCHEDULE_CONFLICT",
                    `${provider.fullName} already has an overlapping assignment on ${startDate}–${endDate}.`
                );
            }

            const assignment = await ManpowerAssignmentModel.create({
                assignmentId: `MPA-${randomUUID().slice(0, 8).toUpperCase()}`,
                requirementId: reqDoc.requirementId,
                requirementRef: reqDoc._id,
                providerId: provider._id,
                providerName: provider.fullName,
                providerPhone: provider.mobile,
                category: reqDoc.category || "General Helper / Labour",
                roleTitle: "Verified Labourer",
                dailyWage: reqDoc.dailyWagePerWorker || 500,
                startDate,
                endDate,
                workingHours: reqDoc.workingHours || "09:00 AM - 06:00 PM",
                status: "CONFIRMED",
                confirmedAt: new Date(),
            });
            confirmedList.push(assignment);

            await ManpowerOfferModel.updateOne(
                { requirementId: reqDoc.requirementId, providerId: provider._id },
                { $set: { status: "CONFIRMED", respondedAt: new Date() } }
            );

            await ProviderNotificationModel.create({
                recipientId: provider._id,
                type: "BOOKING",
                title: `Crew Assignment Confirmed (${reqDoc.requirementId})`,
                message: `You are confirmed for ${reqDoc.workTitle || reqDoc.workType} at ${reqDoc.address} starting ${startDate}.`,
                link: "/provider/bookings",
            }).catch(() => {});
        }

        const totalActive = await ManpowerAssignmentModel.countDocuments({
            requirementId: reqDoc.requirementId,
            status: { $nin: ["REPLACED", "CANCELLED"] },
        });

        const prevStatus = reqDoc.status;
        const nextStatus =
            totalActive >= reqDoc.numWorkers ? "ASSIGNED" : "PARTIALLY_ASSIGNED";
        reqDoc.assignedWorkersCount = totalActive;
        reqDoc.status = nextStatus;
        await reqDoc.save();

        await addStatusHistory({
            requirementId: reqDoc.requirementId,
            previousState: prevStatus,
            nextState: nextStatus,
            actorId: admin.id,
            actorRole: "admin",
            actorName: admin.fullName,
            reason: `Confirmed ${totalActive}/${reqDoc.numWorkers} workers.`,
        });

        await recordAuditLog({
            admin,
            action: "CONFIRM_MANPOWER_CREW",
            module: "Manpower Requirements",
            recordId: reqDoc.requirementId,
            reason: `Confirmed ${confirmedList.length} worker(s); total active: ${totalActive}/${reqDoc.numWorkers}`,
            details: { providerIds, totalActive },
            ip,
        });

        return { requirement: reqDoc.toObject(), assignments: confirmedList };
    }

    async adminAssignSupervisor(
        requirementId: string,
        admin: { id: string; fullName: string; email: string },
        input: {
            supervisorId: string;
            responsibilities: string;
            shareContactWithCustomer: boolean;
        },
        ip = "127.0.0.1"
    ) {
        const reqDoc = await ManpowerRequirementModel.findOne({ requirementId });
        if (!reqDoc) {
            throw new ApiError(404, "REQUIREMENT_NOT_FOUND", "Manpower requirement not found.");
        }

        const supUser = await UserModel.findOne({
            _id: input.supervisorId,
            status: "active",
            role: { $in: ["admin", "provider"] },
        }).lean();

        if (!supUser) {
            throw new ApiError(404, "SUPERVISOR_NOT_FOUND", "Eligible supervisor not found.");
        }
        if (
            supUser.role === "provider" &&
            supUser.providerProfile?.kycStatus !== "verified"
        ) {
            throw new ApiError(
                409,
                "SUPERVISOR_NOT_VERIFIED",
                "Selected provider supervisor must be KYC verified."
            );
        }

        reqDoc.supervisor = {
            supervisorId: supUser._id,
            name: supUser.fullName,
            phone: supUser.mobile,
            role: supUser.role === "admin" ? "Field Operations Supervisor" : "Lead Site Supervisor",
            responsibilities: input.responsibilities,
            assignedAt: new Date(),
            assignedBy: new Types.ObjectId(admin.id),
            status: "ASSIGNED",
            shareContactWithCustomer: input.shareContactWithCustomer,
        };
        reqDoc.assignedSupervisor = supUser.fullName;
        await reqDoc.save();

        await recordAuditLog({
            admin,
            action: "ASSIGN_MANPOWER_SUPERVISOR",
            module: "Manpower Requirements",
            recordId: reqDoc.requirementId,
            reason: `Assigned field supervisor ${supUser.fullName}`,
            details: { supervisorId: String(supUser._id), responsibilities: input.responsibilities },
            ip,
        });

        await notifyCustomerEmail({
            customerId: reqDoc.customerId,
            requirementId: reqDoc.requirementId,
            subject: `NEXORA — Field Supervisor Assigned (${reqDoc.requirementId})`,
            message: `${supUser.fullName} has been assigned as Field Supervisor for your manpower requirement ${reqDoc.requirementId}. Responsibilities: ${input.responsibilities}`,
            eventKey: `supervisor_${supUser._id}`,
        });

        return reqDoc.toObject();
    }

    async adminDispatchCrew(
        requirementId: string,
        admin: { id: string; fullName: string; email: string },
        ip = "127.0.0.1"
    ) {
        const reqDoc = await ManpowerRequirementModel.findOne({ requirementId });
        if (!reqDoc) {
            throw new ApiError(404, "REQUIREMENT_NOT_FOUND", "Manpower requirement not found.");
        }
        if (!["ASSIGNED", "PARTIALLY_ASSIGNED"].includes(reqDoc.status)) {
            throw new ApiError(
                409,
                "DISPATCH_NOT_ALLOWED",
                `Confirm at least one worker before dispatch (current status: ${reqDoc.status}).`
            );
        }

        const activeAssignments = await ManpowerAssignmentModel.find({
            requirementId: reqDoc.requirementId,
            status: { $in: ["CONFIRMED", "DISPATCHED"] },
        });
        if (activeAssignments.length === 0) {
            throw new ApiError(
                409,
                "NO_CONFIRMED_CREW",
                "No confirmed workers are available to dispatch."
            );
        }

        const now = new Date();
        await ManpowerAssignmentModel.updateMany(
            { requirementId: reqDoc.requirementId, status: "CONFIRMED" },
            { $set: { status: "DISPATCHED", dispatchedAt: now } }
        );

        reqDoc.dispatchedAt = now;
        reqDoc.dispatchedBy = new Types.ObjectId(admin.id);
        await reqDoc.save();

        await addStatusHistory({
            requirementId: reqDoc.requirementId,
            previousState: reqDoc.status,
            nextState: reqDoc.status,
            actorId: admin.id,
            actorRole: "admin",
            actorName: admin.fullName,
            reason: `Dispatched ${activeAssignments.length} verified worker(s) to site.`,
        });

        await recordAuditLog({
            admin,
            action: "DISPATCH_MANPOWER_CREW",
            module: "Manpower Requirements",
            recordId: reqDoc.requirementId,
            reason: `Dispatched ${activeAssignments.length} verified worker(s) to ${reqDoc.address}`,
            details: { dispatchedCount: activeAssignments.length },
            ip,
        });

        await notifyCustomerEmail({
            customerId: reqDoc.customerId,
            requirementId: reqDoc.requirementId,
            subject: `NEXORA — Verified Crew Dispatched (${reqDoc.requirementId})`,
            message: `Your crew of ${activeAssignments.length} verified worker(s) for ${reqDoc.workTitle || reqDoc.workType} has been dispatched for ${reqDoc.requiredDate}.`,
            eventKey: "crew_dispatched",
        });

        await Promise.allSettled(
            activeAssignments.map((a) =>
                ProviderNotificationModel.create({
                    recipientId: a.providerId,
                    type: "BOOKING",
                    title: `Crew Dispatched (${reqDoc.requirementId})`,
                    message: `Report to ${reqDoc.address} on ${reqDoc.requiredDate} (${reqDoc.workingHours}). Confirm arrival in My Bookings.`,
                    link: "/provider/bookings",
                })
            )
        );

        return reqDoc.toObject();
    }

    async adminReplaceWorker(
        requirementId: string,
        admin: { id: string; fullName: string; email: string },
        input: { oldProviderId: string; newProviderId: string; reason: string },
        ip = "127.0.0.1"
    ) {
        const reqDoc = await ManpowerRequirementModel.findOne({ requirementId });
        if (!reqDoc) {
            throw new ApiError(404, "REQUIREMENT_NOT_FOUND", "Manpower requirement not found.");
        }

        const oldAssignment = await ManpowerAssignmentModel.findOne({
            requirementId,
            providerId: input.oldProviderId,
            status: { $nin: ["REPLACED", "CANCELLED", "COMPLETED"] },
        });
        if (!oldAssignment) {
            throw new ApiError(404, "ASSIGNMENT_NOT_FOUND", "Active worker assignment not found.");
        }

        const newProvider = await UserModel.findOne({
            _id: input.newProviderId,
            role: "provider",
            status: "active",
            approvalStatus: "approved",
            "providerProfile.kycStatus": "verified",
        }).lean();
        if (!newProvider) {
            throw new ApiError(404, "PROVIDER_NOT_FOUND", "Replacement worker is not eligible.");
        }

        const overlap = await ManpowerAssignmentModel.exists({
            providerId: newProvider._id,
            requirementId: { $ne: requirementId },
            status: { $in: ["CONFIRMED", "DISPATCHED", "ARRIVED", "IN_PROGRESS"] },
            startDate: { $lte: oldAssignment.endDate },
            endDate: { $gte: oldAssignment.startDate },
        });
        if (overlap) {
            throw new ApiError(409, "WORKER_SCHEDULE_CONFLICT", "Replacement worker has an overlapping assignment.");
        }

        oldAssignment.status = "REPLACED";
        oldAssignment.replacedAt = new Date();
        oldAssignment.replacementReason = input.reason;
        oldAssignment.replacedByProviderId = newProvider._id;
        await oldAssignment.save();

        const replacement = await ManpowerAssignmentModel.create({
            assignmentId: `MPA-${randomUUID().slice(0, 8).toUpperCase()}`,
            requirementId: reqDoc.requirementId,
            requirementRef: reqDoc._id,
            providerId: newProvider._id,
            providerName: newProvider.fullName,
            providerPhone: newProvider.mobile,
            category: reqDoc.category || "General Helper / Labour",
            roleTitle: oldAssignment.roleTitle,
            dailyWage: oldAssignment.dailyWage,
            startDate: oldAssignment.startDate,
            endDate: oldAssignment.endDate,
            workingHours: oldAssignment.workingHours,
            status: reqDoc.dispatchedAt ? "DISPATCHED" : "CONFIRMED",
            confirmedAt: new Date(),
            ...(reqDoc.dispatchedAt ? { dispatchedAt: new Date() } : {}),
        });

        await recordAuditLog({
            admin,
            action: "REPLACE_MANPOWER_WORKER",
            module: "Manpower Requirements",
            recordId: reqDoc.requirementId,
            reason: input.reason,
            details: {
                oldProviderId: input.oldProviderId,
                newProviderId: input.newProviderId,
            },
            ip,
        });

        return replacement.toObject();
    }

    async providerGetAssignments(providerId: string) {
        const assignments = await ManpowerAssignmentModel.find({
            providerId,
            status: { $ne: "REPLACED" },
        })
            .sort({ createdAt: -1 })
            .lean();

        const reqIds = assignments.map((a) => a.requirementId);
        const [requirements, attendance] = await Promise.all([
            ManpowerRequirementModel.find({ requirementId: { $in: reqIds } })
                .select("requirementId workTitle category address formattedAddress placeId latitude longitude location city requiredDate endDate durationDays workingHours description supervisor status")
                .lean(),
            WorkerAttendanceModel.find({
                providerId,
                requirementId: { $in: reqIds },
            }).lean(),
        ]);

        return assignments.map((a) => {
            const req = requirements.find((r) => r.requirementId === a.requirementId);
            const att = attendance.filter((at) => at.assignmentId === a.assignmentId);
            return {
                ...a,
                requirement: req || null,
                attendance: att,
            };
        });
    }

    async recordWorkerAttendance(
        assignmentId: string,
        actor: { id: string; role: "provider" | "admin"; fullName: string },
        input: {
            date?: string;
            action: "ARRIVED" | "START_WORK" | "PRESENT" | "HALF_DAY" | "ABSENT" | "COMPLETE_WORK";
            progressNote?: string;
        }
    ) {
        const assignment = await ManpowerAssignmentModel.findOne({ assignmentId });
        if (!assignment) {
            throw new ApiError(404, "ASSIGNMENT_NOT_FOUND", "Worker assignment not found.");
        }
        if (actor.role === "provider" && String(assignment.providerId) !== actor.id) {
            throw new ApiError(403, "FORBIDDEN", "You can only update your own assignment.");
        }

        const reqDoc = await ManpowerRequirementModel.findOne({
            requirementId: assignment.requirementId,
        });
        if (!reqDoc) {
            throw new ApiError(404, "REQUIREMENT_NOT_FOUND", "Manpower requirement not found.");
        }

        const date = input.date || new Date().toISOString().slice(0, 10);
        const now = new Date();
        let attStatus: "PRESENT" | "ABSENT" | "HALF_DAY" | "COMPLETED" = "PRESENT";
        const attSet: Record<string, unknown> = {
            markedBy: new Types.ObjectId(actor.id),
            markedByRole: actor.role,
            ...(input.progressNote ? { progressNote: input.progressNote } : {}),
        };

        if (input.action === "ARRIVED") {
            assignment.status = "ARRIVED";
            assignment.arrivedAt = now;
            attSet.arrivalTime = now;
        } else if (input.action === "START_WORK") {
            assignment.status = "IN_PROGRESS";
            assignment.startedAt = assignment.startedAt || now;
            attSet.startTime = now;
            if (["ASSIGNED", "PARTIALLY_ASSIGNED"].includes(reqDoc.status)) {
                const prev = reqDoc.status;
                reqDoc.status = "IN_PROGRESS";
                reqDoc.workStartedAt = reqDoc.workStartedAt || now;
                await addStatusHistory({
                    requirementId: reqDoc.requirementId,
                    previousState: prev,
                    nextState: "IN_PROGRESS",
                    actorId: actor.id,
                    actorRole: actor.role,
                    actorName: actor.fullName,
                    reason: "Assigned worker started work on-site.",
                });
            }
        } else if (input.action === "COMPLETE_WORK") {
            assignment.status = "COMPLETED";
            assignment.completedAt = now;
            attStatus = "COMPLETED";
            attSet.endTime = now;
            reqDoc.workCompletedAt = now;
            reqDoc.completionNotes = input.progressNote || "Work completed by assigned crew.";
        } else if (input.action === "ABSENT") {
            attStatus = "ABSENT";
        } else if (input.action === "HALF_DAY") {
            attStatus = "HALF_DAY";
        }

        await Promise.all([assignment.save(), reqDoc.save()]);

        const attendance = await WorkerAttendanceModel.findOneAndUpdate(
            { assignmentId: assignment.assignmentId, date },
            {
                $setOnInsert: {
                    attendanceId: `ATT-${randomUUID().slice(0, 8).toUpperCase()}`,
                    requirementId: assignment.requirementId,
                    assignmentId: assignment.assignmentId,
                    providerId: assignment.providerId,
                    providerName: assignment.providerName,
                    date,
                },
                $set: {
                    status: attStatus,
                    ...attSet,
                },
            },
            { upsert: true, returnDocument: "after" }
        ).lean();

        return { assignment: assignment.toObject(), attendance, requirementStatus: reqDoc.status };
    }

    async adminGetGeographicAnalytics(filters?: {
        dateFrom?: string;
        dateTo?: string;
        category?: string;
        region?: string;
        status?: string;
    }) {
        const reqMatch: Record<string, unknown> = {};
        if (filters?.category && filters.category !== "ALL") {
            reqMatch.category = filters.category;
        }
        if (filters?.status && filters.status !== "ALL") {
            reqMatch.status = filters.status;
        }
        if (filters?.region && filters.region !== "ALL") {
            const regRegex = new RegExp(
                `^${filters.region.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
                "i"
            );
            reqMatch.$or = [{ city: regRegex }, { district: regRegex }];
        }
        if (filters?.dateFrom || filters?.dateTo) {
            const dateFilter: Record<string, string> = {};
            if (filters.dateFrom) dateFilter.$gte = filters.dateFrom;
            if (filters.dateTo) dateFilter.$lte = filters.dateTo;
            reqMatch.requiredDate = dateFilter;
        }

        const ACTIVE_SITE_STATUSES = [
            "APPROVED",
            "SOURCING",
            "PARTIALLY_ASSIGNED",
            "ASSIGNED",
            "IN_PROGRESS",
        ];

        const [reqAgg, workerAgg, activeDeployments, missingCoordsCount] = await Promise.all([
            ManpowerRequirementModel.aggregate([
                { $match: reqMatch },
                {
                    $group: {
                        _id: { $ifNull: ["$city", "Unspecified"] },
                        requirementsCount: { $sum: 1 },
                        activeWorkSites: {
                            $sum: {
                                $cond: [{ $in: ["$status", ACTIVE_SITE_STATUSES] }, 1, 0],
                            },
                        },
                        workersRequested: { $sum: { $ifNull: ["$numWorkers", 0] } },
                        workersAssigned: { $sum: { $ifNull: ["$assignedWorkersCount", 0] } },
                    },
                },
                { $sort: { requirementsCount: -1 } },
            ]),
            UserModel.aggregate([
                {
                    $match: {
                        role: "provider",
                        status: "active",
                        approvalStatus: "approved",
                        "providerProfile.kycStatus": "verified",
                        "providerProfile.supportsGroupManpower": { $ne: false },
                        ...(filters?.category && filters.category !== "ALL"
                            ? { "providerProfile.mainCategory": filters.category }
                            : {}),
                    },
                },
                {
                    $group: {
                        _id: {
                            $ifNull: [
                                "$providerProfile.serviceArea",
                                { $ifNull: ["$location.city", "Unspecified"] },
                            ],
                        },
                        totalVerifiedWorkers: { $sum: 1 },
                        availableEligibleWorkers: {
                            $sum: {
                                $cond: [{ $eq: ["$providerProfile.isAvailable", true] }, 1, 0],
                            },
                        },
                    },
                },
                { $sort: { availableEligibleWorkers: -1 } },
            ]),
            ManpowerAssignmentModel.countDocuments({
                status: { $in: ["CONFIRMED", "DISPATCHED", "ARRIVED", "IN_PROGRESS"] },
            }),
            ManpowerRequirementModel.countDocuments({
                ...reqMatch,
                $or: [
                    { "location.coordinates": { $exists: false } },
                    { "location.coordinates": { $size: 0 } },
                ],
            }),
        ]);

        const workersByAreaMap = new Map<
            string,
            { totalVerifiedWorkers: number; availableEligibleWorkers: number }
        >();
        for (const w of workerAgg as any[]) {
            const key = String(w._id || "Unspecified").trim();
            workersByAreaMap.set(key.toLowerCase(), {
                totalVerifiedWorkers: w.totalVerifiedWorkers || 0,
                availableEligibleWorkers: w.availableEligibleWorkers || 0,
            });
        }

        const requirementsByRegion = (reqAgg as any[]).map((r) => {
            const regionName = String(r._id || "Unspecified");
            const areaWorkers = workersByAreaMap.get(regionName.toLowerCase()) || {
                totalVerifiedWorkers: 0,
                availableEligibleWorkers: 0,
            };
            const unfilledDemand = Math.max(
                0,
                (r.workersRequested || 0) - (r.workersAssigned || 0)
            );
            return {
                region: regionName,
                requirementsCount: r.requirementsCount || 0,
                activeWorkSites: r.activeWorkSites || 0,
                workersRequested: r.workersRequested || 0,
                workersAssigned: r.workersAssigned || 0,
                unfilledDemand,
                availableEligibleWorkers: areaWorkers.availableEligibleWorkers,
                coverageGap: Math.max(0, unfilledDemand - areaWorkers.availableEligibleWorkers),
            };
        });

        const workersByArea = (workerAgg as any[]).map((w) => ({
            area: String(w._id || "Unspecified"),
            totalVerifiedWorkers: w.totalVerifiedWorkers || 0,
            availableEligibleWorkers: w.availableEligibleWorkers || 0,
        }));

        const totalRequirements = requirementsByRegion.reduce(
            (s, r) => s + r.requirementsCount,
            0
        );
        const activeWorkSites = requirementsByRegion.reduce((s, r) => s + r.activeWorkSites, 0);
        const totalWorkersRequested = requirementsByRegion.reduce(
            (s, r) => s + r.workersRequested,
            0
        );
        const totalAssigned = requirementsByRegion.reduce((s, r) => s + r.workersAssigned, 0);
        const unfilledManpowerDemand = Math.max(0, totalWorkersRequested - totalAssigned);
        const availableEligibleWorkers = workersByArea.reduce(
            (s, w) => s + w.availableEligibleWorkers,
            0
        );

        return {
            summary: {
                totalRequirements,
                activeWorkSites,
                totalWorkersRequested,
                totalDeployedWorkers: activeDeployments,
                unfilledManpowerDemand,
                availableEligibleWorkers,
                missingCoordinatesCount: missingCoordsCount,
            },
            requirementsByRegion,
            workersByArea,
            coverageGaps: requirementsByRegion.filter((r) => r.coverageGap > 0),
        };
    }

    async generateAgreementPdf(
        requirementId: string,
        actor: { id: string; role: string }
    ): Promise<{ buffer: Buffer; filename: string }> {
        const dossier = await this.getRequirementDossier(requirementId, actor);
        const reqDoc = dossier.requirement;
        const generatedAt = new Date();

        await GeneratedDocumentModel.create({
            documentId: `DOC-${randomUUID().slice(0, 8).toUpperCase()}`,
            requirementId: reqDoc.requirementId,
            docType: "AGREEMENT",
            generatedBy: new Types.ObjectId(actor.id),
            generatedByRole: actor.role,
            metadata: { status: reqDoc.status, budgetEstimated: reqDoc.budgetEstimated },
        });

        const contractPeriod = `${formatPdfDate(reqDoc.requiredDate)} to ${formatPdfDate(
            reqDoc.endDate || reqDoc.requiredDate
        )} (${reqDoc.durationDays} day(s))`;

        const buffer = await generateNexoraPdf({
            title: "Manpower Service Agreement",
            subtitle: `Agreement Reference: ${reqDoc.requirementId}`,
            referenceId: reqDoc.requirementId,
            orientation: "portrait",
            generatedAt,
            sections: [
                {
                    type: "keyValue",
                    title: "Agreement Summary",
                    items: [
                        { label: "Agreement Reference", value: String(reqDoc.requirementId) },
                        { label: "Status", value: String(reqDoc.status), highlight: true },
                        { label: "Generated Date", value: formatPdfDateTime(generatedAt) },
                    ],
                },
                {
                    type: "keyValue",
                    title: "Client and Work Site Details",
                    items: [
                        { label: "Client Name", value: String(reqDoc.customerName || "-") },
                        { label: "Contact Number", value: formatPdfPhone(reqDoc.customerPhone) },
                        {
                            label: "Work Title",
                            value: String(reqDoc.workTitle || reqDoc.workType || "Manpower Service"),
                        },
                        { label: "Service Category", value: String(reqDoc.category || "Manpower") },
                        {
                            label: "Site Address",
                            value: [reqDoc.address, reqDoc.city, reqDoc.pinCode]
                                .filter(Boolean)
                                .join(", "),
                        },
                    ],
                },
                {
                    type: "keyValue",
                    title: "Contract Terms and Wage Structure",
                    items: [
                        { label: "Contract Period", value: contractPeriod },
                        {
                            label: "Working Hours",
                            value: String(reqDoc.workingHours || "09:00 AM - 06:00 PM"),
                        },
                        { label: "Workers Requested", value: String(reqDoc.numWorkers ?? 0) },
                        {
                            label: "Confirmed Workers",
                            value: String(reqDoc.assignedWorkersCount ?? dossier.assignments.length),
                        },
                        {
                            label: "Daily Wage Per Worker",
                            value: formatPdfCurrency(reqDoc.dailyWagePerWorker || 0),
                        },
                        {
                            label: "Estimated Contract Budget",
                            value: formatPdfCurrency(reqDoc.budgetEstimated || 0),
                            highlight: true,
                        },
                        {
                            label: "Assigned Supervisor",
                            value: String(
                                reqDoc.supervisor?.name ||
                                    reqDoc.assignedSupervisor ||
                                    "Pending Assignment"
                            ),
                        },
                    ],
                },
                {
                    type: "paragraph",
                    title: "Work Description",
                    text: String(reqDoc.description || "No work description provided."),
                },
            ],
        });

        return {
            buffer,
            filename: `NEXORA-Agreement-${reqDoc.requirementId}.pdf`,
        };
    }

    async generateWageSlipPdf(
        requirementId: string,
        actor: { id: string; role: string }
    ): Promise<{ buffer: Buffer; filename: string }> {
        const dossier = await this.getRequirementDossier(requirementId, actor);
        const reqDoc = dossier.requirement;
        const assignments = dossier.assignments.filter(
            (a) => a.status !== "REPLACED" && a.status !== "CANCELLED"
        );

        if (assignments.length === 0) {
            throw new ApiError(
                409,
                "NO_ASSIGNMENTS_FOR_WAGE_SLIP",
                "Cannot generate wage slip before workers are assigned."
            );
        }

        const generatedAt = new Date();
        let totalPayable = 0;
        const tableRows: string[][] = [];

        for (const a of assignments) {
            const workerAtt = dossier.attendance.filter(
                (att) => att.assignmentId === a.assignmentId
            );
            const fullDays = workerAtt.filter(
                (att) => att.status === "PRESENT" || att.status === "COMPLETED"
            ).length;
            const halfDays = workerAtt.filter((att) => att.status === "HALF_DAY").length;
            const absentDays = workerAtt.filter((att) => att.status === "ABSENT").length;
            const effectiveDays = fullDays + halfDays * 0.5;
            const earned = Math.round(effectiveDays * (a.dailyWage || 0));
            totalPayable += earned;

            tableRows.push([
                String(a.providerName || "-"),
                String(a.assignmentId || "-"),
                String(a.status || "-"),
                `${fullDays}F / ${halfDays}H / ${absentDays}A`,
                formatPdfCurrency(a.dailyWage || 0),
                `INR ${earned}`,
            ]);
        }

        await GeneratedDocumentModel.create({
            documentId: `DOC-${randomUUID().slice(0, 8).toUpperCase()}`,
            requirementId: reqDoc.requirementId,
            docType: "WAGE_SLIP",
            generatedBy: new Types.ObjectId(actor.id),
            generatedByRole: actor.role,
            metadata: { totalPayable, workerCount: assignments.length },
        });

        const buffer = await generateNexoraPdf({
            title: "Verified Crew Wage Slip",
            subtitle: `Requirement Reference: ${reqDoc.requirementId} | Client: ${reqDoc.customerName}`,
            referenceId: reqDoc.requirementId,
            orientation: "auto",
            generatedAt,
            sections: [
                {
                    type: "keyValue",
                    title: "Wage Slip Summary",
                    items: [
                        { label: "Requirement Reference", value: String(reqDoc.requirementId) },
                        { label: "Client Name", value: String(reqDoc.customerName || "-") },
                        {
                            label: "Work Title",
                            value: String(reqDoc.workTitle || reqDoc.workType || "Manpower Service"),
                        },
                        {
                            label: "Contract Period",
                            value: `${formatPdfDate(reqDoc.requiredDate)} to ${formatPdfDate(
                                reqDoc.endDate || reqDoc.requiredDate
                            )}`,
                        },
                        {
                            label: "Settlement Status",
                            value: reqDoc.customerConfirmedAt
                                ? "ELIGIBLE FOR SETTLEMENT"
                                : "PENDING COMPLETION",
                            highlight: true,
                        },
                        { label: "Generated Date", value: formatPdfDateTime(generatedAt) },
                    ],
                },
                {
                    type: "table",
                    title: "Worker Attendance and Earned Wage Breakdown",
                    columns: [
                        { header: "Worker Name", widthWeight: 2.2 },
                        { header: "Assignment ID", widthWeight: 1.6 },
                        { header: "Status", widthWeight: 1.3 },
                        { header: "Attendance", widthWeight: 1.5, align: "center" },
                        { header: "Daily Wage", widthWeight: 1.2, align: "right" },
                        { header: "Earned", widthWeight: 1.2, align: "right" },
                    ],
                    rows: tableRows,
                    emptyMessage: "No active worker assignments found.",
                },
                {
                    type: "callout",
                    label: "Total Verified Earned Wages",
                    value: `Earned: INR ${totalPayable} (${assignments.length} worker(s))`,
                    tone: "accent",
                },
            ],
        });

        return {
            buffer,
            filename: `NEXORA-WageSlip-${reqDoc.requirementId}.pdf`,
        };
    }
}

export const manpowerService = new ManpowerService();
