import type { Request, Response } from "express";
import {
    UserModel,
    resolveProviderDisplayName,
    type UserDocument,
} from "../users/user.model.js";
import { AuthSessionModel } from "../auth/authSession.model.js";
import { clearPasswordLink } from "../auth/passwordLink.service.js";
import { isEligiblePublicAccount } from "../auth/passwordPolicy.js";
import { AuditLogModel } from "./audit.model.js";
import { EmailNotificationModel } from "./emailNotification.model.js";
import { ApiError } from "../../utils/apiError.js";
import { resolveAssetUrl } from "../../utils/cloudinary.js";
import {
    queueAndDispatchRegistrationEmail,
    sendAccountActivation,
    sendKycStatusEmail,
} from "../../services/email/email.service.js";
import type {
    ListRegistrationsQuery,
    RejectRegistrationInput,
    KycDecisionInput,
} from "./adminRegistration.validation.js";

function getAdminUser(req: Request): { id: string; email: string } {
    const authUser = (
        req as Request & { auth?: { user: { id: string; email: string; role: string } } }
    ).auth?.user;
    if (!authUser || authUser.role !== "admin") {
        throw new ApiError(403, "FORBIDDEN", "Administrative privilege required.");
    }
    return { id: String(authUser.id), email: String(authUser.email) };
}

/**
 * GET /api/v1/admin/registrations/stats
 * Aggregates live MongoDB registration counts and KPI metrics.
 */
export async function getRegistrationStats(
    _req: Request,
    res: Response
): Promise<void> {
    const [customerCounts, providerCounts] = await Promise.all([
        UserModel.aggregate([
            { $match: { role: "customer" } },
            {
                $group: {
                    _id: "$approvalStatus",
                    count: { $sum: 1 },
                },
            },
        ]),
        UserModel.aggregate([
            { $match: { role: "provider" } },
            {
                $group: {
                    _id: {
                        approvalStatus: "$approvalStatus",
                        kycStatus: "$providerProfile.kycStatus",
                    },
                    count: { $sum: 1 },
                },
            },
        ]),
    ]);

    const customerStats = {
        total: 0,
        pending: 0,
        under_review: 0,
        approved: 0,
        rejected: 0,
    };

    for (const group of customerCounts) {
        const count = group.count || 0;
        customerStats.total += count;
        const status = group._id as keyof typeof customerStats;
        if (status && status in customerStats) {
            customerStats[status] += count;
        }
    }

    const providerStats = {
        total: 0,
        pending: 0,
        under_review: 0,
        approved: 0,
        rejected: 0,
        kycPending: 0,
        kycUnderReview: 0,
        kycVerified: 0,
        kycRejected: 0,
    };

    for (const group of providerCounts) {
        const count = group.count || 0;
        providerStats.total += count;
        const approval = group._id?.approvalStatus as keyof typeof providerStats;
        if (approval && approval in providerStats) {
            providerStats[approval] += count;
        }

        const kyc = group._id?.kycStatus;
        if (kyc === "pending") providerStats.kycPending += count;
        if (kyc === "under_review") providerStats.kycUnderReview += count;
        if (kyc === "verified") providerStats.kycVerified += count;
        if (kyc === "rejected") providerStats.kycRejected += count;
    }

    const overallPending = customerStats.pending + providerStats.pending;
    const overallUnderReview =
        customerStats.under_review + providerStats.under_review;

    res.status(200).json({
        success: true,
        data: {
            customer: customerStats,
            provider: providerStats,
            overall: {
                totalRegistrations: customerStats.total + providerStats.total,
                pendingApprovals: overallPending,
                underReview: overallUnderReview,
                totalApproved:
                    customerStats.approved + providerStats.approved,
                totalRejected:
                    customerStats.rejected + providerStats.rejected,
            },
        },
    });
}

/**
 * GET /api/v1/admin/registrations
 * Lists customer and provider applications with filtering, search, and pagination.
 */
