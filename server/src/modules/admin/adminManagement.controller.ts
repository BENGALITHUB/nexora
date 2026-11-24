import type { Request, Response } from "express";
import { z } from "zod";
import { UserModel, toSafeUser } from "../users/user.model.js";
import { ApiError } from "../../utils/apiError.js";
import {
    PlatformPreferencesModel,
    getPlatformPreferences,
} from "./platformPreferences.model.js";
import {
    AdminAuditLogModel,
    recordAuditLog,
} from "./adminAuditLog.model.js";
import { uploadAndPersistMedia } from "../media/media.service.js";
import { CLOUDINARY_FOLDERS } from "../../utils/cloudinary.js";
import { validateMagicBytes, cleanupTempFile } from "../../middleware/upload.js";

const updateProfileSchema = z.object({
    fullName: z.string().trim().min(2, "Full name must be at least 2 characters").max(100).optional(),
    mobile: z
        .string()
        .trim()
        .regex(/^[+]?[0-9]{10,13}$/, "Enter a valid mobile phone number")
        .optional(),
    location: z
        .object({
            address: z.string().trim().max(300).optional(),
            city: z.string().trim().max(80).optional(),
            district: z.string().trim().max(60).optional(),
            state: z.string().trim().max(60).optional(),
            pinCode: z.string().trim().max(10).optional(),
        })
        .optional(),
    profilePhoto: z
        .object({
            publicId: z.string().optional(),
            secureUrl: z.string().url().optional(),
            resourceType: z.string().optional(),
        })
        .optional(),
});

const updatePreferencesSchema = z.object({
    matching: z
        .object({
            primaryRadiusKm: z.number().min(1).max(50),
            secondaryRadiusKm: z.number().min(2).max(100),
            providerTimeoutSeconds: z.number().min(15).max(300),
            maxDispatchCandidates: z.number().min(1).max(20),
            autoRetryDispatch: z.boolean(),
            surgeMultiplier: z.number().min(1.0).max(3.0),
        })
        .optional(),
    commission: z
        .object({
            standardCommissionPercent: z.number().min(0).max(40),
            emergencySurchargePercent: z.number().min(0).max(50),
            minimumPlatformFee: z.number().min(0).max(500),
            settlementCycle: z.enum(["daily", "weekly", "biweekly", "monthly"]),
            instantPayoutFeePercent: z.number().min(0).max(10),
        })
        .optional(),
    cancellation: z
        .object({
            freeCancellationWindowMinutes: z.number().min(0).max(120),
            customerLateCancellationFee: z.number().min(0).max(1000),
            providerNoShowPenaltyFee: z.number().min(0).max(2000),
            autoCancelUnassignedMinutes: z.number().min(5).max(180),
        })
        .optional(),
    locations: z
        .object({
            supportedDistricts: z.array(
                z.object({
                    id: z.string(),
                    name: z.string().min(1),
                    state: z.string().min(1),
                    active: z.boolean(),
                    pincodes: z.array(z.string()),
                    serviceRadiusKm: z.number().min(1).max(100),
                })
            ),
        })
        .optional(),
    notifications: z
        .object({
            otpExpiryMinutes: z.number().min(1).max(30),
            maxOtpAttempts: z.number().min(1).max(10),
            resendCooldownSeconds: z.number().min(15).max(300),
            smsSenderId: z.string().min(2).max(10),
            emailAlertsEnabled: z.boolean(),
            smsAlertsEnabled: z.boolean(),
            operationalAlertsEnabled: z.boolean(),
        })
        .optional(),
});

function getAuthenticatedAdmin(req: Request) {
    const auth = (req as Request & { auth?: { user: any } }).auth;
    if (!auth || !auth.user || auth.user.role !== "admin") {
        throw new ApiError(403, "FORBIDDEN", "Administrative privilege required.");
    }
    return auth.user;
}

