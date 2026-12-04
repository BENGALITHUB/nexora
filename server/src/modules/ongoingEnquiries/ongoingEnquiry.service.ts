import mongoose, { Types } from "mongoose";
import { getPlatformPreferences } from "../admin/platformPreferences.model.js";
import { categoryService } from "../categories/category.service.js";
import { deleteMedia, uploadAndPersistMedia } from "../media/media.service.js";
import { UserModel } from "../users/user.model.js";
import { cleanupTempFile, validateMagicBytes } from "../../middleware/upload.js";
import {
    CLOUDINARY_FOLDERS,
    DEFAULT_ATTACHMENT_TTL_SECONDS,
    generateTimeLimitedAssetUrl,
} from "../../utils/cloudinary.js";
import { ApiError } from "../../utils/apiError.js";
import {
    ONGOING_ENQUIRY_STATUSES,
    type OngoingEnquiryLocation,
    type OngoingEngagementStatus,
    type ProviderEnquiryResponseStatus,
} from "./ongoingEnquiry.constants.js";
import {
    OngoingEngagementModel,
    type OngoingEngagementDocument,
} from "./ongoingEngagement.model.js";
import {
    OngoingServiceEnquiryModel,
    type OngoingServiceEnquiryDocument,
} from "./ongoingEnquiry.model.js";
import {
    notifyCustomerOngoingEnquiry,
    notifyProviderOngoingEnquiry,
} from "./ongoingEnquiry.notifications.js";
import {
    ProviderEnquiryResponseModel,
    type ProviderEnquiryResponseDocument,
} from "./providerEnquiryResponse.model.js";
import { acquireProviderScheduleLock } from "./providerScheduleGuard.model.js";
import {
    BUSINESS_TIMEZONE,
    checkRecurringCommitmentConflicts,
    getKolkataTodayIso,
    parseTimeWindow,
} from "./recurringSchedule.service.js";