export async function listRegistrations(
    req: Request,
    res: Response
): Promise<void> {
    const query = (req.query || {}) as unknown as ListRegistrationsQuery;
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const skip = (page - 1) * limit;

    const filter: Record<string, unknown> = {
        role: { $in: ["customer", "provider"] },
    };

    if (query.role && query.role !== "all") {
        filter.role = query.role;
    }

    if (query.status && query.status !== "all") {
        filter.approvalStatus = query.status;
    }

    if (query.kycStatus && query.kycStatus !== "all") {
        filter["providerProfile.kycStatus"] = query.kycStatus;
    }

    if (query.search && query.search.trim()) {
        const term = query.search.trim();
        filter.$or = [
            { fullName: { $regex: term, $options: "i" } },
            { "providerProfile.organizationName": { $regex: term, $options: "i" } },
            { "providerProfile.authorizedContactPerson": { $regex: term, $options: "i" } },
            { email: { $regex: term, $options: "i" } },
            { mobile: { $regex: term, $options: "i" } },
            { "location.city": { $regex: term, $options: "i" } },
            { "providerProfile.mainCategory": { $regex: term, $options: "i" } },
        ];
    }

    const [totalCount, users] = await Promise.all([
        UserModel.countDocuments(filter),
        UserModel.find(filter)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .select("-passwordHash")
            .populate("approvedBy", "fullName email")
            .populate("rejectedBy", "fullName email")
            .lean(),
    ]);

    const formatted = users.map((u: any) => ({
        id: u._id.toString(),
        userId: u._id.toString(),
        fullName: u.role === "provider" ? resolveProviderDisplayName(u) : u.fullName,
        organizationName: u.providerProfile?.organizationName || undefined,
        authorizedContactPerson: u.providerProfile?.authorizedContactPerson || undefined,
        email: u.email,
        mobile: u.mobile,
        role: u.role,
        status: u.status,
        approvalStatus: u.approvalStatus || (u.status === "active" ? "approved" : "pending"),
        rejectionReason: u.rejectionReason,
        emailVerified: Boolean(u.emailVerified),
        emailVerifiedAt: u.emailVerifiedAt,
        phoneVerified: Boolean(u.phoneVerified),
        location: u.location,
        locationDisplay: [u.location?.city, u.location?.district, u.location?.state]
            .filter(Boolean)
            .join(", ") || "Dinhata, WB",
        createdAt: u.createdAt,
        registeredAt: u.createdAt,
        approvedAt: u.approvedAt,
        activationSource:
            u.activationSource ||
            (u.approvedBy ? "admin" : u.status === "active" ? "automatic" : undefined),
        activatedAt: u.activatedAt || u.approvedAt,
        approvedBy: u.approvedBy ? { id: u.approvedBy._id, name: u.approvedBy.fullName, email: u.approvedBy.email } : null,
        rejectedAt: u.rejectedAt,
        rejectedBy: u.rejectedBy ? { id: u.rejectedBy._id, name: u.rejectedBy.fullName, email: u.rejectedBy.email } : null,
        profilePhoto: u.profilePhoto,
        providerProfile: u.providerProfile ? {
            organizationName: u.providerProfile.organizationName,
            authorizedContactPerson: u.providerProfile.authorizedContactPerson,
            serviceCategoryIds: u.providerProfile.serviceCategoryIds || [],
            mainCategory: u.providerProfile.mainCategory,
            additionalCategories: u.providerProfile.additionalCategories || [],
            skills: u.providerProfile.skills || [],
            skillCapabilities: u.providerProfile.skillCapabilities || [],
            capabilitiesUpdatedAt: u.providerProfile.capabilitiesUpdatedAt || null,
            yearsExperience: u.providerProfile.yearsExperience,
            serviceArea: u.providerProfile.serviceArea,
            travelRadiusKm: u.providerProfile.travelRadiusKm,
            workingAddress: u.providerProfile.workingAddress,
            expectedCharges: u.providerProfile.expectedCharges,
            availability: u.providerProfile.availability,
            isAvailable: Boolean(u.providerProfile.isAvailable),
            identityDocumentType: u.providerProfile.identityDocumentType,
            identityDocument: u.providerProfile.identityDocument
                ? {
                      ...u.providerProfile.identityDocument,
                      secureUrl: resolveAssetUrl(u.providerProfile.identityDocument),
                  }
                : undefined,
            professionalCertificate: u.providerProfile.professionalCertificate
                ? {
                      ...u.providerProfile.professionalCertificate,
                      secureUrl: resolveAssetUrl(
                          u.providerProfile.professionalCertificate
                      ),
                  }
                : undefined,
            kycStatus: u.providerProfile.kycStatus || "not_submitted",
            kycRemarks: u.providerProfile.kycRemarks,
            kycSubmittedAt: u.providerProfile.kycSubmittedAt,
            kycReviewedAt: u.providerProfile.kycReviewedAt,
            panLast4: u.providerProfile.panLast4,
            bankAccountName: u.providerProfile.bankAccountName,
            bankAccountLast4: u.providerProfile.bankAccountLast4,
            bankIfsc: u.providerProfile.bankIfsc,
        } : undefined,
        customerProfile: u.customerProfile,
    }));

    res.status(200).json({
        success: true,
        data: {
            items: formatted,
            pagination: {
                page,
                limit,
                totalCount,
                totalPages: Math.ceil(totalCount / limit) || 1,
            },
        },
    });
}