export async function getAdminProfile(req: Request, res: Response): Promise<void> {
    const adminUser = getAuthenticatedAdmin(req);
    const user = await UserModel.findById(adminUser.id);
    if (!user) {
        throw new ApiError(404, "USER_NOT_FOUND", "Administrative user record not found.");
    }

    res.status(200).json({
        success: true,
        data: {
            id: user.id,
            fullName: user.fullName,
            email: user.email,
            normalizedEmail: user.normalizedEmail,
            mobile: user.mobile,
            role: user.role,
            status: user.status,
            accountStatus: user.status,
            emailVerified: user.emailVerified,
            phoneVerified: user.phoneVerified,
            profilePhoto: user.profilePhoto,
            location: user.location || {
                address: "District Administrative Complex, Cooch Behar",
                city: "Cooch Behar",
                district: "Cooch Behar",
                state: "West Bengal",
                pinCode: "736101",
            },
            lastLoginAt: user.lastLoginAt,
            createdAt: user.createdAt,
            updatedAt: user.updatedAt,
        },
    });
}

export async function updateAdminProfile(req: Request, res: Response): Promise<void> {
    const adminUser = getAuthenticatedAdmin(req);
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new ApiError(400, "VALIDATION_FAILED", "Invalid profile update parameters.", {
            issues: parsed.error.issues.map((i) => i.message),
        });
    }

    const { fullName, mobile, location, profilePhoto } = parsed.data;

    const user = await UserModel.findById(adminUser.id);
    if (!user) {
        throw new ApiError(404, "USER_NOT_FOUND", "Administrative user record not found.");
    }

    if (mobile && mobile !== user.mobile) {
        const existingWithMobile = await UserModel.findOne({ mobile, _id: { $ne: user._id } });
        if (existingWithMobile) {
            throw new ApiError(409, "DUPLICATE_MOBILE", "This mobile phone number is already registered.");
        }
        user.mobile = mobile;
    }

    if (fullName) user.fullName = fullName;
    if (location) {
        user.location = {
            address: location.address ?? user.location?.address ?? "",
            city: location.city ?? user.location?.city ?? "",
            district: location.district ?? user.location?.district ?? "",
            state: location.state ?? user.location?.state ?? "",
            pinCode: location.pinCode ?? user.location?.pinCode ?? "",
        };
    }
    if (profilePhoto) {
        user.profilePhoto = {
            publicId: profilePhoto.publicId || user.profilePhoto?.publicId || "admin-avatar",
            secureUrl: profilePhoto.secureUrl || user.profilePhoto?.secureUrl,
            resourceType: profilePhoto.resourceType || "image",
        };
    }

    await user.save();

    await recordAuditLog({
        admin: {
            id: user.id,
            fullName: user.fullName,
            email: user.email,
        },
        action: "UPDATE_ADMIN_PROFILE",
        module: "Administrative Governance",
        recordId: user.id,
        reason: "Updated administrative profile details and operational credentials",
        details: { fullName, mobile, locationUpdated: Boolean(location) },
        ip: req.ip || req.socket?.remoteAddress || "127.0.0.1",
    });

    res.status(200).json({
        success: true,
        message: "Admin profile updated successfully.",
        data: {
            id: user.id,
            fullName: user.fullName,
            email: user.email,
            mobile: user.mobile,
            role: user.role,
            status: user.status,
            profilePhoto: user.profilePhoto,
            location: user.location,
            updatedAt: user.updatedAt,
        },
    });
}

