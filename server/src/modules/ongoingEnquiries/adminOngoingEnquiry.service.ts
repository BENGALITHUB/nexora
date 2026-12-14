import { Types } from "mongoose";
import { AdminAuditLogModel, recordAuditLog } from "../admin/adminAuditLog.model.js";
import { getPlatformPreferences } from "../admin/platformPreferences.model.js";
import { UserModel } from "../users/user.model.js";
import { ApiError } from "../../utils/apiError.js";
import type { OngoingEngagementStatus } from "./ongoingEnquiry.constants.js";
import { OngoingEngagementModel } from "./ongoingEngagement.model.js";
import { OngoingServiceEnquiryModel } from "./ongoingEnquiry.model.js";
import {
    notifyCustomerOngoingEnquiry,
    notifyProviderOngoingEnquiry,
} from "./ongoingEnquiry.notifications.js";
import { ongoingEnquiryService } from "./ongoingEnquiry.service.js";
import { ProviderEnquiryResponseModel } from "./providerEnquiryResponse.model.js";

export interface AdminActor {
    id: string;
    fullName: string;
    email: string;
}

function escapeRegex(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeText(value?: string | null): string {
    return String(value || "").trim().toLowerCase();
}

export class AdminOngoingEnquiryService {
    async listEligibleProviders(enquiryIdentifier: string, search?: string) {
        const query = Types.ObjectId.isValid(enquiryIdentifier)
            ? { $or: [{ _id: new Types.ObjectId(enquiryIdentifier) }, { enquiryId: enquiryIdentifier }] }
            : { enquiryId: enquiryIdentifier };
        const enquiry = await OngoingServiceEnquiryModel.findOne(query);
        if (!enquiry) {
            throw new ApiError(404, "ENQUIRY_NOT_FOUND", "Ongoing enquiry not found.");
        }
        if (!["OPEN", "RESPONSES_RECEIVED"].includes(enquiry.status)) {
            return [];
        }
        const eligible = await ongoingEnquiryService.findEligibleProvidersForEnquiry({
            dispatchMode: "BROADCAST",
            categoryName: enquiry.categoryName,
            subcategoryName: enquiry.subcategoryName,
            serviceName: enquiry.serviceName,
            location: enquiry.location,
        });
        const existing = await ProviderEnquiryResponseModel.find({
            enquiryObjectId: enquiry._id,
        })
            .select("providerId")
            .lean();
        const invited = new Set(existing.map((response: any) => String(response.providerId)));
        const normalizedSearch = normalizeText(search);

        return eligible
            .filter((provider: any) => !invited.has(String(provider._id)))
            .filter((provider: any) =>
                !normalizedSearch ||
                [provider.fullName, provider.email, provider.providerProfile?.mainCategory]
                    .some((value) => normalizeText(value).includes(normalizedSearch))
            )
            .map((provider: any) => ({
                id: String(provider._id),
                fullName: provider.fullName,
                mainCategory: provider.providerProfile?.mainCategory || "",
                averageRating: provider.providerProfile?.averageRating ?? null,
                locality: provider.providerProfile?.location?.city ||
                    provider.providerProfile?.location?.locality || "",
            }));
    }

    async getOverviewStats() {
        await ongoingEnquiryService.expireOverdueEnquiries().catch(() => undefined);

        const [
            totalEnquiries,
            openEnquiries,
            receivingProposals,
            confirmedEngagements,
            expiredEnquiries,
            cancelledEnquiries,
            totalProposalsReceived,
            enquiriesWithResponses,
        ] = await Promise.all([
            OngoingServiceEnquiryModel.countDocuments(),
            OngoingServiceEnquiryModel.countDocuments({ status: "OPEN" }),
            OngoingServiceEnquiryModel.countDocuments({ status: "RESPONSES_RECEIVED" }),
            OngoingServiceEnquiryModel.countDocuments({ status: "ENGAGEMENT_CREATED" }),
            OngoingServiceEnquiryModel.countDocuments({ status: "EXPIRED" }),
            OngoingServiceEnquiryModel.countDocuments({ status: "CANCELLED" }),
            ProviderEnquiryResponseModel.countDocuments({
                $or: [
                    { status: { $in: ["PROPOSAL_SUBMITTED", "SELECTED", "NOT_SELECTED"] } },
                    { proposalSubmittedAt: { $ne: null } },
                ],
            }),
            ProviderEnquiryResponseModel.distinct("enquiryObjectId"),
        ]);

        const noEligibleProviders = Math.max(
            0,
            totalEnquiries - enquiriesWithResponses.length
        );
        const averageProposalsPerEnquiry =
            totalEnquiries > 0
                ? Number((totalProposalsReceived / totalEnquiries).toFixed(2))
                : 0;

        return {
            totalEnquiries,
            openEnquiries,
            receivingProposals,
            confirmedEngagements,
            expiredEnquiries,
            cancelledEnquiries,
            noEligibleProviders,
            totalProposalsReceived,
            averageProposalsPerEnquiry,
        };
    }

    async listEnquiries(query: {
        search?: string;
        category?: string;
        locality?: string;
        city?: string;
        pinCode?: string;
        status?: string;
        dispatchMode?: string;
        createdFrom?: string;
        createdTo?: string;
        expiresFrom?: string;
        expiresTo?: string;
        sortBy?: "createdAt" | "expiresAt";
        sortOrder?: "asc" | "desc";
        page?: number;
        limit?: number;
    }) {
        await ongoingEnquiryService.expireOverdueEnquiries().catch(() => undefined);

        const filter: Record<string, any> = {};
        if (query.status && query.status !== "ALL") filter.status = query.status;
        if (query.dispatchMode && query.dispatchMode !== "ALL") {
            filter.dispatchMode = query.dispatchMode;
        }
        if (query.category && query.category !== "ALL") {
            filter.categoryName = new RegExp(escapeRegex(query.category.trim()), "i");
        }
        if (query.locality) {
            filter["location.locality"] = new RegExp(
                escapeRegex(query.locality.trim()),
                "i"
            );
        }
        if (query.city) {
            filter["location.city"] = new RegExp(escapeRegex(query.city.trim()), "i");
        }
        if (query.pinCode) {
            filter["location.pinCode"] = query.pinCode.trim();
        }
        if (query.createdFrom || query.createdTo) {
            filter.createdAt = {};
            if (query.createdFrom) filter.createdAt.$gte = new Date(query.createdFrom);
            if (query.createdTo) {
                const end = new Date(query.createdTo);
                end.setUTCHours(23, 59, 59, 999);
                filter.createdAt.$lte = end;
            }
        }
        if (query.expiresFrom || query.expiresTo) {
            filter.expiresAt = {};
            if (query.expiresFrom) filter.expiresAt.$gte = new Date(query.expiresFrom);
            if (query.expiresTo) {
                const end = new Date(query.expiresTo);
                end.setUTCHours(23, 59, 59, 999);
                filter.expiresAt.$lte = end;
            }
        }
        if (query.search && query.search.trim()) {
            const safeSearch = new RegExp(escapeRegex(query.search.trim()), "i");
            const matchingUsers = await UserModel.find({
                role: "customer",
                $or: [{ fullName: safeSearch }, { email: safeSearch }, { mobile: safeSearch }],
            })
                .select("_id")
                .limit(50)
                .lean();
            const userIds = matchingUsers.map((u) => u._id);
            filter.$or = [
                { enquiryId: safeSearch },
                { serviceName: safeSearch },
                ...(userIds.length > 0 ? [{ customerId: { $in: userIds } }] : []),
            ];
        }

        const page = Math.max(1, Number(query.page) || 1);
        const limit = Math.min(50, Math.max(1, Number(query.limit) || 10));
        const skip = (page - 1) * limit;
        const sortField = query.sortBy === "expiresAt" ? "expiresAt" : "createdAt";
        const sortDir = query.sortOrder === "asc" ? 1 : -1;

        const [total, docs, stats] = await Promise.all([
            OngoingServiceEnquiryModel.countDocuments(filter),
            OngoingServiceEnquiryModel.find(filter)
                .populate("customerId", "fullName")
                .sort({ [sortField]: sortDir })
                .skip(skip)
                .limit(limit)
                .lean(),
            this.getOverviewStats(),
        ]);

        const items = await Promise.all(
            docs.map(async (enq: any) => {
                const responses = await ProviderEnquiryResponseModel.find({
                    enquiryObjectId: enq._id,
                })
                    .populate("providerId", "fullName")
                    .lean();
                const selectedResp: any = responses.find(
                    (r: any) => r.status === "SELECTED"
                );
                return {
                    ...enq,
                    invitedCount: responses.length,
                    proposalCount: responses.filter(
                        (r: any) =>
                            r.status === "PROPOSAL_SUBMITTED" ||
                            r.status === "SELECTED" ||
                            r.status === "NOT_SELECTED"
                    ).length,
                    selectedProviderName: selectedResp?.providerId?.fullName || null,
                };
            })
        );

        return {
            items,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.max(1, Math.ceil(total / limit)),
            },
            stats,
        };
    }

    async getEnquiryDetail(enquiryIdentifier: string) {
        const query = Types.ObjectId.isValid(enquiryIdentifier)
            ? { $or: [{ _id: new Types.ObjectId(enquiryIdentifier) }, { enquiryId: enquiryIdentifier }] }
            : { enquiryId: enquiryIdentifier };

        const found = await OngoingServiceEnquiryModel.findOne(query).populate(
            "customerId",
            "fullName"
        );
        if (!found) {
            throw new ApiError(404, "ENQUIRY_NOT_FOUND", "Ongoing enquiry not found.");
        }
        const enquiry =
            (await ongoingEnquiryService.expireEnquiryIfNeeded(found)) || found;

        const [responses, engagement, auditLogs] = await Promise.all([
            ProviderEnquiryResponseModel.find({ enquiryObjectId: enquiry._id })
                .populate(
                    "providerId",
                    "fullName providerProfile.mainCategory providerProfile.averageRating"
                )
                .sort({ createdAt: 1 })
                .lean(),
            enquiry.engagementObjectId
                ? OngoingEngagementModel.findById(enquiry.engagementObjectId)
                      .populate("providerId", "fullName")
                      .lean()
                : Promise.resolve(null),
            AdminAuditLogModel.find({
                module: "Ongoing Enquiries",
                recordId: enquiry.enquiryId,
            })
                .sort({ createdAt: 1 })
                .lean(),
        ]);

        // Build chronological timeline strictly from stored records
        const timeline: Array<{
            type: string;
            label: string;
            actor?: string;
            timestamp: string;
            details?: string;
        }> = [];

        if (enquiry.createdAt) {
            timeline.push({
                type: "ENQUIRY_CREATED",
                label: `Enquiry ${enquiry.enquiryId} created (${enquiry.dispatchMode})`,
                actor: (enquiry.customerId as any)?.fullName || "Customer",
                timestamp: new Date(enquiry.createdAt).toISOString(),
            });
        }

        for (const resp of responses as any[]) {
            const provName = resp.providerId?.fullName || "Provider";
            if (resp.createdAt) {
                timeline.push({
                    type: "INVITATION_CREATED",
                    label: `Invitation record created for ${provName}`,
                    timestamp: new Date(resp.createdAt).toISOString(),
                });
            }
            if (resp.interestedAt) {
                timeline.push({
                    type: "PROVIDER_INTERESTED",
                    label: `${provName} expressed interest`,
                    actor: provName,
                    timestamp: new Date(resp.interestedAt).toISOString(),
                });
            }
            if (resp.proposalSubmittedAt) {
                timeline.push({
                    type: "PROPOSAL_SUBMITTED",
                    label: `${provName} submitted proposal (₹${resp.proposedRate ?? "-"})`,
                    actor: provName,
                    timestamp: new Date(resp.proposalSubmittedAt).toISOString(),
                });
            }
            for (const hist of resp.proposalHistory || []) {
                timeline.push({
                    type: `PROPOSAL_${hist.action}`,
                    label: `${provName} ${hist.action.toLowerCase()} proposal`,
                    actor: provName,
                    timestamp: new Date(hist.recordedAt).toISOString(),
                });
            }
            if (resp.declinedAt) {
                timeline.push({
                    type: "PROVIDER_DECLINED",
                    label: `${provName} declined enquiry`,
                    actor: provName,
                    timestamp: new Date(resp.declinedAt).toISOString(),
                });
            }
            if (resp.status === "SELECTED" && resp.respondedAt) {
                timeline.push({
                    type: "PROVIDER_SELECTED",
                    label: `Customer selected ${provName}`,
                    actor: "Customer",
                    timestamp: new Date(resp.respondedAt).toISOString(),
                });
            }
        }

        if (enquiry.cancelledAt) {
            timeline.push({
                type: "ENQUIRY_CANCELLED",
                label: "Enquiry cancelled",
                timestamp: new Date(enquiry.cancelledAt).toISOString(),
                details: enquiry.cancellationReason,
            });
        }
        if (enquiry.expiredAt) {
            timeline.push({
                type: "ENQUIRY_EXPIRED",
                label: "Enquiry expiry recorded",
                timestamp: new Date(enquiry.expiredAt).toISOString(),
            });
        }
        if (engagement && (engagement as any).createdAt) {
            timeline.push({
                type: "ENGAGEMENT_CREATED",
                label: `Ongoing engagement ${(engagement as any).engagementId} created`,
                timestamp: new Date((engagement as any).createdAt).toISOString(),
            });
        }
        for (const entry of (engagement as any)?.statusHistory || []) {
            timeline.push({
                type: "ENGAGEMENT_STATUS_CHANGED",
                label: `Engagement status changed from ${entry.previousStatus} to ${entry.nextStatus}`,
                actor: entry.changedByRole,
                timestamp: new Date(entry.changedAt).toISOString(),
                details: entry.reason,
            });
        }
        for (const log of auditLogs as any[]) {
            timeline.push({
                type: `ADMIN_${log.action}`,
                label: `Admin action: ${log.action}`,
                actor: log.adminName,
                timestamp: new Date(log.createdAt).toISOString(),
                details: log.reason,
            });
        }

        timeline.sort(
            (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
        );

        const plain = enquiry.toObject();
        return {
            enquiry: {
                ...plain,
                attachments: (plain.attachments || []).map((att: any, idx: number) => ({
                    attachmentId: String(idx),
                    resourceType: att.resourceType,
                    format: att.format,
                    mimeType: att.mimeType,
                    sizeBytes: att.sizeBytes,
                    originalName: att.originalName,
                })),
            },
            responses,
            engagement,
            auditLogs,
            timeline,
        };
    }

    async extendEnquiryDeadline(
        admin: AdminActor,
        enquiryIdentifier: string,
        extraDays: number,
        reason: string,
        ip = "127.0.0.1"
    ) {
        const query = Types.ObjectId.isValid(enquiryIdentifier)
            ? { $or: [{ _id: new Types.ObjectId(enquiryIdentifier) }, { enquiryId: enquiryIdentifier }] }
            : { enquiryId: enquiryIdentifier };
        const found = await OngoingServiceEnquiryModel.findOne(query);
        if (!found) {
            throw new ApiError(404, "ENQUIRY_NOT_FOUND", "Ongoing enquiry not found.");
        }
        const enquiry =
            (await ongoingEnquiryService.expireEnquiryIfNeeded(found)) || found;
        if (enquiry.status === "EXPIRED") {
            throw new ApiError(
                409,
                "ENQUIRY_EXPIRED",
                "Expired enquiries cannot be extended; use Repost instead."
            );
        }
        if (!["OPEN", "RESPONSES_RECEIVED"].includes(enquiry.status)) {
            throw new ApiError(
                409,
                "ENQUIRY_NOT_EXTENDABLE",
                `Cannot extend enquiry in ${enquiry.status} status.`
            );
        }

        const prefs = await getPlatformPreferences().catch(() => null);
        const maxExtensions = prefs?.ongoingEnquiries?.maxExtensions ?? 3;
        if (enquiry.extensionCount >= maxExtensions) {
            throw new ApiError(
                409,
                "MAX_EXTENSIONS_REACHED",
                `Maximum of ${maxExtensions} deadline extensions reached.`
            );
        }

        const previousExpiresAt = enquiry.expiresAt.toISOString();
        enquiry.expiresAt = new Date(
            enquiry.expiresAt.getTime() + extraDays * 24 * 60 * 60 * 1000
        );
        enquiry.extensionCount += 1;
        await enquiry.save();

        const activeResponses = await ProviderEnquiryResponseModel.find({
            enquiryObjectId: enquiry._id,
            status: { $in: ["INVITED", "INTERESTED", "PROPOSAL_SUBMITTED"] },
        })
            .select("providerId")
            .lean();

        const nowIso = new Date().toISOString();
        await Promise.allSettled([
            notifyCustomerOngoingEnquiry({
                customerId: String(enquiry.customerId),
                eventKey: `ongoing-admin-ext-${enquiry.enquiryId}-ext${enquiry.extensionCount}-customer`,
                title: `Enquiry Deadline Extended (${enquiry.enquiryId})`,
                message: `Admin extended the deadline for ${enquiry.serviceName} by ${extraDays} day(s).`,
                link: "/customer/ongoing-enquiries",
                socketEvent: "ongoing:enquiry-updated",
                socketPayload: {
                    enquiryId: enquiry.enquiryId,
                    status: enquiry.status,
                    serviceName: enquiry.serviceName,
                    expiresAt: enquiry.expiresAt.toISOString(),
                    updatedAt: nowIso,
                },
            }),
            ...activeResponses.map((resp) =>
                notifyProviderOngoingEnquiry({
                    providerId: String(resp.providerId),
                    eventKey: `ongoing-admin-ext-${enquiry.enquiryId}-ext${enquiry.extensionCount}-${String(resp.providerId)}`,
                    title: `Enquiry Deadline Extended (${enquiry.enquiryId})`,
                    message: `Admin extended the deadline for ${enquiry.serviceName}.`,
                    link: "/provider/ongoing-enquiries",
                    socketEvent: "ongoing:enquiry-updated",
                    socketPayload: {
                        enquiryId: enquiry.enquiryId,
                        status: enquiry.status,
                        serviceName: enquiry.serviceName,
                        expiresAt: enquiry.expiresAt.toISOString(),
                        updatedAt: nowIso,
                    },
                })
            ),
        ]);

        await recordAuditLog({
            admin,
            action: "EXTEND_ONGOING_ENQUIRY",
            module: "Ongoing Enquiries",
            recordId: enquiry.enquiryId,
            reason,
            details: {
                previousExpiresAt,
                newExpiresAt: enquiry.expiresAt.toISOString(),
                extensionCount: enquiry.extensionCount,
            },
            ip,
        });

        return enquiry.toObject();
    }

    async cancelEnquiry(
        admin: AdminActor,
        enquiryIdentifier: string,
        reason: string,
        ip = "127.0.0.1"
    ) {
        const before = await OngoingServiceEnquiryModel.findOne(
            Types.ObjectId.isValid(enquiryIdentifier)
                ? { $or: [{ _id: new Types.ObjectId(enquiryIdentifier) }, { enquiryId: enquiryIdentifier }] }
                : { enquiryId: enquiryIdentifier }
        );
        if (!before) {
            throw new ApiError(404, "ENQUIRY_NOT_FOUND", "Ongoing enquiry not found.");
        }
        const previousStatus = before.status;
        const result = await ongoingEnquiryService.cancelEnquiry(
            admin.id,
            enquiryIdentifier,
            reason,
            "admin"
        );
        await recordAuditLog({
            admin,
            action: "CANCEL_ONGOING_ENQUIRY",
            module: "Ongoing Enquiries",
            recordId: result.enquiryId,
            reason,
            details: { previousStatus, updatedStatus: "CANCELLED" },
            ip,
        });
        return result;
    }

    async repostExpiredEnquiry(
        admin: AdminActor,
        enquiryIdentifier: string,
        reason: string,
        ip = "127.0.0.1"
    ) {
        const query = Types.ObjectId.isValid(enquiryIdentifier)
            ? { $or: [{ _id: new Types.ObjectId(enquiryIdentifier) }, { enquiryId: enquiryIdentifier }] }
            : { enquiryId: enquiryIdentifier };
        const found = await OngoingServiceEnquiryModel.findOne(query);
        if (!found) {
            throw new ApiError(404, "ENQUIRY_NOT_FOUND", "Ongoing enquiry not found.");
        }
        const original =
            (await ongoingEnquiryService.expireEnquiryIfNeeded(found)) || found;
        if (original.status !== "EXPIRED") {
            throw new ApiError(
                409,
                "REPOST_NOT_ALLOWED",
                "Admin retry/repost is only allowed for EXPIRED enquiries."
            );
        }

        const reposted = await ongoingEnquiryService.repostEnquiry(
            String(original.customerId),
            original.enquiryId,
            { reason: `[Admin Retry] ${reason}` }
        );

        await recordAuditLog({
            admin,
            action: "REPOST_ONGOING_ENQUIRY",
            module: "Ongoing Enquiries",
            recordId: original.enquiryId,
            reason,
            details: {
                originalEnquiryId: original.enquiryId,
                newEnquiryId: reposted.enquiry.enquiryId,
                invitedCount: reposted.invitedCount,
            },
            ip,
        });

        return reposted;
    }

    async inviteAdditionalProvider(
        admin: AdminActor,
        enquiryIdentifier: string,
        providerId: string,
        reason: string,
        ip = "127.0.0.1"
    ) {
        const query = Types.ObjectId.isValid(enquiryIdentifier)
            ? { $or: [{ _id: new Types.ObjectId(enquiryIdentifier) }, { enquiryId: enquiryIdentifier }] }
            : { enquiryId: enquiryIdentifier };
        const found = await OngoingServiceEnquiryModel.findOne(query);
        if (!found) {
            throw new ApiError(404, "ENQUIRY_NOT_FOUND", "Ongoing enquiry not found.");
        }
        const enquiry =
            (await ongoingEnquiryService.expireEnquiryIfNeeded(found)) || found;
        if (enquiry.status === "EXPIRED") {
            throw new ApiError(409, "ENQUIRY_EXPIRED", "Cannot invite providers to an expired enquiry.");
        }
        if (!["OPEN", "RESPONSES_RECEIVED"].includes(enquiry.status)) {
            throw new ApiError(
                409,
                "ENQUIRY_CLOSED",
                `Cannot invite additional providers when enquiry is ${enquiry.status}.`
            );
        }

        const provider: any = await UserModel.findById(providerId);
        if (!provider || provider.role !== "provider") {
            throw new ApiError(404, "PROVIDER_NOT_FOUND", "Provider not found.");
        }
        const approval =
            provider.approvalStatus || (provider.status === "active" ? "approved" : "pending");
        if (
            provider.status !== "active" ||
            approval !== "approved" ||
            provider.providerProfile?.kycStatus !== "verified"
        ) {
            throw new ApiError(
                400,
                "PROVIDER_NOT_ELIGIBLE",
                "Provider must be active and KYC-verified."
            );
        }
        if (provider.providerProfile?.acceptingOngoingEnquiries !== true) {
            throw new ApiError(
                400,
                "PROVIDER_NOT_OPTED_IN",
                "Provider has not opted in to accepting ongoing enquiries."
            );
        }

        const caps = [
            provider.providerProfile?.mainCategory,
            ...(provider.providerProfile?.additionalCategories || []),
            ...(provider.providerProfile?.skills || []),
        ].map((v: string) => normalizeText(v));
        const targets = [
            normalizeText(enquiry.categoryName),
            normalizeText(enquiry.categoryName?.replace(/-/g, " ")),
            normalizeText(enquiry.subcategoryName),
            normalizeText(enquiry.serviceName),
        ].filter(Boolean);
        if (!targets.some((t) => caps.includes(t))) {
            throw new ApiError(
                400,
                "PROVIDER_CAPABILITY_MISMATCH",
                "Provider does not offer the requested service category."
            );
        }

        const existing = await ProviderEnquiryResponseModel.findOne({
            enquiryObjectId: enquiry._id,
            providerId: provider._id,
        }).lean();
        if (existing) {
            throw new ApiError(
                409,
                "DUPLICATE_INVITATION",
                "This provider has already been invited to this enquiry."
            );
        }

        const eligibleForEnquiry = await ongoingEnquiryService.findEligibleProvidersForEnquiry({
            dispatchMode: "BROADCAST",
            categoryName: enquiry.categoryName,
            subcategoryName: enquiry.subcategoryName,
            serviceName: enquiry.serviceName,
            location: enquiry.location,
        });
        if (!eligibleForEnquiry.some((candidate: any) => String(candidate._id) === String(provider._id))) {
            throw new ApiError(
                400,
                "PROVIDER_NOT_ELIGIBLE",
                "Provider does not meet the service area and ongoing enquiry eligibility requirements."
            );
        }

        const invitedCountBefore = await ProviderEnquiryResponseModel.countDocuments({
            enquiryObjectId: enquiry._id,
        });

        const responseId = `RESP-${Math.floor(1000 + Math.random() * 9000)}-${Date.now().toString().slice(-4)}`;
        let created;
        try {
            created = await ProviderEnquiryResponseModel.create({
                responseId,
                enquiryObjectId: enquiry._id,
                providerId: provider._id,
                status: "INVITED",
            });
        } catch (error) {
            if ((error as { code?: number })?.code === 11000) {
                throw new ApiError(
                    409,
                    "DUPLICATE_INVITATION",
                    "This provider has already been invited to this enquiry."
                );
            }
            throw error;
        }

        const nowIso = new Date().toISOString();
        await Promise.allSettled([
            notifyProviderOngoingEnquiry({
                providerId: String(provider._id),
                eventKey: `ongoing-invite-${enquiry.enquiryId}-${String(provider._id)}`,
                title: `Ongoing Enquiry Invitation (${enquiry.enquiryId})`,
                message: `${enquiry.serviceName} (${enquiry.frequency}) in ${enquiry.location?.locality || ""}, ${enquiry.location?.pinCode || ""}.`,
                link: "/provider/ongoing-enquiries",
                socketEvent: "ongoing:enquiry-new",
                socketPayload: {
                    enquiryId: enquiry.enquiryId,
                    status: enquiry.status,
                    dispatchMode: enquiry.dispatchMode,
                    serviceName: enquiry.serviceName,
                    locality: enquiry.location?.locality,
                    pinCode: enquiry.location?.pinCode,
                    expiresAt: enquiry.expiresAt.toISOString(),
                    updatedAt: nowIso,
                },
            }),
            notifyCustomerOngoingEnquiry({
                customerId: String(enquiry.customerId),
                eventKey: `ongoing-admin-inv-${enquiry.enquiryId}-${String(provider._id)}`,
                title: `Additional Provider Invited (${enquiry.enquiryId})`,
                message: `Admin invited an additional eligible provider (${provider.fullName}) to your enquiry.`,
                link: "/customer/ongoing-enquiries",
                socketEvent: "ongoing:enquiry-updated",
                socketPayload: {
                    enquiryId: enquiry.enquiryId,
                    status: enquiry.status,
                    serviceName: enquiry.serviceName,
                    updatedAt: nowIso,
                },
            }),
        ]);

        await recordAuditLog({
            admin,
            action: "INVITE_PROVIDER_ONGOING_ENQUIRY",
            module: "Ongoing Enquiries",
            recordId: enquiry.enquiryId,
            reason,
            details: {
                providerId: String(provider._id),
                providerName: provider.fullName,
                responseId: created.responseId,
                previousInvitedCount: invitedCountBefore,
                updatedInvitedCount: invitedCountBefore + 1,
            },
            ip,
        });

        return created.toObject();
    }

    async listEngagements(query: {
        status?: string;
        search?: string;
        page?: number;
        limit?: number;
    }) {
        const filter: Record<string, any> = {};
        if (query.status && query.status !== "ALL") filter.status = query.status;
        if (query.search && query.search.trim()) {
            const safe = new RegExp(escapeRegex(query.search.trim()), "i");
            filter.$or = [
                { engagementId: safe },
                { "serviceSnapshot.serviceName": safe },
            ];
        }

        const page = Math.max(1, Number(query.page) || 1);
        const limit = Math.min(50, Math.max(1, Number(query.limit) || 10));
        const skip = (page - 1) * limit;

        const [total, items] = await Promise.all([
            OngoingEngagementModel.countDocuments(filter),
            OngoingEngagementModel.find(filter)
                .populate("customerId", "fullName email mobile")
                .populate("providerId", "fullName email mobile providerProfile.mainCategory")
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
        ]);

        return {
            items,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.max(1, Math.ceil(total / limit)),
            },
        };
    }

    async updateEngagementStatus(
        admin: AdminActor,
        engagementIdentifier: string,
        status: OngoingEngagementStatus,
        reason: string,
        ip = "127.0.0.1"
    ) {
        const before = await OngoingEngagementModel.findOne(
            Types.ObjectId.isValid(engagementIdentifier)
                ? { $or: [{ _id: new Types.ObjectId(engagementIdentifier) }, { engagementId: engagementIdentifier }] }
                : { engagementId: engagementIdentifier }
        );
        if (!before) {
            throw new ApiError(404, "ENGAGEMENT_NOT_FOUND", "Ongoing engagement not found.");
        }
        const previousStatus = before.status;
        const updated = await ongoingEnquiryService.updateEngagementStatus(
            admin.id,
            "admin",
            engagementIdentifier,
            status,
            reason
        );
        await recordAuditLog({
            admin,
            action: "UPDATE_ONGOING_ENGAGEMENT_STATUS",
            module: "Ongoing Engagements",
            recordId: updated.engagementId,
            reason,
            details: { previousStatus, nextStatus: status },
            ip,
        });
        return updated;
    }
}

export const adminOngoingEnquiryService = new AdminOngoingEnquiryService();