/**
 * GET /api/v1/admin/registrations/:id
 * Fetches comprehensive detail dossier for a single registration application.
 */
export async function getRegistrationById(
    req: Request,
    res: Response
): Promise<void> {
    const id = (req.params as any)?.id;
    if (!id) {
        throw new ApiError(400, "MISSING_ID", "Registration ID is required.");
    }

    const user = await UserModel.findById(id)
        .select("-passwordHash")
        .populate("approvedBy", "fullName email")
        .populate("rejectedBy", "fullName email")
        .populate("reviewedBy", "fullName email")
        .lean();

    if (!user || user.role === "admin") {
        throw new ApiError(404, "REGISTRATION_NOT_FOUND", "Registration application not found.");
    }

    if (user.role === "provider") {
        (user as any).fullName = resolveProviderDisplayName(user as any);
    }

    if (user.providerProfile?.identityDocument) {
        user.providerProfile.identityDocument.secureUrl = resolveAssetUrl(
            user.providerProfile.identityDocument
        );
    }
    if (user.providerProfile?.professionalCertificate) {
        user.providerProfile.professionalCertificate.secureUrl = resolveAssetUrl(
            user.providerProfile.professionalCertificate
        );
    }

    const [auditLogs, emailHistory] = await Promise.all([
        AuditLogModel.find({ targetUserId: user._id })
            .sort({ createdAt: -1 })
            .limit(20)
            .lean(),
        EmailNotificationModel.find({ recipientId: user._id })
            .sort({ createdAt: -1 })
            .limit(10)
            .lean(),
    ]);

    res.status(200).json({
        success: true,
        data: {
            user,
            auditLogs,
            emailHistory,
        },
    });
}

/**
 * PATCH /api/v1/admin/registrations/:id/review
 * Moves registration application into 'under_review' status.
 */
export async function reviewRegistration(
    req: Request,
    res: Response
): Promise<void> {
    const admin = getAdminUser(req);
    const id = (req.params as any)?.id;
    const { remarks } = req.body || {};

    const user = await UserModel.findOneAndUpdate(
        {
            _id: id,
            role: { $in: ["customer", "provider"] },
            approvalStatus: { $in: ["pending", "under_review"] },
        },
        {
            $set: {
                approvalStatus: "under_review",
                underReviewAt: new Date(),
                reviewedBy: admin.id,
                approvalRemarks: remarks || "Under administrative examination.",
            },
        },
        { returnDocument: "after" }
    );

    if (!user) {
        throw new ApiError(
            404,
            "REGISTRATION_NOT_FOUND_OR_INVALID_STATUS",
            "Application not found or cannot be marked under review in its current state."
        );
    }

    await AuditLogModel.create({
        adminId: admin.id,
        adminEmail: admin.email,
        action: "REVIEW_REGISTRATION",
        targetUserId: user._id,
        targetRole: user.role,
        details: { remarks },
        ip: req.ip || "unknown",
        userAgent: String(req.get?.("user-agent") || ""),
    });

    res.status(200).json({
        success: true,
        message: `Application for ${user.fullName} is now marked under review.`,
        data: {
            id: user.id,
            approvalStatus: user.approvalStatus,
        },
    });
}