export async function uploadAdminAvatar(req: Request, res: Response): Promise<void> {
    const adminUser = getAuthenticatedAdmin(req);
    const file = req.file;

    if (!file) {
        throw new ApiError(400, "MISSING_FILE", "Please provide an image file for the avatar.");
    }

    if (file.buffer && !validateMagicBytes(file.buffer, file.mimetype)) {
        throw new ApiError(400, "CORRUPT_OR_SPOOFED_FILE", "The file format does not match a verified image signature.");
    }

    try {
        const media = await uploadAndPersistMedia({
            file: file.buffer ? file : file.path,
            folder: CLOUDINARY_FOLDERS.AVATARS,
            usage: "user_avatar",
            originalName: file.originalname,
            isPublic: true,
            deliveryType: "upload",
            relatedEntityId: adminUser.id,
            relatedEntityType: "User",
            uploadedBy: adminUser.id,
        });

        const updatedUser = await UserModel.findByIdAndUpdate(
            adminUser.id,
            {
                profilePhoto: {
                    publicId: media.publicId,
                    secureUrl: media.secureUrl,
                    resourceType: media.resourceType,
                },
            },
            { new: true }
        );

        await recordAuditLog({
            admin: {
                id: adminUser.id,
                fullName: adminUser.fullName,
                email: adminUser.email,
            },
            action: "UPDATE_ADMIN_AVATAR",
            module: "Administrative Governance",
            recordId: adminUser.id,
            reason: "Uploaded and updated administrative portrait photo",
            details: { secureUrl: media.secureUrl },
            ip: req.ip || req.socket?.remoteAddress || "127.0.0.1",
        });

        res.status(200).json({
            success: true,
            message: "Profile portrait updated successfully.",
            data: {
                avatarUrl: media.secureUrl,
                publicId: media.publicId,
                profilePhoto: updatedUser?.profilePhoto,
            },
        });
    } finally {
        if (file.path) {
            await cleanupTempFile(file.path);
        }
    }
}

export async function getAdminPlatformPreferences(_req: Request, res: Response): Promise<void> {
    const prefs = await getPlatformPreferences();
    res.status(200).json({
        success: true,
        data: prefs,
    });
}

export async function updateAdminPlatformPreferences(req: Request, res: Response): Promise<void> {
    const adminUser = getAuthenticatedAdmin(req);
    const parsed = updatePreferencesSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new ApiError(400, "VALIDATION_FAILED", "Invalid platform preference parameters.", {
            issues: parsed.error.issues.map((i) => i.message),
        });
    }

    const currentPrefs = await getPlatformPreferences();
    const updateData = parsed.data;

    if (updateData.matching) {
        currentPrefs.matching = { ...currentPrefs.matching, ...updateData.matching };
    }
    if (updateData.commission) {
        currentPrefs.commission = { ...currentPrefs.commission, ...updateData.commission };
    }
    if (updateData.cancellation) {
        currentPrefs.cancellation = { ...currentPrefs.cancellation, ...updateData.cancellation };
    }
    if (updateData.locations?.supportedDistricts) {
        currentPrefs.locations.supportedDistricts = updateData.locations.supportedDistricts;
    }
    if (updateData.notifications) {
        currentPrefs.notifications = { ...currentPrefs.notifications, ...updateData.notifications };
    }

    currentPrefs.updatedBy = adminUser.id;
    await currentPrefs.save();

    await recordAuditLog({
        admin: {
            id: adminUser.id,
            fullName: adminUser.fullName,
            email: adminUser.email,
        },
        action: "UPDATE_PLATFORM_PREFERENCES",
        module: "Platform Preferences",
        recordId: String(currentPrefs._id),
        reason: "Updated marketplace operational preferences, commission tiers and policy thresholds",
        details: {
            commissionRate: currentPrefs.commission.standardCommissionPercent,
            matchingRadius: currentPrefs.matching.primaryRadiusKm,
            activeDistricts: currentPrefs.locations.supportedDistricts.filter((d) => d.active).length,
        },
        ip: req.ip || req.socket?.remoteAddress || "127.0.0.1",
    });

    res.status(200).json({
        success: true,
        message: "Platform preferences updated and active in marketplace operational engine.",
        data: currentPrefs,
    });
}

export async function getAdminAuditLogs(req: Request, res: Response): Promise<void> {
    getAuthenticatedAdmin(req);
    const limit = Math.min(Number(req.query?.limit) || 50, 200);

    const logs = await AdminAuditLogModel.find()
        .sort({ timestamp: -1 })
        .limit(limit)
        .lean();

    res.status(200).json({
        success: true,
        data: logs.map((log) => ({
            id: log.logId,
            timestamp: new Intl.DateTimeFormat("en-IN", {
                day: "2-digit",
                month: "short",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
                hour12: false,
            }).format(new Date(log.timestamp)),
            admin: `${log.adminName} (${log.adminEmail})`,
            action: log.action,
            module: log.module,
            recordId: log.recordId || "SYSTEM",
            reason: log.reason,
            details: log.details,
            ip: log.ip,
        })),
    });
}