function escapeRegex(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function generatePublicId(prefix: string): string {
    const rand = Math.floor(1000 + Math.random() * 9000);
    const tail = Date.now().toString().slice(-4);
    return `${prefix}-${rand}-${tail}`;
}

function normalizeText(value?: string | null): string {
    return String(value || "").trim().toLowerCase();
}

function providerMatchesCapability(
    provider: any,
    categoryName: string,
    subcategoryName?: string,
    serviceName?: string
): boolean {
    const profile = provider?.providerProfile;
    if (!profile) return false;
    const targets = new Set(
        [categoryName, categoryName.replace(/-/g, " "), subcategoryName, serviceName]
            .map((v) => normalizeText(v))
            .filter(Boolean)
    );
    const providerCaps = [
        profile.mainCategory,
        ...(Array.isArray(profile.additionalCategories) ? profile.additionalCategories : []),
        ...(Array.isArray(profile.skills) ? profile.skills : []),
    ]
        .map((v) => normalizeText(v))
        .filter(Boolean);

    return providerCaps.some((cap) => targets.has(cap));
}

function providerMatchesServiceArea(
    provider: any,
    location: OngoingEnquiryLocation
): boolean {
    const provPin = normalizeText(provider?.location?.pinCode);
    const reqPin = normalizeText(location.pinCode);
    if (provPin && reqPin && provPin === reqPin) return true;

    const areaTokens = [
        provider?.providerProfile?.serviceArea,
        provider?.location?.city,
        provider?.location?.district,
    ]
        .map((v) => normalizeText(v))
        .filter(Boolean);

    const locTokens = [location.locality, location.city]
        .map((v) => normalizeText(v))
        .filter(Boolean);

    for (const area of areaTokens) {
        for (const loc of locTokens) {
            if (area.includes(loc) || loc.includes(area)) {
                return true;
            }
        }
    }
    return false;
}

function validateOngoingAttachmentSignature(
    buffer: Buffer,
    mimetype: string
): boolean {
    if (!buffer || buffer.length < 4) return false;
    if (mimetype === "image/svg+xml") return false;
    if (mimetype === "application/msword") {
        // OLE2 Compound Document header: D0 CF 11 E0
        return (
            buffer[0] === 0xd0 &&
            buffer[1] === 0xcf &&
            buffer[2] === 0x11 &&
            buffer[3] === 0xe0
        );
    }
    if (
        mimetype ===
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ) {
        // OOXML ZIP header: PK\x03\x04
        return (
            buffer[0] === 0x50 &&
            buffer[1] === 0x4b &&
            buffer[2] === 0x03 &&
            buffer[3] === 0x04
        );
    }
    return validateMagicBytes(buffer, mimetype);
}

function sanitizeAttachmentMetadata(attachments: any[] = []) {
    return attachments.map((att, index) => ({
        attachmentId: String(index),
        publicId: att.publicId,
        resourceType: att.resourceType,
        format: att.format,
        mimeType: att.mimeType,
        sizeBytes: att.sizeBytes,
        originalName: att.originalName,
    }));
}

function sanitizeEnquiryForProvider(
    enquiry: any,
    responseStatus?: ProviderEnquiryResponseStatus
) {
    const isSelected = responseStatus === "SELECTED";
    const canViewAttachments =
        isSelected ||
        (["OPEN", "RESPONSES_RECEIVED"].includes(enquiry?.status) &&
            (responseStatus === "INVITED" ||
                responseStatus === "INTERESTED" ||
                responseStatus === "PROPOSAL_SUBMITTED"));
    const plain = typeof enquiry?.toObject === "function" ? enquiry.toObject() : { ...enquiry };
    if (!isSelected) {
        delete plain.selectedResponseObjectId;
        delete plain.engagementObjectId;
        delete plain.cancelledBy;
        delete plain.repostedFromEnquiryObjectId;
        delete plain.repostHistory;
    }
    return {
        ...plain,
        attachments: canViewAttachments
            ? sanitizeAttachmentMetadata(plain.attachments || [])
            : [],
        location: isSelected
            ? plain.location
            : {
                  locality: plain.location?.locality || "",
                  city: plain.location?.city || "",
                  pinCode: plain.location?.pinCode || "",
              },
    };
}

export class OngoingEnquiryService {
    private async getConfig() {
        const prefs = await getPlatformPreferences().catch(() => null);
        const ongoingCfg = prefs?.ongoingEnquiries;
        return {
            enabled: ongoingCfg?.enabled ?? true,
            defaultExpiryDays: ongoingCfg?.defaultExpiryDays ?? 7,
            maxExtensions: ongoingCfg?.maxExtensions ?? 3,
        };
    }

    private async expireEnquiryInternal(
        enquiry: OngoingServiceEnquiryDocument | null
    ): Promise<{ enquiry: OngoingServiceEnquiryDocument | null; didExpire: boolean }> {
        if (!enquiry) return { enquiry: null, didExpire: false };
        const now = new Date();
        if (
            (enquiry.status === "OPEN" || enquiry.status === "RESPONSES_RECEIVED") &&
            enquiry.expiresAt &&
            new Date(enquiry.expiresAt).getTime() <= now.getTime()
        ) {
            const updated = await OngoingServiceEnquiryModel.findOneAndUpdate(
                {
                    _id: enquiry._id,
                    status: { $in: ["OPEN", "RESPONSES_RECEIVED"] },
                    expiresAt: { $lte: now },
                },
                { $set: { status: "EXPIRED", expiredAt: now } },
                { returnDocument: "after" }
            );
            if (!updated) {
                return {
                    enquiry:
                        (await OngoingServiceEnquiryModel.findById(enquiry._id)) ||
                        enquiry,
                    didExpire: false,
                };
            }

            const activeResponses = await ProviderEnquiryResponseModel.find({
                enquiryObjectId: enquiry._id,
                status: { $in: ["INVITED", "INTERESTED", "PROPOSAL_SUBMITTED"] },
            })
                .select("providerId status")
                .lean();

            await ProviderEnquiryResponseModel.updateMany(
                {
                    enquiryObjectId: enquiry._id,
                    status: { $in: ["INVITED", "INTERESTED", "PROPOSAL_SUBMITTED"] },
                },
                { $set: { status: "EXPIRED" } }
            );

            const nowIso = now.toISOString();
            const socketPayload = {
                enquiryId: updated.enquiryId,
                status: "EXPIRED",
                serviceName: updated.serviceName,
                locality: updated.location?.locality,
                pinCode: updated.location?.pinCode,
                expiresAt: updated.expiresAt?.toISOString(),
                updatedAt: nowIso,
            };

            await Promise.allSettled([
                notifyCustomerOngoingEnquiry({
                    customerId: String(updated.customerId),
                    eventKey: `ongoing-expired-${updated.enquiryId}-customer`,
                    title: `Ongoing Enquiry Expired (${updated.enquiryId})`,
                    message: `Your ongoing enquiry for ${updated.serviceName} has expired. You can repost it anytime.`,
                    link: "/customer/requests",
                    socketEvent: "ongoing:enquiry-expired",
                    socketPayload,
                }),
                ...activeResponses.map((resp) =>
                    notifyProviderOngoingEnquiry({
                        providerId: String(resp.providerId),
                        eventKey: `ongoing-expired-${updated.enquiryId}-${String(resp.providerId)}`,
                        title: `Ongoing Enquiry Expired (${updated.enquiryId})`,
                        message: `The ongoing enquiry for ${updated.serviceName} has expired.`,
                        link: "/provider/requests",
                        socketEvent: "ongoing:enquiry-expired",
                        socketPayload,
                    })
                ),
            ]);

            return { enquiry: updated, didExpire: true };
        }
        return { enquiry, didExpire: false };
    }

    async expireEnquiryIfNeeded(
        enquiry: OngoingServiceEnquiryDocument | null
    ): Promise<OngoingServiceEnquiryDocument | null> {
        const result = await this.expireEnquiryInternal(enquiry);
        return result.enquiry;
    }

    async expireOverdueEnquiries(limit = 100): Promise<{
        scanned: number;
        expiredCount: number;
    }> {
        const now = new Date();
        const overdue = await OngoingServiceEnquiryModel.find({
            status: { $in: ["OPEN", "RESPONSES_RECEIVED"] },
            expiresAt: { $lte: now },
        }).limit(limit);

        let expiredCount = 0;
        for (const doc of overdue) {
            const { didExpire } = await this.expireEnquiryInternal(doc);
            if (didExpire) {
                expiredCount += 1;
            }
        }
        return { scanned: overdue.length, expiredCount };
    }

    async findEligibleProvidersForEnquiry(params: {
        dispatchMode: "DIRECT" | "BROADCAST";
        invitedProviderId?: string;
        categoryName: string;
        subcategoryName?: string;
        serviceName: string;
        location: OngoingEnquiryLocation;
    }): Promise<any[]> {
        if (params.dispatchMode === "DIRECT") {
            if (!params.invitedProviderId) {
                throw new ApiError(
                    400,
                    "INVITED_PROVIDER_REQUIRED",
                    "invitedProviderId is required for DIRECT enquiries."
                );
            }
            const provider = await UserModel.findById(params.invitedProviderId);
            if (!provider || provider.role !== "provider") {
                throw new ApiError(404, "PROVIDER_NOT_FOUND", "Selected provider was not found.");
            }
            const approval = provider.approvalStatus || (provider.status === "active" ? "approved" : "pending");
            if (
                provider.status !== "active" ||
                approval !== "approved" ||
                provider.providerProfile?.kycStatus !== "verified"
            ) {
                throw new ApiError(
                    400,
                    "PROVIDER_NOT_ELIGIBLE",
                    "Selected provider is not active and KYC-verified."
                );
            }
            if (provider.providerProfile?.acceptingOngoingEnquiries !== true) {
                throw new ApiError(
                    400,
                    "PROVIDER_NOT_OPTED_IN",
                    "Selected provider is not currently accepting ongoing service enquiries."
                );
            }
            if (
                !providerMatchesCapability(
                    provider,
                    params.categoryName,
                    params.subcategoryName,
                    params.serviceName
                )
            ) {
                throw new ApiError(
                    400,
                    "PROVIDER_CAPABILITY_MISMATCH",
                    "Selected provider does not offer the requested service category."
                );
            }
            return [provider];
        }

        const safeCategory = new RegExp(`^${escapeRegex(params.categoryName.trim())}$`, "i");
        const safeCategoryNorm = new RegExp(
            `^${escapeRegex(params.categoryName.replace(/-/g, " ").trim())}$`,
            "i"
        );
        const safeService = new RegExp(`^${escapeRegex(params.serviceName.trim())}$`, "i");
        const safeSub = params.subcategoryName
            ? new RegExp(`^${escapeRegex(params.subcategoryName.trim())}$`, "i")
            : null;

        const candidates = await UserModel.find({
            role: "provider",
            status: "active",
            approvalStatus: { $in: ["approved", null] },
            "providerProfile.kycStatus": "verified",
            "providerProfile.acceptingOngoingEnquiries": true,
            $or: [
                { "providerProfile.mainCategory": safeCategory },
                { "providerProfile.mainCategory": safeCategoryNorm },
                { "providerProfile.additionalCategories": safeCategory },
                { "providerProfile.additionalCategories": safeCategoryNorm },
                { "providerProfile.skills": safeService },
                ...(safeSub ? [{ "providerProfile.skills": safeSub }] : []),
            ],
        }).limit(100);

        return candidates.filter((prov) =>
            providerMatchesServiceArea(prov, params.location)
        );
    }

    async createEnquiry(
        customerId: string,
        data: any,
        files: Express.Multer.File[] = []
    ) {
        const cfg = await this.getConfig();
        if (!cfg.enabled) {
            throw new ApiError(
                403,
                "ONGOING_ENQUIRIES_DISABLED",
                "Ongoing service enquiries are currently disabled by platform policy."
            );
        }

        const customer = await UserModel.findById(customerId);
        if (!customer) {
            throw new ApiError(404, "CUSTOMER_NOT_FOUND", "Customer account not found.");
        }

        const resolvedCatalogue = await categoryService.validateActiveServiceSelection(
            String(data.categoryName || data.categoryId || ""),
            data.serviceName ? String(data.serviceName) : undefined,
            data.subcategoryName ? String(data.subcategoryName) : undefined
        );

        const categoryName = resolvedCatalogue.categoryName || data.categoryName;
        const subcategoryName = resolvedCatalogue.subcategoryName || data.subcategoryName;
        const serviceName = resolvedCatalogue.serviceName || data.serviceName;

        const eligibleProviders = await this.findEligibleProvidersForEnquiry({
            dispatchMode: data.dispatchMode,
            invitedProviderId: data.invitedProviderId,
            categoryName,
            subcategoryName,
            serviceName,
            location: data.location,
        });

        const attachments: Array<{
            publicId: string;
            secureUrl: string;
            resourceType: string;
            format?: string;
            mimeType?: string;
            sizeBytes?: number;
            originalName?: string;
        }> = [];
        const uploadedMediaIds: string[] = [];

        const computedExpiresAt = new Date(
            Date.now() + cfg.defaultExpiryDays * 24 * 60 * 60 * 1000
        );

        let enquiry: OngoingServiceEnquiryDocument;
        try {
            for (const file of files) {
                if (
                    file.mimetype === "image/svg+xml" ||
                    (file.buffer &&
                        !validateOngoingAttachmentSignature(file.buffer, file.mimetype))
                ) {
                    throw new ApiError(
                        400,
                        "CORRUPT_OR_SPOOFED_FILE",
                        `File "${file.originalname}" is unsupported or failed signature validation.`
                    );
                }
                const uploaded = await uploadAndPersistMedia({
                    file: file.buffer ? file : file.path,
                    folder: CLOUDINARY_FOLDERS.REQUESTS,
                    usage: "ongoing_enquiry_media",
                    originalName: file.originalname,
                    isPublic: false,
                    deliveryType: "authenticated",
                    relatedEntityId: customerId,
                    relatedEntityType: "OngoingServiceEnquiry",
                    uploadedBy: customerId,
                });
                if ((uploaded as any).id || (uploaded as any)._id) {
                    uploadedMediaIds.push(
                        String((uploaded as any).id || (uploaded as any)._id)
                    );
                }
                attachments.push({
                    publicId: uploaded.publicId,
                    secureUrl: uploaded.secureUrl,
                    resourceType: uploaded.resourceType || "image",
                    format: uploaded.format,
                    mimeType: file.mimetype,
                    sizeBytes: file.size,
                    originalName: file.originalname,
                });
                if (file.path) {
                    await cleanupTempFile(file.path);
                }
            }

            enquiry = await OngoingServiceEnquiryModel.create({
                enquiryId: generatePublicId("ONQ"),
                customerId: new Types.ObjectId(customerId),
                categoryId: resolvedCatalogue.categoryId || data.categoryId,
                categoryName,
                subcategoryId: resolvedCatalogue.subcategoryId || data.subcategoryId,
                subcategoryName,
                serviceId: resolvedCatalogue.serviceId || data.serviceId,
                serviceName,
                description: data.description,
                attachments,
                location: data.location,
                frequency: data.frequency,
                durationType: data.durationType,
                startDate: data.startDate,
                endDate: data.durationType === "FIXED" ? data.endDate : undefined,
                preferredDays: data.preferredDays || [],
                preferredTimeWindow: data.preferredTimeWindow,
                expectedDurationPerVisitMinutes: data.expectedDurationPerVisitMinutes,
                budgetMin: data.budgetMin,
                budgetMax: data.budgetMax,
                pricingBasis: data.pricingBasis,
                dispatchMode: data.dispatchMode,
                invitedProviderId:
                    data.dispatchMode === "DIRECT" && data.invitedProviderId
                        ? new Types.ObjectId(data.invitedProviderId)
                        : undefined,
                status: "OPEN",
                expiresAt: computedExpiresAt,
                extensionCount: 0,
                repostHistory: data.repostHistory || [],
                repostedFromEnquiryObjectId: data.repostedFromEnquiryObjectId,
            });
        } catch (err) {
            for (const mediaId of uploadedMediaIds) {
                await deleteMedia(mediaId).catch(() => undefined);
            }
            for (const file of files) {
                if (file.path) {
                    await cleanupTempFile(file.path).catch(() => undefined);
                }
            }
            throw err;
        }

        const expiresAt = enquiry.expiresAt || computedExpiresAt;

        if (eligibleProviders.length > 0) {
            await ProviderEnquiryResponseModel.insertMany(
                eligibleProviders.map((prov) => ({
                    responseId: generatePublicId("RESP"),
                    enquiryObjectId: enquiry._id,
                    providerId: prov._id,
                    status: "INVITED",
                })),
                { ordered: false }
            ).catch(() => undefined);

            const nowIso = new Date().toISOString();
            const isDirect = data.dispatchMode === "DIRECT";
            await Promise.allSettled(
                eligibleProviders.map((prov) =>
                    notifyProviderOngoingEnquiry({
                        providerId: String(prov._id),
                        eventKey: `ongoing-invite-${enquiry.enquiryId}-${String(prov._id)}`,
                        title: isDirect
                            ? `Direct Ongoing Enquiry (${enquiry.enquiryId})`
                            : `New Ongoing Enquiry (${enquiry.enquiryId})`,
                        message: `${serviceName} (${data.frequency}) in ${data.location?.locality || ""}, ${data.location?.pinCode || ""}.`,
                        link: "/provider/requests",
                        socketEvent: "ongoing:enquiry-new",
                        socketPayload: {
                            enquiryId: enquiry.enquiryId,
                            status: "OPEN",
                            dispatchMode: data.dispatchMode,
                            serviceName,
                            locality: data.location?.locality,
                            pinCode: data.location?.pinCode,
                            expiresAt: expiresAt.toISOString(),
                            updatedAt: nowIso,
                        },
                    })
                )
            );
        }

        return {
            enquiry: enquiry.toObject(),
            invitedCount: eligibleProviders.length,
        };
    }

    async listCustomerEnquiries(customerId: string) {
        const enquiries = await OngoingServiceEnquiryModel.find({
            customerId: new Types.ObjectId(customerId),
        }).sort({ createdAt: -1 });

        const hydrated = [];
        for (const enq of enquiries) {
            const current = (await this.expireEnquiryIfNeeded(enq)) || enq;
            const responses = await ProviderEnquiryResponseModel.find({
                enquiryObjectId: current._id,
            }).lean();
            hydrated.push({
                ...current.toObject(),
                responseSummary: {
                    totalInvited: responses.length,
                    interestedCount: responses.filter((r) => r.status === "INTERESTED").length,
                    proposalCount: responses.filter((r) => r.status === "PROPOSAL_SUBMITTED").length,
                },
            });
        }
        return hydrated;
    }

    private async findEnquiryByIdentifier(identifier: string) {
        const query = Types.ObjectId.isValid(identifier)
            ? { $or: [{ _id: new Types.ObjectId(identifier) }, { enquiryId: identifier }] }
            : { enquiryId: identifier };
        return OngoingServiceEnquiryModel.findOne(query);
    }

    async getCustomerEnquiryDetail(customerId: string, enquiryIdentifier: string) {
        const found = await this.findEnquiryByIdentifier(enquiryIdentifier);
        if (!found) {
            throw new ApiError(404, "ENQUIRY_NOT_FOUND", "Ongoing enquiry not found.");
        }
        if (String(found.customerId) !== String(customerId)) {
            throw new ApiError(403, "FORBIDDEN", "You do not own this ongoing enquiry.");
        }
        const enquiry = (await this.expireEnquiryIfNeeded(found)) || found;
        const responses = await ProviderEnquiryResponseModel.find({
            enquiryObjectId: enquiry._id,
        })
            .populate(
                "providerId",
                "fullName profilePhoto.secureUrl providerProfile.mainCategory providerProfile.skills providerProfile.kycStatus providerProfile.completedJobsCount providerProfile.averageRating providerProfile.yearsExperience"
            )
            .sort({ proposalSubmittedAt: -1, updatedAt: -1 })
            .lean();

        const plainEnquiry = enquiry.toObject();
        return {
            enquiry: {
                ...plainEnquiry,
                attachments: sanitizeAttachmentMetadata(plainEnquiry.attachments || []),
            },
            responses,
        };
    }

    async getEnquiryAttachmentAccess(
        actorId: string,
        actorRole: "customer" | "provider" | "admin",
        enquiryIdentifier: string,
        attachmentIdentifier: string
    ) {
        const found = await this.findEnquiryByIdentifier(enquiryIdentifier);
        if (!found) {
            throw new ApiError(404, "ENQUIRY_NOT_FOUND", "Ongoing enquiry not found.");
        }
        const enquiry = (await this.expireEnquiryIfNeeded(found)) || found;

        if (actorRole === "customer") {
            if (String(enquiry.customerId) !== String(actorId)) {
                throw new ApiError(403, "FORBIDDEN", "You do not own this ongoing enquiry.");
            }
        } else if (actorRole === "provider") {
            const response = await ProviderEnquiryResponseModel.findOne({
                enquiryObjectId: enquiry._id,
                providerId: new Types.ObjectId(actorId),
            }).lean();
            if (!response) {
                throw new ApiError(
                    403,
                    "PROVIDER_NOT_INVITED",
                    "You are not invited to access attachments for this enquiry."
                );
            }
            const isSelected = response.status === "SELECTED";
            const isActiveInvited =
                ["OPEN", "RESPONSES_RECEIVED"].includes(enquiry.status) &&
                ["INVITED", "INTERESTED", "PROPOSAL_SUBMITTED"].includes(response.status);
            if (!isSelected && !isActiveInvited) {
                throw new ApiError(
                    403,
                    "ATTACHMENT_ACCESS_DENIED",
                    `Attachment access is not permitted when response status is ${response.status} and enquiry status is ${enquiry.status}.`
                );
            }
        } else if (actorRole !== "admin") {
            throw new ApiError(403, "FORBIDDEN", "Unauthorized role.");
        }

        const list = Array.isArray(enquiry.attachments) ? enquiry.attachments : [];
        let decodedParam = attachmentIdentifier;
        try {
            decodedParam = decodeURIComponent(attachmentIdentifier);
        } catch {
            // keep raw
        }

        let targetAttachment = list.find(
            (att: any) =>
                att.publicId === attachmentIdentifier || att.publicId === decodedParam
        );
        if (!targetAttachment && /^\d+$/.test(attachmentIdentifier)) {
            const idx = Number(attachmentIdentifier);
            if (idx >= 0 && idx < list.length) {
                targetAttachment = list[idx];
            }
        }

        if (!targetAttachment) {
            throw new ApiError(
                404,
                "ATTACHMENT_NOT_FOUND",
                "Requested attachment was not found on this enquiry."
            );
        }

        const signed = generateTimeLimitedAssetUrl(
            {
                publicId: targetAttachment.publicId,
                format: targetAttachment.format,
                resourceType: targetAttachment.resourceType,
                originalName: targetAttachment.originalName,
            },
            DEFAULT_ATTACHMENT_TTL_SECONDS
        );

        return {
            url: signed.url,
            expiresAt: signed.expiresAt,
            expiresInSeconds: signed.expiresInSeconds,
            originalName: targetAttachment.originalName,
            mimeType: targetAttachment.mimeType,
            resourceType: targetAttachment.resourceType,
        };
    }

    async cancelEnquiry(
        actorId: string,
        enquiryIdentifier: string,
        reason: string,
        actorRole: "customer" | "admin" = "customer"
    ) {
        const found = await this.findEnquiryByIdentifier(enquiryIdentifier);
        if (!found) {
            throw new ApiError(404, "ENQUIRY_NOT_FOUND", "Ongoing enquiry not found.");
        }
        if (actorRole !== "admin" && String(found.customerId) !== String(actorId)) {
            throw new ApiError(403, "FORBIDDEN", "You do not own this ongoing enquiry.");
        }
        const enquiry = (await this.expireEnquiryIfNeeded(found)) || found;
        if (!["OPEN", "RESPONSES_RECEIVED"].includes(enquiry.status)) {
            throw new ApiError(
                409,
                "ENQUIRY_NOT_CANCELLABLE",
                `Cannot cancel enquiry in ${enquiry.status} status.`
            );
        }

        const activeResponses = await ProviderEnquiryResponseModel.find({
            enquiryObjectId: enquiry._id,
            status: { $in: ["INVITED", "INTERESTED", "PROPOSAL_SUBMITTED"] },
        })
            .select("providerId")
            .lean();

        const now = new Date();
        enquiry.status = "CANCELLED";
        enquiry.cancellationReason = reason;
        enquiry.cancelledAt = now;
        enquiry.cancelledBy = new Types.ObjectId(actorId);
        await enquiry.save();

        await ProviderEnquiryResponseModel.updateMany(
            {
                enquiryObjectId: enquiry._id,
                status: { $in: ["INVITED", "INTERESTED", "PROPOSAL_SUBMITTED"] },
            },
            { $set: { status: "CANCELLED" } }
        );

        const socketPayload = {
            enquiryId: enquiry.enquiryId,
            status: "CANCELLED",
            serviceName: enquiry.serviceName,
            locality: enquiry.location?.locality,
            pinCode: enquiry.location?.pinCode,
            updatedAt: now.toISOString(),
        };

        await Promise.allSettled([
            notifyCustomerOngoingEnquiry({
                customerId: String(enquiry.customerId),
                eventKey: `ongoing-cancelled-${enquiry.enquiryId}-customer`,
                title: `Ongoing Enquiry Cancelled (${enquiry.enquiryId})`,
                message:
                    actorRole === "admin"
                        ? `Your ongoing enquiry for ${enquiry.serviceName} was closed by Admin: ${reason}`
                        : `Your ongoing enquiry for ${enquiry.serviceName} has been cancelled.`,
                link: "/customer/requests",
                socketEvent: "ongoing:enquiry-updated",
                socketPayload,
            }),
            ...activeResponses.map((resp) =>
                notifyProviderOngoingEnquiry({
                    providerId: String(resp.providerId),
                    eventKey: `ongoing-cancelled-${enquiry.enquiryId}-${String(resp.providerId)}`,
                    title:
                        actorRole === "admin"
                            ? `Ongoing Enquiry Closed (${enquiry.enquiryId})`
                            : `Ongoing Enquiry Cancelled (${enquiry.enquiryId})`,
                    message:
                        actorRole === "admin"
                            ? `The ongoing enquiry for ${enquiry.serviceName} was closed by Admin.`
                            : `The customer cancelled the ongoing enquiry for ${enquiry.serviceName}.`,
                    link: "/provider/requests",
                    socketEvent: "ongoing:enquiry-updated",
                    socketPayload,
                })
            ),
        ]);

        return enquiry.toObject();
    }

    async extendEnquiryDeadline(
        customerId: string,
        enquiryIdentifier: string,
        extraDays?: number
    ) {
        const found = await this.findEnquiryByIdentifier(enquiryIdentifier);
        if (!found) {
            throw new ApiError(404, "ENQUIRY_NOT_FOUND", "Ongoing enquiry not found.");
        }
        if (String(found.customerId) !== String(customerId)) {
            throw new ApiError(403, "FORBIDDEN", "You do not own this ongoing enquiry.");
        }
        const enquiry = (await this.expireEnquiryIfNeeded(found)) || found;
        if (enquiry.status === "EXPIRED") {
            throw new ApiError(
                409,
                "ENQUIRY_EXPIRED",
                "Expired enquiries cannot be extended; please repost the enquiry instead."
            );
        }
        if (!["OPEN", "RESPONSES_RECEIVED"].includes(enquiry.status)) {
            throw new ApiError(
                409,
                "ENQUIRY_NOT_EXTENDABLE",
                `Cannot extend enquiry in ${enquiry.status} status.`
            );
        }

        const cfg = await this.getConfig();
        if (enquiry.extensionCount >= cfg.maxExtensions) {
            throw new ApiError(
                409,
                "MAX_EXTENSIONS_REACHED",
                `Maximum of ${cfg.maxExtensions} deadline extensions reached.`
            );
        }

        const daysToAdd = extraDays ?? cfg.defaultExpiryDays;
        enquiry.expiresAt = new Date(
            enquiry.expiresAt.getTime() + daysToAdd * 24 * 60 * 60 * 1000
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
        await Promise.allSettled(
            activeResponses.map((resp) =>
                notifyProviderOngoingEnquiry({
                    providerId: String(resp.providerId),
                    eventKey: `ongoing-extended-${enquiry.enquiryId}-ext${enquiry.extensionCount}-${String(resp.providerId)}`,
                    title: `Enquiry Deadline Extended (${enquiry.enquiryId})`,
                    message: `The customer extended the deadline for ${enquiry.serviceName}.`,
                    link: "/provider/requests",
                    socketEvent: "ongoing:enquiry-updated",
                    socketPayload: {
                        enquiryId: enquiry.enquiryId,
                        status: enquiry.status,
                        serviceName: enquiry.serviceName,
                        expiresAt: enquiry.expiresAt.toISOString(),
                        updatedAt: nowIso,
                    },
                })
            )
        );

        return enquiry.toObject();
    }

    async repostEnquiry(
        customerId: string,
        enquiryIdentifier: string,
        overrides: { reason?: string; startDate?: string; endDate?: string } = {}
    ) {
        const found = await this.findEnquiryByIdentifier(enquiryIdentifier);
        if (!found) {
            throw new ApiError(404, "ENQUIRY_NOT_FOUND", "Ongoing enquiry not found.");
        }
        if (String(found.customerId) !== String(customerId)) {
            throw new ApiError(403, "FORBIDDEN", "You do not own this ongoing enquiry.");
        }
        const original = (await this.expireEnquiryIfNeeded(found)) || found;
        if (!["EXPIRED", "CANCELLED"].includes(original.status)) {
            throw new ApiError(
                409,
                "REPOST_NOT_ALLOWED",
                "Only EXPIRED or CANCELLED enquiries can be reposted."
            );
        }

        const history = [
            ...(original.repostHistory || []),
            {
                previousEnquiryObjectId: original._id,
                repostedAt: new Date(),
                reason: overrides.reason,
            },
        ];

        const repostResult = await this.createEnquiry(customerId, {
            categoryId: original.categoryId,
            categoryName: original.categoryName,
            subcategoryId: original.subcategoryId,
            subcategoryName: original.subcategoryName,
            serviceId: original.serviceId,
            serviceName: original.serviceName,
            description: original.description,
            location: original.location,
            frequency: original.frequency,
            durationType: original.durationType,
            startDate: overrides.startDate || original.startDate,
            endDate: overrides.endDate || original.endDate,
            preferredDays: original.preferredDays,
            preferredTimeWindow: original.preferredTimeWindow,
            expectedDurationPerVisitMinutes: original.expectedDurationPerVisitMinutes,
            budgetMin: original.budgetMin,
            budgetMax: original.budgetMax,
            pricingBasis: original.pricingBasis,
            dispatchMode: original.dispatchMode,
            invitedProviderId: original.invitedProviderId
                ? String(original.invitedProviderId)
                : undefined,
            repostedFromEnquiryObjectId: original._id,
            repostHistory: history,
        });

        await notifyCustomerOngoingEnquiry({
            customerId,
            eventKey: `ongoing-reposted-${repostResult.enquiry.enquiryId}-customer`,
            title: `Ongoing Enquiry Reposted (${repostResult.enquiry.enquiryId})`,
            message: `Your ongoing enquiry for ${original.serviceName} has been reposted and sent to ${repostResult.invitedCount} provider(s).`,
            link: "/customer/requests",
            socketEvent: "ongoing:enquiry-updated",
            socketPayload: {
                enquiryId: repostResult.enquiry.enquiryId,
                status: "OPEN",
                serviceName: original.serviceName,
                updatedAt: new Date().toISOString(),
            },
        });

        return repostResult;
    }

    async selectProposal(
        customerId: string,
        enquiryIdentifier: string,
        responseIdentifier: string
    ) {
        const found = await this.findEnquiryByIdentifier(enquiryIdentifier);
        if (!found) {
            throw new ApiError(404, "ENQUIRY_NOT_FOUND", "Ongoing enquiry not found.");
        }
        if (String(found.customerId) !== String(customerId)) {
            throw new ApiError(403, "FORBIDDEN", "You do not own this ongoing enquiry.");
        }

        const checked = (await this.expireEnquiryIfNeeded(found)) || found;
        if (checked.status === "EXPIRED") {
            throw new ApiError(409, "ENQUIRY_EXPIRED", "This enquiry has expired.");
        }
        if (!["OPEN", "RESPONSES_RECEIVED"].includes(checked.status)) {
            throw new ApiError(
                409,
                "ENQUIRY_NOT_SELECTABLE",
                `Proposal selection is not allowed when enquiry is ${checked.status}.`
            );
        }

        const responseQuery = Types.ObjectId.isValid(responseIdentifier)
            ? {
                  $or: [
                      { _id: new Types.ObjectId(responseIdentifier) },
                      { responseId: responseIdentifier },
                  ],
              }
            : { responseId: responseIdentifier };

        const selectedResponse = await ProviderEnquiryResponseModel.findOne({
            ...responseQuery,
            enquiryObjectId: checked._id,
        });

        if (!selectedResponse) {
            throw new ApiError(
                404,
                "PROPOSAL_NOT_FOUND",
                "Proposal does not exist for this enquiry."
            );
        }
        if (selectedResponse.status !== "PROPOSAL_SUBMITTED") {
            throw new ApiError(
                409,
                "PROPOSAL_NOT_SUBMITTED",
                "Only a PROPOSAL_SUBMITTED response can be selected by the customer."
            );
        }

        const executeSelection = async (session?: mongoose.ClientSession) => {
            const now = new Date();
            await acquireProviderScheduleLock(selectedResponse.providerId, session);

            const effectiveStartDate =
                selectedResponse.proposedStartDate || checked.startDate;
            const parsedWindow = parseTimeWindow(
                checked.preferredTimeWindow,
                undefined,
                undefined,
                checked.expectedDurationPerVisitMinutes
            );
            const monthlyDayOfMonth =
                checked.frequency === "MONTHLY"
                    ? Number(effectiveStartDate.split("-")[2]) || 1
                    : undefined;

            const scheduleConflict = await checkRecurringCommitmentConflicts(
                {
                    providerId: selectedResponse.providerId,
                    commitment: {
                        agreedFrequency: checked.frequency,
                        startDate: effectiveStartDate,
                        endDate: checked.endDate,
                        durationType: checked.durationType,
                        recurringSchedule: {
                            preferredDays: checked.preferredDays,
                            preferredTimeWindow: checked.preferredTimeWindow,
                            startTime: parsedWindow?.startTime,
                            endTime: parsedWindow?.endTime,
                            timezone: BUSINESS_TIMEZONE,
                            expectedDurationPerVisitMinutes:
                                checked.expectedDurationPerVisitMinutes,
                            monthlyDayOfMonth,
                        },
                    },
                },
                session
            );
            if (scheduleConflict.hasConflict) {
                throw new ApiError(
                    409,
                    "SCHEDULE_CONFLICT",
                    scheduleConflict.reason ||
                        "Provider already has a conflicting booking or ongoing engagement for this schedule."
                );
            }

            const claimed = await OngoingServiceEnquiryModel.findOneAndUpdate(
                {
                    _id: checked._id,
                    customerId: new Types.ObjectId(customerId),
                    status: { $in: ["OPEN", "RESPONSES_RECEIVED"] },
                    expiresAt: { $gt: now },
                },
                {
                    $set: {
                        status: "ENGAGEMENT_CREATED",
                        selectedResponseObjectId: selectedResponse._id,
                    },
                },
                { returnDocument: "after", ...(session ? { session } : {}) }
            );

            if (!claimed) {
                throw new ApiError(
                    409,
                    "ENQUIRY_ALREADY_CLAIMED",
                    "This enquiry has already been claimed, cancelled, or expired."
                );
            }

            await ProviderEnquiryResponseModel.updateOne(
                { _id: selectedResponse._id, status: "PROPOSAL_SUBMITTED" },
                { $set: { status: "SELECTED", respondedAt: now } },
                session ? { session } : undefined
            );

            await ProviderEnquiryResponseModel.updateMany(
                {
                    enquiryObjectId: checked._id,
                    _id: { $ne: selectedResponse._id },
                    status: "PROPOSAL_SUBMITTED",
                },
                { $set: { status: "NOT_SELECTED" } },
                session ? { session } : undefined
            );

            await ProviderEnquiryResponseModel.updateMany(
                {
                    enquiryObjectId: checked._id,
                    _id: { $ne: selectedResponse._id },
                    status: { $in: ["INVITED", "INTERESTED"] },
                },
                { $set: { status: "CANCELLED" } },
                session ? { session } : undefined
            );

            const createdDocs = await OngoingEngagementModel.create(
                [
                    {
                        engagementId: generatePublicId("ENG"),
                        enquiryObjectId: checked._id,
                        selectedResponseObjectId: selectedResponse._id,
                        customerId: checked.customerId,
                        providerId: selectedResponse.providerId,
                        serviceSnapshot: {
                            categoryId: checked.categoryId,
                            categoryName: checked.categoryName,
                            subcategoryId: checked.subcategoryId,
                            subcategoryName: checked.subcategoryName,
                            serviceId: checked.serviceId,
                            serviceName: checked.serviceName,
                            description: checked.description,
                            location: checked.location,
                        },
                        agreedPrice: selectedResponse.proposedRate!,
                        pricingBasis: selectedResponse.pricingBasis!,
                        agreedFrequency: checked.frequency,
                        recurringSchedule: {
                            preferredDays: checked.preferredDays,
                            preferredTimeWindow: checked.preferredTimeWindow,
                            startTime: parsedWindow?.startTime,
                            endTime: parsedWindow?.endTime,
                            timezone: BUSINESS_TIMEZONE,
                            expectedDurationPerVisitMinutes:
                                checked.expectedDurationPerVisitMinutes,
                            monthlyDayOfMonth,
                            proposedScheduleNote: selectedResponse.proposedSchedule,
                        },
                        startDate: effectiveStartDate,
                        endDate: checked.endDate,
                        durationType: checked.durationType,
                        termsAndConditions: selectedResponse.termsAndConditions,
                        status: "ACTIVE",
                        statusHistory: [],
                    },
                ],
                session ? { session } : undefined
            );

            const engagement = createdDocs[0];
            claimed.engagementObjectId = engagement._id as Types.ObjectId;
            if (typeof claimed.save === "function") {
                await claimed.save(session ? { session } : undefined);
            }

            return { enquiry: claimed.toObject(), engagement: engagement.toObject() };
        };

        const competingResponses = await ProviderEnquiryResponseModel.find({
            enquiryObjectId: checked._id,
            _id: { $ne: selectedResponse._id },
            status: { $in: ["INVITED", "INTERESTED", "PROPOSAL_SUBMITTED"] },
        })
            .select("providerId status")
            .lean();

        const finalizeNotifications = async (txResult: {
            enquiry: any;
            engagement: any;
        }) => {
            const nowIso = new Date().toISOString();
            const engId = txResult.engagement.engagementId;
            await Promise.allSettled([
                notifyCustomerOngoingEnquiry({
                    customerId,
                    eventKey: `ongoing-eng-created-${checked.enquiryId}-${engId}`,
                    title: `Ongoing Engagement Created (${engId})`,
                    message: `Your proposal selection is confirmed and engagement ${engId} for ${checked.serviceName} is now ACTIVE.`,
                    link: "/customer/requests",
                    socketEvent: "ongoing:provider-selected",
                    socketPayload: {
                        enquiryId: checked.enquiryId,
                        responseId: selectedResponse.responseId,
                        engagementId: engId,
                        status: "ENGAGEMENT_CREATED",
                        serviceName: checked.serviceName,
                        updatedAt: nowIso,
                    },
                }),
                notifyProviderOngoingEnquiry({
                    providerId: String(selectedResponse.providerId),
                    eventKey: `ongoing-selected-${checked.enquiryId}-${String(selectedResponse.providerId)}`,
                    title: `Proposal Selected (${checked.enquiryId})`,
                    message: `Congratulations! Your proposal for ${checked.serviceName} was selected (${engId}).`,
                    link: "/provider/requests",
                    socketEvent: "ongoing:provider-selected",
                    socketPayload: {
                        enquiryId: checked.enquiryId,
                        responseId: selectedResponse.responseId,
                        engagementId: engId,
                        status: "SELECTED",
                        serviceName: checked.serviceName,
                        locality: checked.location?.locality,
                        pinCode: checked.location?.pinCode,
                        updatedAt: nowIso,
                    },
                }),
                ...competingResponses.map((other) =>
                    notifyProviderOngoingEnquiry({
                        providerId: String(other.providerId),
                        eventKey: `ongoing-not-selected-${checked.enquiryId}-${String(other.providerId)}`,
                        title: `Enquiry Filled (${checked.enquiryId})`,
                        message: `Another provider was selected for ${checked.serviceName}.`,
                        link: "/provider/requests",
                        socketEvent: "ongoing:enquiry-updated",
                        socketPayload: {
                            enquiryId: checked.enquiryId,
                            status: "ENGAGEMENT_CREATED",
                            serviceName: checked.serviceName,
                            updatedAt: nowIso,
                        },
                    })
                ),
            ]);
            return txResult;
        };

        if (OngoingServiceEnquiryModel.db.readyState === 1) {
            const session = await mongoose.startSession();
            try {
                let txResult:
                    | { enquiry: any; engagement: any }
                    | undefined;
                await session.withTransaction(async () => {
                    txResult = await executeSelection(session);
                });
                if (!txResult) {
                    throw new ApiError(
                        500,
                        "SELECTION_FAILED",
                        "Could not complete proposal selection."
                    );
                }
                return finalizeNotifications(txResult);
            } finally {
                await session.endSession();
            }
        }

        const directResult = await executeSelection();
        return finalizeNotifications(directResult);
    }

    async listProviderEnquiries(providerId: string) {
        const responses = await ProviderEnquiryResponseModel.find({
            providerId: new Types.ObjectId(providerId),
        })
            .sort({ createdAt: -1 })
            .lean();

        const items = [];
        for (const resp of responses) {
            const enq = await OngoingServiceEnquiryModel.findById(resp.enquiryObjectId);
            if (!enq) continue;
            const current = (await this.expireEnquiryIfNeeded(enq)) || enq;
            const latestResp =
                current.status === "EXPIRED" &&
                ["INVITED", "INTERESTED", "PROPOSAL_SUBMITTED"].includes(resp.status)
                    ? { ...resp, status: "EXPIRED" as const }
                    : resp;
            items.push({
                response: latestResp,
                enquiry: sanitizeEnquiryForProvider(current, latestResp.status),
            });
        }
        return items;
    }

    private async loadProviderInvitedEnquiry(providerId: string, enquiryIdentifier: string) {
        const found = await this.findEnquiryByIdentifier(enquiryIdentifier);
        if (!found) {
            throw new ApiError(404, "ENQUIRY_NOT_FOUND", "Ongoing enquiry not found.");
        }
        const enquiry = (await this.expireEnquiryIfNeeded(found)) || found;
        const response = await ProviderEnquiryResponseModel.findOne({
            enquiryObjectId: enquiry._id,
            providerId: new Types.ObjectId(providerId),
        });
        if (!response) {
            throw new ApiError(
                403,
                "PROVIDER_NOT_INVITED",
                "You are not invited to respond to this ongoing enquiry."
            );
        }
        return { enquiry, response };
    }

    async expressInterest(providerId: string, enquiryIdentifier: string, message?: string) {
        const { enquiry, response } = await this.loadProviderInvitedEnquiry(
            providerId,
            enquiryIdentifier
        );
        if (enquiry.status === "EXPIRED") {
            throw new ApiError(409, "ENQUIRY_EXPIRED", "This enquiry has expired.");
        }
        if (!["OPEN", "RESPONSES_RECEIVED"].includes(enquiry.status)) {
            throw new ApiError(
                409,
                "ENQUIRY_CLOSED",
                `Enquiry is ${enquiry.status} and no longer accepting responses.`
            );
        }
        if (!["INVITED", "INTERESTED"].includes(response.status)) {
            throw new ApiError(
                409,
                "INVALID_RESPONSE_TRANSITION",
                `Cannot express interest when response is ${response.status}.`
            );
        }

        const now = new Date();
        response.status = "INTERESTED";
        response.interestedAt = response.interestedAt || now;
        response.respondedAt = now;
        if (message !== undefined) response.message = message;
        await response.save();

        await notifyCustomerOngoingEnquiry({
            customerId: String(enquiry.customerId),
            eventKey: `ongoing-interest-${enquiry.enquiryId}-${providerId}`,
            title: `Provider Interested (${enquiry.enquiryId})`,
            message: `A provider expressed interest in your ongoing enquiry for ${enquiry.serviceName}.`,
            link: "/customer/requests",
            socketEvent: "ongoing:enquiry-updated",
            socketPayload: {
                enquiryId: enquiry.enquiryId,
                responseId: response.responseId,
                status: enquiry.status,
                serviceName: enquiry.serviceName,
                updatedAt: now.toISOString(),
            },
        });

        return response.toObject();
    }

    async submitOrUpdateProposal(
        providerId: string,
        enquiryIdentifier: string,
        data: {
            proposedRate: number;
            pricingBasis: any;
            proposedSchedule: string;
            proposedAvailability?: string;
            proposedStartDate: string;
            durationCommitment?: string;
            termsAndConditions: string;
            message?: string;
        }
    ) {
        const { enquiry, response } = await this.loadProviderInvitedEnquiry(
            providerId,
            enquiryIdentifier
        );
        if (enquiry.status === "EXPIRED") {
            throw new ApiError(409, "ENQUIRY_EXPIRED", "This enquiry has expired.");
        }
        if (!["OPEN", "RESPONSES_RECEIVED"].includes(enquiry.status)) {
            throw new ApiError(
                409,
                "ENQUIRY_CLOSED",
                `Enquiry is ${enquiry.status} and no longer accepting proposals.`
            );
        }
        if (!["INVITED", "INTERESTED", "PROPOSAL_SUBMITTED"].includes(response.status)) {
            throw new ApiError(
                409,
                "PROPOSAL_LOCKED",
                `Cannot submit or update proposal when response status is ${response.status}.`
            );
        }

        const now = new Date();
        const isUpdate = response.status === "PROPOSAL_SUBMITTED";
        if (isUpdate) {
            response.proposalHistory = response.proposalHistory || [];
            response.proposalHistory.push({
                action: "UPDATED",
                previousStatus: response.status,
                proposedRate: response.proposedRate,
                pricingBasis: response.pricingBasis,
                proposedSchedule: response.proposedSchedule,
                proposedAvailability: response.proposedAvailability,
                proposedStartDate: response.proposedStartDate,
                durationCommitment: response.durationCommitment,
                termsAndConditions: response.termsAndConditions,
                message: response.message,
                recordedAt: now,
            });
        }

        response.status = "PROPOSAL_SUBMITTED";
        response.proposedRate = data.proposedRate;
        response.pricingBasis = data.pricingBasis;
        response.proposedSchedule = data.proposedSchedule;
        response.proposedAvailability = data.proposedAvailability;
        response.proposedStartDate = data.proposedStartDate;
        response.durationCommitment = data.durationCommitment;
        response.termsAndConditions = data.termsAndConditions;
        response.message = data.message;
        response.proposalSubmittedAt = response.proposalSubmittedAt || now;
        response.respondedAt = now;
        await response.save();

        if (enquiry.status === "OPEN") {
            await OngoingServiceEnquiryModel.updateOne(
                { _id: enquiry._id, status: "OPEN" },
                { $set: { status: "RESPONSES_RECEIVED" } }
            );
        }

        const historyLen = (response.proposalHistory || []).length;
        await notifyCustomerOngoingEnquiry({
            customerId: String(enquiry.customerId),
            eventKey: isUpdate
                ? `ongoing-proposal-upd-${enquiry.enquiryId}-${response.responseId}-${historyLen}`
                : `ongoing-proposal-sub-${enquiry.enquiryId}-${response.responseId}`,
            title: isUpdate
                ? `Proposal Updated (${enquiry.enquiryId})`
                : `New Proposal Received (${enquiry.enquiryId})`,
            message: isUpdate
                ? `A provider updated their proposal for ${enquiry.serviceName}.`
                : `A provider submitted a proposal for ${enquiry.serviceName}.`,
            link: "/customer/requests",
            socketEvent: isUpdate ? "ongoing:proposal-updated" : "ongoing:proposal-received",
            socketPayload: {
                enquiryId: enquiry.enquiryId,
                responseId: response.responseId,
                status: "PROPOSAL_SUBMITTED",
                serviceName: enquiry.serviceName,
                updatedAt: now.toISOString(),
            },
        });

        return response.toObject();
    }

    async declineEnquiry(providerId: string, enquiryIdentifier: string) {
        const { enquiry, response } = await this.loadProviderInvitedEnquiry(
            providerId,
            enquiryIdentifier
        );
        if (enquiry.status === "EXPIRED") {
            throw new ApiError(409, "ENQUIRY_EXPIRED", "This enquiry has expired.");
        }
        if (!["OPEN", "RESPONSES_RECEIVED"].includes(enquiry.status)) {
            throw new ApiError(
                409,
                "ENQUIRY_CLOSED",
                `Cannot decline an enquiry in ${enquiry.status} status.`
            );
        }
        if (!["INVITED", "INTERESTED"].includes(response.status)) {
            throw new ApiError(
                409,
                "INVALID_RESPONSE_TRANSITION",
                `Cannot decline when response status is ${response.status}.`
            );
        }

        const now = new Date();
        response.status = "DECLINED";
        response.declinedAt = now;
        response.respondedAt = now;
        await response.save();

        await notifyCustomerOngoingEnquiry({
            customerId: String(enquiry.customerId),
            eventKey: `ongoing-declined-${enquiry.enquiryId}-${providerId}`,
            title: `Provider Declined (${enquiry.enquiryId})`,
            message: `An invited provider declined your ongoing enquiry for ${enquiry.serviceName}.`,
            link: "/customer/requests",
            socketEvent: "ongoing:enquiry-updated",
            socketPayload: {
                enquiryId: enquiry.enquiryId,
                responseId: response.responseId,
                status: enquiry.status,
                serviceName: enquiry.serviceName,
                updatedAt: now.toISOString(),
            },
        });

        return response.toObject();
    }

    async withdrawProposal(providerId: string, enquiryIdentifier: string) {
        const { enquiry, response } = await this.loadProviderInvitedEnquiry(
            providerId,
            enquiryIdentifier
        );
        if (!["OPEN", "RESPONSES_RECEIVED"].includes(enquiry.status)) {
            throw new ApiError(
                409,
                "PROPOSAL_LOCKED",
                `Cannot withdraw proposal when enquiry is ${enquiry.status}.`
            );
        }
        if (!["INTERESTED", "PROPOSAL_SUBMITTED"].includes(response.status)) {
            throw new ApiError(
                409,
                "INVALID_RESPONSE_TRANSITION",
                `Cannot withdraw when response status is ${response.status}.`
            );
        }

        const now = new Date();
        response.proposalHistory = response.proposalHistory || [];
        response.proposalHistory.push({
            action: "WITHDRAWN",
            previousStatus: response.status,
            proposedRate: response.proposedRate,
            pricingBasis: response.pricingBasis,
            proposedSchedule: response.proposedSchedule,
            proposedAvailability: response.proposedAvailability,
            proposedStartDate: response.proposedStartDate,
            durationCommitment: response.durationCommitment,
            termsAndConditions: response.termsAndConditions,
            message: response.message,
            recordedAt: now,
        });
        response.status = "WITHDRAWN";
        response.withdrawnAt = now;
        response.respondedAt = now;
        await response.save();

        const historyLen = response.proposalHistory.length;
        await notifyCustomerOngoingEnquiry({
            customerId: String(enquiry.customerId),
            eventKey: `ongoing-proposal-wd-${enquiry.enquiryId}-${response.responseId}-${historyLen}`,
            title: `Proposal Withdrawn (${enquiry.enquiryId})`,
            message: `A provider withdrew their proposal for ${enquiry.serviceName}.`,
            link: "/customer/requests",
            socketEvent: "ongoing:proposal-withdrawn",
            socketPayload: {
                enquiryId: enquiry.enquiryId,
                responseId: response.responseId,
                status: "WITHDRAWN",
                serviceName: enquiry.serviceName,
                updatedAt: now.toISOString(),
            },
        });

        return response.toObject();
    }

    async listProviderProposalHistory(providerId: string) {
        return this.listProviderEnquiries(providerId);
    }

    async listEngagements(userId: string, role: "customer" | "provider") {
        const filter =
            role === "customer"
                ? { customerId: new Types.ObjectId(userId) }
                : { providerId: new Types.ObjectId(userId) };
        const query = OngoingEngagementModel.find(filter).sort({ createdAt: -1 });
        if (role === "provider") {
            query.populate("customerId", "fullName mobile");
        } else {
            query.populate("providerId", "fullName providerProfile.mainCategory");
        }
        return query.lean();
    }

    async updateEngagementStatus(
        userId: string,
        role: "customer" | "provider" | "admin",
        engagementIdentifier: string,
        nextStatus: OngoingEngagementStatus,
        reason?: string
    ) {
        const query = Types.ObjectId.isValid(engagementIdentifier)
            ? {
                  $or: [
                      { _id: new Types.ObjectId(engagementIdentifier) },
                      { engagementId: engagementIdentifier },
                  ],
              }
            : { engagementId: engagementIdentifier };
        const engagement = await OngoingEngagementModel.findOne(query);
        if (!engagement) {
            throw new ApiError(404, "ENGAGEMENT_NOT_FOUND", "Ongoing engagement not found.");
        }
        if (
            role !== "admin" &&
            String(role === "customer" ? engagement.customerId : engagement.providerId) !==
                String(userId)
        ) {
            throw new ApiError(403, "FORBIDDEN", "You do not have access to this engagement.");
        }

        const prevStatus = engagement.status;
        if (["COMPLETED", "TERMINATED", "CANCELLED"].includes(prevStatus)) {
            throw new ApiError(
                409,
                "ENGAGEMENT_CLOSED",
                `Engagement is already ${prevStatus}.`
            );
        }
        if (prevStatus === nextStatus) {
            throw new ApiError(
                409,
                "INVALID_ENGAGEMENT_TRANSITION",
                `Engagement is already in ${nextStatus} status.`
            );
        }

        const allowedTransitions: Record<
            string,
            Partial<Record<OngoingEngagementStatus, Array<"customer" | "provider" | "admin">>>
        > = {
            ACTIVE: {
                PAUSED: ["customer", "provider", "admin"],
                COMPLETED: ["customer", "admin"],
                TERMINATED: ["customer", "provider", "admin"],
                CANCELLED: ["customer", "admin"],
            },
            PAUSED: {
                ACTIVE: ["customer", "provider", "admin"],
                COMPLETED: ["customer", "admin"],
                TERMINATED: ["customer", "provider", "admin"],
                CANCELLED: ["customer", "admin"],
            },
        };

        const permittedRoles = allowedTransitions[prevStatus]?.[nextStatus];
        if (!permittedRoles) {
            throw new ApiError(
                409,
                "INVALID_ENGAGEMENT_TRANSITION",
                `Transition from ${prevStatus} to ${nextStatus} is not allowed.`
            );
        }
        if (!permittedRoles.includes(role)) {
            throw new ApiError(
                403,
                "FORBIDDEN",
                `Role "${role}" is not permitted to transition engagement to ${nextStatus}.`
            );
        }

        const trimmedReason = String(reason || "").trim();
        if (
            (nextStatus === "TERMINATED" || nextStatus === "CANCELLED") &&
            trimmedReason.length < 3
        ) {
            throw new ApiError(
                400,
                "REASON_REQUIRED",
                `A reason (minimum 3 characters) is required when setting status to ${nextStatus}.`
            );
        }

        const applyEngagementStatusUpdate = async (
            session?: mongoose.ClientSession
        ) => {
            const now = new Date();
            if (prevStatus === "PAUSED" && nextStatus === "ACTIVE") {
                await acquireProviderScheduleLock(engagement.providerId, session);
                const conflict = await checkRecurringCommitmentConflicts(
                    {
                        providerId: engagement.providerId,
                        commitment: engagement,
                        excludeEngagementId: engagement.engagementId,
                    },
                    session
                );
                if (conflict.hasConflict) {
                    throw new ApiError(
                        409,
                        "SCHEDULE_CONFLICT",
                        conflict.reason ||
                            "Cannot resume engagement because the provider now has a conflicting booking or ongoing engagement."
                    );
                }
            }

            engagement.status = nextStatus;
            if (nextStatus === "PAUSED") engagement.pausedAt = now;
            if (nextStatus === "COMPLETED") {
                engagement.completedAt = now;
                engagement.effectiveTerminationDate = getKolkataTodayIso(now);
            }
            if (nextStatus === "TERMINATED") {
                engagement.terminatedAt = now;
                engagement.terminationReason = trimmedReason;
                engagement.effectiveTerminationDate = getKolkataTodayIso(now);
            }
            if (nextStatus === "CANCELLED") {
                engagement.cancelledAt = now;
                engagement.terminationReason = trimmedReason;
                engagement.effectiveTerminationDate = getKolkataTodayIso(now);
            }
            engagement.statusHistory.push({
                previousStatus: prevStatus,
                nextStatus,
                changedBy: new Types.ObjectId(userId),
                changedByRole: role,
                reason: trimmedReason || undefined,
                changedAt: now,
            });
            await engagement.save(session ? { session } : undefined);
            return engagement.toObject();
        };

        if (
            prevStatus === "PAUSED" &&
            nextStatus === "ACTIVE" &&
            OngoingEngagementModel.db.readyState === 1
        ) {
            const session = await mongoose.startSession();
            try {
                let updated: any;
                await session.withTransaction(async () => {
                    updated = await applyEngagementStatusUpdate(session);
                });
                return updated;
            } finally {
                await session.endSession();
            }
        }

        return applyEngagementStatusUpdate();
    }
}

export const ongoingEnquiryService = new OngoingEnquiryService();