/**
 * PATCH /api/v1/admin/registrations/:id/approve
 * Approves a customer or provider registration, sends email, and records audit log.
 */
export async function approveRegistration(
    req: Request,
    res: Response
): Promise<void> {
    const admin = getAdminUser(req);
    const id = (req.params as any)?.id;
    const { remarks } = req.body || {};

    const existingUser = await UserModel.findById(id);
    if (!existingUser || existingUser.role === "admin") {
        throw new ApiError(404, "REGISTRATION_NOT_FOUND", "Registration application not found.");
    }

    if (existingUser.approvalStatus === "approved") {
        const sent = await sendAccountActivation(existingUser);
        res.status(200).json({
            success: true,
            message: `Registration for ${existingUser.fullName} is already approved.`,
            data: { id: existingUser.id, approvalStatus: "approved", emailSent: sent },
        });
        return;
    }

    const isProvider = existingUser.role === "provider";
    const kycVerified = isProvider && existingUser.providerProfile?.kycStatus === "verified";

    // Providers become active for dispatch ONLY when KYC is verified
    const updatePayload: Record<string, unknown> = {
        approvalStatus: "approved",
        status: "active",
        accountStatus: "active",
        approvedBy: admin.id,
        approvedAt: new Date(),
        activationEmailPending: true,
        approvalRemarks: remarks || "Approved by administrative desk.",
        $unset: {
            rejectedBy: 1,
            rejectedAt: 1,
            rejectionReason: 1,
        },
    };

    if (isProvider) {
        updatePayload["providerProfile.isAvailable"] = kycVerified;
        if (
            kycVerified &&
            Array.isArray(existingUser.providerProfile?.skillCapabilities) &&
            existingUser.providerProfile.skillCapabilities.length > 0
        ) {
            updatePayload["providerProfile.skillCapabilities"] =
                existingUser.providerProfile.skillCapabilities.map((cap: any) => ({
                    ...cap,
                    verificationStatus:
                        cap?.verificationStatus === "REJECTED"
                            ? "REJECTED"
                            : "VERIFIED",
                    updatedAt: new Date(),
                }));
        }
    }

    const updatedUser = await UserModel.findOneAndUpdate(
        {
            _id: id,
            approvalStatus: existingUser.approvalStatus ?? null,
            ...(isProvider ? { "providerProfile.kycStatus": existingUser.providerProfile?.kycStatus ?? null } : {}),
        },
        updatePayload,
        { returnDocument: "after" }
    );
    if (!updatedUser) {
        throw new ApiError(409, "REGISTRATION_CHANGED", "The application changed. Refresh and try again.");
    }

    // Audit logging
    await AuditLogModel.create({
        adminId: admin.id,
        adminEmail: admin.email,
        action: "APPROVE_REGISTRATION",
        targetUserId: updatedUser._id,
        targetRole: updatedUser.role,
        details: { remarks, kycVerified },
        ip: req.ip || "unknown",
        userAgent: String(req.get?.("user-agent") || ""),
    });

    // Transactional outbox email dispatch
    const emailSent = isEligiblePublicAccount(updatedUser)
        ? await sendAccountActivation(updatedUser)
        : (await queueAndDispatchRegistrationEmail({
        recipient: updatedUser.email,
        recipientId: updatedUser._id,
        recipientName: updatedUser.fullName,
        decision: "approved",
        role: updatedUser.role as "customer" | "provider",
        kycVerified,
    })).sent;

    res.status(200).json({
        success: true,
        message: `Registration for ${updatedUser.fullName} has been approved successfully.`,
        data: {
            id: updatedUser.id,
            approvalStatus: updatedUser.approvalStatus,
            emailQueued: true,
            emailSent,
        },
    });
}

/**
 * POST /api/v1/admin/registrations/:id/reissue-credentials
 * Rotates and reissues temporary login credentials when prior delivery failed
 * and the user has not yet changed their temporary password.
 */
export async function reissueCredentials(
    req: Request,
    res: Response
): Promise<void> {
    const admin = getAdminUser(req);
    const id = (req.params as any)?.id;

    const existingUser = await UserModel.findById(id).select("+activationEmailPending");
    if (!existingUser || existingUser.role === "admin") {
        throw new ApiError(404, "REGISTRATION_NOT_FOUND", "Registration application not found.");
    }
    if (!isEligiblePublicAccount(existingUser)) {
        throw new ApiError(
            409,
            "ACCOUNT_NOT_ELIGIBLE",
            "Account must be approved and meet all verification requirements before issuing credentials."
        );
    }

    // Mark activationEmailPending so sendAccountActivation can rotate if mustChangePassword is true
    if (existingUser.mustChangePassword) {
        existingUser.activationEmailPending = true;
    }

    const emailSent = await sendAccountActivation(existingUser, {
        rotateIfPending: true,
    });

    await AuditLogModel.create({
        adminId: admin.id,
        adminEmail: admin.email,
        action: "REISSUE_CREDENTIALS",
        targetUserId: existingUser._id,
        targetRole: existingUser.role,
        details: { emailSent },
        ip: req.ip || "unknown",
        userAgent: String(req.get?.("user-agent") || ""),
    });

    res.status(200).json({
        success: true,
        message: emailSent
            ? `New temporary credentials have been dispatched to ${existingUser.email}.`
            : "Credential email delivery failed. Please check SMTP configuration and retry.",
        data: {
            id: existingUser.id,
            emailSent,
        },
    });
}

/**
 * PATCH /api/v1/admin/registrations/:id/reject
 * Rejects a customer or provider registration with mandatory reason, revokes sessions, and sends email.
 */
export async function rejectRegistration(
    req: Request,
    res: Response
): Promise<void> {
    const admin = getAdminUser(req);
    const id = (req.params as any)?.id;
    const { reason } = req.body as RejectRegistrationInput;

    if (!reason || reason.trim().length < 5) {
        throw new ApiError(
            400,
            "INVALID_REJECTION_REASON",
            "A valid rejection reason (minimum 5 characters) is required."
        );
    }

    const existingUser = await UserModel.findById(id);
    if (!existingUser || existingUser.role === "admin") {
        throw new ApiError(404, "REGISTRATION_NOT_FOUND", "Registration application not found.");
    }

    const updatedUser = (await UserModel.findByIdAndUpdate(
        id,
        {
            $set: {
                approvalStatus: "rejected",
                status: "rejected",
                accountStatus: "rejected",
                rejectedBy: admin.id,
                rejectedAt: new Date(),
                rejectionReason: reason.trim(),
                "providerProfile.isAvailable": false,
            },
            $unset: {
                approvedBy: 1,
                approvedAt: 1,
                activationEmailPending: 1,
                ...clearPasswordLink,
            },
        },
        { returnDocument: "after" }
    )) as UserDocument;

    // Immediately revoke any existing authenticated sessions for this user
    await AuthSessionModel.updateMany(
        { userId: updatedUser._id, revokedAt: null },
        { $set: { revokedAt: new Date() } }
    );

    // Audit logging
    await AuditLogModel.create({
        adminId: admin.id,
        adminEmail: admin.email,
        action: "REJECT_REGISTRATION",
        targetUserId: updatedUser._id,
        targetRole: updatedUser.role,
        details: { reason: reason.trim() },
        ip: req.ip || "unknown",
        userAgent: String(req.get?.("user-agent") || ""),
    });

    // Transactional outbox email dispatch
    const emailResult = await queueAndDispatchRegistrationEmail({
        recipient: updatedUser.email,
        recipientId: updatedUser._id,
        recipientName: updatedUser.fullName,
        decision: "rejected",
        role: updatedUser.role as "customer" | "provider",
        reason: reason.trim(),
    });

    res.status(200).json({
        success: true,
        message: `Registration for ${updatedUser.fullName} has been rejected.`,
        data: {
            id: updatedUser.id,
            approvalStatus: updatedUser.approvalStatus,
            rejectionReason: updatedUser.rejectionReason,
            emailQueued: true,
            emailSent: emailResult.sent,
        },
    });
}

/**
 * PATCH /api/v1/admin/kyc/:providerId/decision
 * Admin review endpoint specifically for Provider KYC verification ledger.
 */
export async function decideProviderKyc(
    req: Request,
    res: Response
): Promise<void> {
    const admin = getAdminUser(req);
    const providerId = (req.params as any)?.providerId;
    const { status, remarks, reason } = req.body as KycDecisionInput;

    const provider = await UserModel.findOne({
        _id: providerId,
        role: "provider",
    });

    if (!provider) {
        throw new ApiError(404, "PROVIDER_NOT_FOUND", "Provider account not found.");
    }

    const isVerified = status === "verified";
    const updateFields: Record<string, unknown> = {
        "providerProfile.kycStatus": status,
        "providerProfile.kycReviewedAt": new Date(),
        "providerProfile.kycRemarks": remarks || reason || (isVerified ? "Verified by Admin" : "Rejected by Admin"),
    };

    if (isVerified) {
        updateFields.activationEmailPending = true;
        updateFields["providerProfile.kycApprovedBy"] = admin.id;
        updateFields["providerProfile.kycApprovedAt"] = new Date();
        // Live dispatch activates only if account approval is also approved!
        if (provider.approvalStatus === "approved") {
            updateFields["providerProfile.isAvailable"] = true;
        }
    } else {
        updateFields["providerProfile.kycRejectedBy"] = admin.id;
        updateFields["providerProfile.kycRejectedAt"] = new Date();
        updateFields["providerProfile.kycRejectionReason"] = reason || remarks || "KYC documents incomplete or unverified.";
        updateFields["providerProfile.isAvailable"] = false;
    }

    const updatedProvider = await UserModel.findByIdAndUpdate(
        providerId,
        { $set: updateFields, ...(isVerified ? {} : { $unset: clearPasswordLink }) },
        { returnDocument: "after" }
    );

    if (isVerified && updatedProvider?.approvalStatus === "approved") {
        await sendAccountActivation(updatedProvider);
    }

    // Audit logging
    await AuditLogModel.create({
        adminId: admin.id,
        adminEmail: admin.email,
        action: isVerified ? "VERIFY_KYC" : "REJECT_KYC",
        targetUserId: provider._id,
        targetRole: "provider",
        details: { status, remarks, reason },
        ip: req.ip || "unknown",
        userAgent: String(req.get?.("user-agent") || ""),
    });

    // Notify provider via KYC email
    await sendKycStatusEmail(provider.email, {
        providerName: provider.fullName,
        status: isVerified ? "approved" : "rejected",
        remarks: remarks || reason,
    });

    res.status(200).json({
        success: true,
        message: `KYC for ${provider.fullName} has been updated to ${status}.`,
        data: {
            id: provider.id,
            kycStatus: updatedProvider?.providerProfile?.kycStatus,
            isAvailable: updatedProvider?.providerProfile?.isAvailable,
        },
    });
}

/**
 * PATCH /api/v1/admin/registrations/:id/status
 * Suspends or reactivates a customer/provider account with audit logging.
 */
export async function updateAccountStatus(
    req: Request,
    res: Response
): Promise<void> {
    const admin = getAdminUser(req);
    const id = (req.params as any)?.id;
    const { action, reason } = (req.body || {}) as {
        action?: "suspend" | "reactivate";
        reason?: string;
    };

    if (!id || (action !== "suspend" && action !== "reactivate")) {
        throw new ApiError(
            400,
            "VALIDATION_ERROR",
            "Valid action ('suspend' or 'reactivate') is required."
        );
    }
    if (!reason || reason.trim().length < 5) {
        throw new ApiError(
            400,
            "VALIDATION_ERROR",
            "A reason of at least 5 characters is required."
        );
    }

    const target = await UserModel.findOne({
        _id: id,
        role: { $in: ["customer", "provider"] },
    });
    if (!target) {
        throw new ApiError(404, "ACCOUNT_NOT_FOUND", "Account not found.");
    }

    const now = new Date();
    const isSuspend = action === "suspend";
    const updated = await UserModel.findByIdAndUpdate(
        target._id,
        {
            $set: isSuspend
                ? {
                      status: "suspended",
                      accountStatus: "suspended",
                      rejectionReason: reason.trim(),
                  }
                : {
                      status: "active",
                      accountStatus: "active",
                      activatedAt: target.activatedAt || now,
                  },
        },
        { returnDocument: "after" }
    );

    if (isSuspend) {
        await AuthSessionModel.updateMany(
            { userId: target._id, revokedAt: null },
            {
                $set: {
                    revokedAt: now,
                    revokeReason: "ADMIN_SUSPENDED",
                },
            }
        );
    }

    await AuditLogModel.create({
        adminId: admin.id,
        adminEmail: admin.email,
        action: isSuspend ? "SUSPEND_USER" : "UNSUSPEND_USER",
        targetUserId: target._id,
        targetRole: target.role,
        details: { reason: reason.trim(), previousStatus: target.status },
        ip: req.ip || "unknown",
        userAgent: String(req.get?.("user-agent") || ""),
    });

    res.status(200).json({
        success: true,
        message: `${target.fullName} has been ${isSuspend ? "suspended" : "reactivated"}.`,
        data: {
            id: target.id,
            status: updated?.status,
            accountStatus: updated?.accountStatus,
        },
    });
}

/**
 * GET /api/v1/admin/registrations/customers/migration-report
 * Dry-run inspection of existing customer account statuses without modifying records.
 */
export async function getCustomerMigrationReport(
    _req: Request,
    res: Response
): Promise<void> {
    const [
        totalCustomers,
        alreadyActive,
        eligibleForMigration,
        preservedSuspendedOrRejected,
        unverifiedPending,
    ] = await Promise.all([
        UserModel.countDocuments({ role: "customer" }),
        UserModel.countDocuments({
            role: "customer",
            status: "active",
            approvalStatus: "approved",
        }),
        UserModel.countDocuments({
            role: "customer",
            emailVerified: true,
            approvalStatus: { $in: ["pending", "under_review"] },
            status: { $nin: ["suspended", "rejected"] },
        }),
        UserModel.countDocuments({
            role: "customer",
            $or: [
                { status: { $in: ["suspended", "rejected"] } },
                { approvalStatus: "rejected" },
            ],
        }),
        UserModel.countDocuments({
            role: "customer",
            emailVerified: false,
            status: { $nin: ["suspended", "rejected"] },
        }),
    ]);

    res.status(200).json({
        success: true,
        data: {
            dryRun: true,
            totalCustomers,
            alreadyActive,
            eligibleForMigration,
            preservedSuspendedOrRejected,
            unverifiedPending,
            generatedAt: new Date().toISOString(),
        },
    });
}

/**
 * POST /api/v1/admin/registrations/customers/migrate
 * Explicitly approved bulk migration of legacy verified pending customers.
 * Preserves suspended/rejected/unverified accounts and never resets passwords.
 */
export async function executeCustomerMigration(
    req: Request,
    res: Response
): Promise<void> {
    const admin = getAdminUser(req);
    const { confirmBulkMigration, reason } = (req.body || {}) as {
        confirmBulkMigration?: boolean;
        reason?: string;
    };

    if (confirmBulkMigration !== true) {
        throw new ApiError(
            400,
            "MIGRATION_CONFIRMATION_REQUIRED",
            "Explicit confirmBulkMigration=true approval is required."
        );
    }
    if (!reason || reason.trim().length < 5) {
        throw new ApiError(
            400,
            "VALIDATION_ERROR",
            "Migration audit reason (minimum 5 characters) is required."
        );
    }

    const now = new Date();
    const result = await UserModel.updateMany(
        {
            role: "customer",
            emailVerified: true,
            approvalStatus: { $in: ["pending", "under_review"] },
            status: { $nin: ["suspended", "rejected"] },
        },
        {
            $set: {
                status: "active",
                accountStatus: "active",
                approvalStatus: "approved",
                activationSource: "migration",
                activatedAt: now,
                approvedAt: now,
            },
        }
    );

    await AuditLogModel.create({
        adminId: admin.id,
        adminEmail: admin.email,
        action: "MIGRATE_PENDING_CUSTOMERS",
        targetRole: "customer",
        details: {
            reason: reason.trim(),
            matchedCount: result.matchedCount,
            modifiedCount: result.modifiedCount,
        },
        ip: req.ip || "unknown",
        userAgent: String(req.get?.("user-agent") || ""),
    });

    res.status(200).json({
        success: true,
        message: `Migrated ${result.modifiedCount} verified pending customer account(s).`,
        data: {
            matchedCount: result.matchedCount,
            modifiedCount: result.modifiedCount,
        },
    });
}
