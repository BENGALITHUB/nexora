import type { Request, Response } from "express";
import { z } from "zod";
import { UserModel, toSafeUser } from "../users/user.model.js";
import { ApiError } from "../../utils/apiError.js";
import {
    DEFAULT_LEGAL_POLICIES,
    PlatformPreferencesModel,
    getPlatformPreferences,
} from "./platformPreferences.model.js";
import {
    AdminAuditLogModel,
    recordAuditLog,
} from "./adminAuditLog.model.js";
import { categoryService } from "../categories/category.service.js";
import {
    BookingModel,
    ProviderNotificationModel,
    ServiceOfferModel,
    SupportTicketModel,
} from "../providers/provider.model.js";
import { adminServiceRequestService } from "./adminServiceRequest.service.js";
import { uploadAndPersistMedia } from "../media/media.service.js";
import { CLOUDINARY_FOLDERS } from "../../utils/cloudinary.js";
import { validateMagicBytes, cleanupTempFile } from "../../middleware/upload.js";
import { supportTicketService } from "../support/supportTicket.service.js";
import { listAdminChatProofs } from "../chat/chatProof.service.js";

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

const policyPointsSchema = z
    .array(z.string().trim().min(1, "Policy point cannot be empty").max(1000))
    .max(100);

const roleLegalPoliciesUpdateSchema = z.object({
    termsAndConditions: policyPointsSchema.optional(),
    privacyPolicy: policyPointsSchema.optional(),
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
    passwordPolicy: z
        .object({
            customerMinLength: z.number().min(6).max(32),
            providerMinLength: z.number().min(6).max(32),
            maxLength: z.number().min(16).max(128),
            tempPasswordLength: z.number().min(8).max(32),
            requireUppercase: z.boolean(),
            requireNumber: z.boolean(),
            requireSpecialChar: z.boolean(),
            forceChangeOnFirstLogin: z.boolean(),
        })
        .optional(),
    ongoingEnquiries: z
        .object({
            enabled: z.boolean(),
            defaultExpiryDays: z.number().int().min(1).max(90),
            maxExtensions: z.number().int().min(0).max(10),
        })
        .optional(),
    legalPolicies: z
        .object({
            customer: roleLegalPoliciesUpdateSchema.optional(),
            provider: roleLegalPoliciesUpdateSchema.optional(),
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
            { returnDocument: "after" }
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
    if (updateData.passwordPolicy) {
        currentPrefs.passwordPolicy = {
            ...currentPrefs.passwordPolicy,
            ...updateData.passwordPolicy,
        };
    }
    if (updateData.ongoingEnquiries) {
        currentPrefs.ongoingEnquiries = {
            enabled:
                updateData.ongoingEnquiries.enabled ??
                currentPrefs.ongoingEnquiries?.enabled ??
                true,
            defaultExpiryDays:
                updateData.ongoingEnquiries.defaultExpiryDays ??
                currentPrefs.ongoingEnquiries?.defaultExpiryDays ??
                7,
            maxExtensions:
                updateData.ongoingEnquiries.maxExtensions ??
                currentPrefs.ongoingEnquiries?.maxExtensions ??
                3,
        };
    }
    if (updateData.legalPolicies) {
        const existingCustomer = currentPrefs.legalPolicies?.customer ?? {
            termsAndConditions: [...DEFAULT_LEGAL_POLICIES.customer.termsAndConditions],
            privacyPolicy: [...DEFAULT_LEGAL_POLICIES.customer.privacyPolicy],
        };
        const existingProvider = currentPrefs.legalPolicies?.provider ?? {
            termsAndConditions: [...DEFAULT_LEGAL_POLICIES.provider.termsAndConditions],
            privacyPolicy: [...DEFAULT_LEGAL_POLICIES.provider.privacyPolicy],
        };
        const nextCustomerUpdate = updateData.legalPolicies.customer;
        const nextProviderUpdate = updateData.legalPolicies.provider;

        currentPrefs.legalPolicies = {
            customer: {
                termsAndConditions:
                    nextCustomerUpdate?.termsAndConditions ??
                    existingCustomer.termsAndConditions,
                privacyPolicy:
                    nextCustomerUpdate?.privacyPolicy ??
                    existingCustomer.privacyPolicy,
                updatedAt: nextCustomerUpdate ? new Date() : existingCustomer.updatedAt,
            },
            provider: {
                termsAndConditions:
                    nextProviderUpdate?.termsAndConditions ??
                    existingProvider.termsAndConditions,
                privacyPolicy:
                    nextProviderUpdate?.privacyPolicy ??
                    existingProvider.privacyPolicy,
                updatedAt: nextProviderUpdate ? new Date() : existingProvider.updatedAt,
            },
        };
        currentPrefs.markModified("legalPolicies");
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

/* -------------------------------------------------------------------------- */
/*                     SERVICE CATALOGUE & TRADES ENDPOINTS                   */
/* -------------------------------------------------------------------------- */

const createCategorySchema = z.object({
    name: z.string().trim().min(2, "Category name must be at least 2 characters").max(80),
    startingPrice: z.coerce.number().min(0, "Base tariff must be non-negative").max(100000),
    description: z.string().trim().min(5, "Description must be at least 5 characters").max(500),
    icon: z.string().trim().min(1).max(40).optional(),
    subcategories: z.array(z.string().trim().min(1)).optional(),
});

const updateCategorySchema = z.object({
    active: z.boolean().optional(),
    name: z.string().trim().min(2).max(80).optional(),
    startingPrice: z.coerce.number().min(0).max(100000).optional(),
    description: z.string().trim().min(5).max(500).optional(),
    icon: z.string().trim().min(1).max(40).optional(),
    displayOrder: z.coerce.number().int().min(1).optional(),
});

const subcategoryCreateSchema = z.object({
    name: z.string().trim().min(2, "Subcategory name must be at least 2 characters").max(100),
    description: z.string().trim().max(400).optional(),
    active: z.boolean().optional(),
});

const subcategoryUpdateSchema = z.object({
    name: z.string().trim().min(2).max(100).optional(),
    description: z.string().trim().max(400).optional(),
    active: z.boolean().optional(),
});

const serviceCreateSchema = z.object({
    name: z.string().trim().min(2, "Service name must be at least 2 characters").max(120),
    description: z.string().trim().min(5, "Service description must be at least 5 characters").max(500),
    basePrice: z.coerce.number().min(0).max(500000),
    estimatedDuration: z.string().trim().min(2).max(60).default("45-60 mins"),
    keywords: z.array(z.string().trim().min(1)).optional(),
    active: z.boolean().optional(),
});

const serviceUpdateSchema = z.object({
    name: z.string().trim().min(2).max(120).optional(),
    description: z.string().trim().min(5).max(500).optional(),
    basePrice: z.coerce.number().min(0).max(500000).optional(),
    estimatedDuration: z.string().trim().min(2).max(60).optional(),
    keywords: z.array(z.string().trim().min(1)).optional(),
    active: z.boolean().optional(),
});

const categoryQuestionsSchema = z.object({
    questions: z
        .array(
            z.object({
                id: z.string().trim().optional(),
                prompt: z.string().trim().min(3, "Question prompt must be at least 3 characters").max(200),
                type: z.enum(["select", "text", "boolean"]),
                options: z.array(z.string().trim().min(1)).optional(),
                required: z.boolean().optional(),
                placeholder: z.string().trim().max(150).optional(),
            })
        )
        .max(20),
});

export async function getAdminServiceCategories(
    req: Request,
    res: Response
): Promise<void> {
    getAuthenticatedAdmin(req);

    const search = typeof req.query?.search === "string" ? req.query.search : undefined;
    const statusRaw = typeof req.query?.status === "string" ? req.query.status : "all";
    const status =
        statusRaw === "active" || statusRaw === "inactive" ? statusRaw : "all";

    const [categories, providerAgg, bookingAgg] = await Promise.all([
        categoryService.adminListCategories({ search, status }),
        UserModel.aggregate([
            {
                $match: {
                    role: "provider",
                    status: "active",
                    approvalStatus: "approved",
                },
            },
            {
                $group: {
                    _id: "$providerProfile.mainCategory",
                    count: { $sum: 1 },
                },
            },
        ]),
        BookingModel.aggregate([
            {
                $match: {
                    status: { $ne: "CANCELLED" },
                    amount: { $gt: 0 },
                },
            },
            {
                $group: {
                    _id: null,
                    avgAmount: { $avg: "$amount" },
                    count: { $sum: 1 },
                },
            },
        ]),
    ]);

    const providerCountByName = new Map<string, number>();
    for (const row of providerAgg) {
        if (row._id) {
            providerCountByName.set(String(row._id).toLowerCase(), row.count);
        }
    }

    const items = categories.map((cat) => {
        const lowerName = cat.name.toLowerCase();
        const lowerSlug = cat.slug.toLowerCase();
        const providersCount =
            providerCountByName.get(lowerName) ??
            providerCountByName.get(lowerSlug) ??
            0;

        return {
            ...cat,
            providersCount,
            order: cat.displayOrder,
        };
    });

    const activeItems = items.filter((c) => c.active);
    const totalMicroServices = activeItems.reduce(
        (sum, c) => sum + c.activeServicesCount,
        0
    );
    const totalServices = items.reduce((sum, c) => sum + c.servicesCount, 0);
    const totalSubcategories = items.reduce(
        (sum, c) => sum + c.subcategoriesCount,
        0
    );
    const pricedActiveItems = activeItems.filter((c) => c.startingPrice > 0);
    const minBaseTariff =
        pricedActiveItems.length > 0
            ? Math.min(...pricedActiveItems.map((c) => c.startingPrice))
            : 0;
    const minBaseTariffCategories = pricedActiveItems
        .filter((c) => c.startingPrice === minBaseTariff)
        .map((c) => c.name);

    const bookingStats = bookingAgg[0] as
        | { avgAmount: number; count: number }
        | undefined;

    res.status(200).json({
        success: true,
        data: {
            items,
            summary: {
                activeCategoriesCount: activeItems.length,
                totalCategoriesCount: items.length,
                totalSubcategories,
                totalServices,
                totalMicroServices,
                minBaseTariff,
                minBaseTariffCategories,
                avgJobTicket: bookingStats ? Math.round(bookingStats.avgAmount) : 0,
                bookingsCount: bookingStats?.count ?? 0,
            },
        },
    });
}

export async function createAdminServiceCategory(
    req: Request,
    res: Response
): Promise<void> {
    const adminUser = getAuthenticatedAdmin(req);

    const parsed = createCategorySchema.safeParse(req.body);
    if (!parsed.success) {
        throw new ApiError(400, "VALIDATION_FAILED", "Invalid category details.", {
            issues: parsed.error.issues.map((i) => i.message),
        });
    }

    const created = await categoryService.adminCreateCategory(parsed.data);

    await recordAuditLog({
        admin: {
            id: adminUser.id,
            fullName: adminUser.fullName,
            email: adminUser.email,
        },
        action: "CREATE_SERVICE_CATEGORY",
        module: "Service Catalogue",
        recordId: created.id,
        reason: `Created new trade category "${created.name}"`,
        details: { startingPrice: created.startingPrice },
        ip: req.ip || req.socket?.remoteAddress || "127.0.0.1",
    });

    res.status(201).json({
        success: true,
        message: `Trade category "${created.name}" created.`,
        data: {
            ...created,
            providersCount: 0,
            order: created.displayOrder,
        },
    });
}

export async function updateAdminServiceCategory(
    req: Request,
    res: Response
): Promise<void> {
    const adminUser = getAuthenticatedAdmin(req);

    const id = String((req.params as any)?.id || "");
    const parsed = updateCategorySchema.safeParse(req.body);
    if (!parsed.success) {
        throw new ApiError(400, "VALIDATION_FAILED", "Invalid category update.", {
            issues: parsed.error.issues.map((i) => i.message),
        });
    }

    const updated = await categoryService.adminUpdateCategory(id, parsed.data);

    await recordAuditLog({
        admin: {
            id: adminUser.id,
            fullName: adminUser.fullName,
            email: adminUser.email,
        },
        action: "UPDATE_SERVICE_CATEGORY",
        module: "Service Catalogue",
        recordId: updated.id,
        reason: `Updated trade category "${updated.name}"`,
        details: parsed.data,
        ip: req.ip || req.socket?.remoteAddress || "127.0.0.1",
    });

    res.status(200).json({
        success: true,
        message: `Category "${updated.name}" updated.`,
        data: {
            ...updated,
            order: updated.displayOrder,
        },
    });
}

export async function addAdminSubcategory(req: Request, res: Response): Promise<void> {
    const adminUser = getAuthenticatedAdmin(req);
    const id = String((req.params as any)?.id || "");
    const parsed = subcategoryCreateSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new ApiError(400, "VALIDATION_FAILED", "Invalid subcategory payload.", {
            issues: parsed.error.issues.map((i) => i.message),
        });
    }

    const updated = await categoryService.adminAddSubcategory(id, parsed.data);

    await recordAuditLog({
        admin: {
            id: adminUser.id,
            fullName: adminUser.fullName,
            email: adminUser.email,
        },
        action: "ADD_SERVICE_SUBCATEGORY",
        module: "Service Catalogue",
        recordId: updated.id,
        reason: `Added subcategory "${parsed.data.name}" under "${updated.name}"`,
        details: parsed.data,
        ip: req.ip || req.socket?.remoteAddress || "127.0.0.1",
    });

    res.status(201).json({
        success: true,
        message: `Subcategory "${parsed.data.name}" added.`,
        data: { ...updated, order: updated.displayOrder },
    });
}

export async function updateAdminSubcategory(req: Request, res: Response): Promise<void> {
    const adminUser = getAuthenticatedAdmin(req);
    const id = String((req.params as any)?.id || "");
    const subId = String((req.params as any)?.subId || "");
    const parsed = subcategoryUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new ApiError(400, "VALIDATION_FAILED", "Invalid subcategory update payload.", {
            issues: parsed.error.issues.map((i) => i.message),
        });
    }

    const updated = await categoryService.adminUpdateSubcategory(id, subId, parsed.data);

    await recordAuditLog({
        admin: {
            id: adminUser.id,
            fullName: adminUser.fullName,
            email: adminUser.email,
        },
        action: "UPDATE_SERVICE_SUBCATEGORY",
        module: "Service Catalogue",
        recordId: `${updated.id}/${subId}`,
        reason: `Updated subcategory under "${updated.name}"`,
        details: parsed.data,
        ip: req.ip || req.socket?.remoteAddress || "127.0.0.1",
    });

    res.status(200).json({
        success: true,
        message: "Subcategory updated.",
        data: { ...updated, order: updated.displayOrder },
    });
}

export async function addAdminServiceItem(req: Request, res: Response): Promise<void> {
    const adminUser = getAuthenticatedAdmin(req);
    const id = String((req.params as any)?.id || "");
    const subId = String((req.params as any)?.subId || "");
    const parsed = serviceCreateSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new ApiError(400, "VALIDATION_FAILED", "Invalid service item payload.", {
            issues: parsed.error.issues.map((i) => i.message),
        });
    }

    const updated = await categoryService.adminAddService(id, subId, parsed.data);

    await recordAuditLog({
        admin: {
            id: adminUser.id,
            fullName: adminUser.fullName,
            email: adminUser.email,
        },
        action: "ADD_SERVICE_ITEM",
        module: "Service Catalogue",
        recordId: `${updated.id}/${subId}`,
        reason: `Added service "${parsed.data.name}" under "${updated.name}"`,
        details: parsed.data,
        ip: req.ip || req.socket?.remoteAddress || "127.0.0.1",
    });

    res.status(201).json({
        success: true,
        message: `Service "${parsed.data.name}" added.`,
        data: { ...updated, order: updated.displayOrder },
    });
}

export async function updateAdminServiceItem(req: Request, res: Response): Promise<void> {
    const adminUser = getAuthenticatedAdmin(req);
    const id = String((req.params as any)?.id || "");
    const subId = String((req.params as any)?.subId || "");
    const svcId = String((req.params as any)?.svcId || "");
    const parsed = serviceUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new ApiError(400, "VALIDATION_FAILED", "Invalid service update payload.", {
            issues: parsed.error.issues.map((i) => i.message),
        });
    }

    const updated = await categoryService.adminUpdateService(id, subId, svcId, parsed.data);

    await recordAuditLog({
        admin: {
            id: adminUser.id,
            fullName: adminUser.fullName,
            email: adminUser.email,
        },
        action: "UPDATE_SERVICE_ITEM",
        module: "Service Catalogue",
        recordId: `${updated.id}/${subId}/${svcId}`,
        reason: `Updated service item under "${updated.name}"`,
        details: parsed.data,
        ip: req.ip || req.socket?.remoteAddress || "127.0.0.1",
    });

    res.status(200).json({
        success: true,
        message: "Service item updated.",
        data: { ...updated, order: updated.displayOrder },
    });
}

export async function updateAdminCategoryQuestions(req: Request, res: Response): Promise<void> {
    const adminUser = getAuthenticatedAdmin(req);
    const id = String((req.params as any)?.id || "");
    const parsed = categoryQuestionsSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new ApiError(400, "VALIDATION_FAILED", "Invalid intake questions payload.", {
            issues: parsed.error.issues.map((i) => i.message),
        });
    }

    const normalizedQuestions = parsed.data.questions.map((q, idx) => ({
        ...q,
        id: q.id?.trim() || `q-${idx + 1}`,
    }));

    const updated = await categoryService.adminUpdateCategoryQuestions(
        id,
        normalizedQuestions
    );

    await recordAuditLog({
        admin: {
            id: adminUser.id,
            fullName: adminUser.fullName,
            email: adminUser.email,
        },
        action: "UPDATE_CATEGORY_QUESTIONS",
        module: "Service Catalogue",
        recordId: updated.id,
        reason: `Updated intake questions for "${updated.name}"`,
        details: { count: parsed.data.questions.length },
        ip: req.ip || req.socket?.remoteAddress || "127.0.0.1",
    });

    res.status(200).json({
        success: true,
        message: `Intake questions updated for "${updated.name}".`,
        data: { ...updated, order: updated.displayOrder },
    });
}

/* -------------------------------------------------------------------------- */
/*                     LIVE SERVICE REQUESTS ENDPOINTS                        */
/* -------------------------------------------------------------------------- */

const adminServiceRequestActionSchema = z.object({
    action: z.enum(["ASSIGN_PROVIDER", "APPROVE_VERIFY", "REJECT", "EXPAND_RADIUS"]),
    providerId: z.string().optional(),
    reason: z.string().trim().max(500).optional(),
});

export async function getAdminServiceRequests(
    req: Request,
    res: Response
): Promise<void> {
    getAuthenticatedAdmin(req);
    const q = req.query ?? {};
    const data = await adminServiceRequestService.listRequests({
        page: Number(q.page) || 1,
        limit: Number(q.limit) || 10,
        search: typeof q.search === "string" ? q.search : undefined,
        status: typeof q.status === "string" ? q.status : undefined,
        urgency: typeof q.urgency === "string" ? q.urgency : undefined,
    });
    res.status(200).json({ success: true, data });
}

export async function getAdminServiceRequestDetails(
    req: Request,
    res: Response
): Promise<void> {
    getAuthenticatedAdmin(req);
    const offerId = String((req.params as any)?.offerId || "");
    const data = await adminServiceRequestService.getRequestDetails(offerId);
    res.status(200).json({ success: true, data });
}

export async function reviewAdminServiceRequest(
    req: Request,
    res: Response
): Promise<void> {
    const adminUser = getAuthenticatedAdmin(req);
    const offerId = String((req.params as any)?.offerId || "");
    const schema = z.object({
        decision: z.enum(["APPROVED", "REJECTED", "NEEDS_CLARIFICATION"]),
        reason: z.string().trim().max(500).optional(),
        remarks: z.string().trim().max(500).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
        throw new ApiError(400, "VALIDATION_FAILED", "Invalid review payload.");
    }
    const ip = req.ip || req.socket?.remoteAddress || "127.0.0.1";
    const data = await adminServiceRequestService.reviewRequest(
        offerId,
        { id: String(adminUser.id), fullName: adminUser.fullName, email: adminUser.email },
        parsed.data.decision,
        parsed.data.reason || parsed.data.remarks,
        ip
    );
    res.status(200).json({
        success: true,
        message: `Service request ${offerId} marked ${parsed.data.decision}.`,
        data,
    });
}

export async function matchAdminServiceRequest(
    req: Request,
    res: Response
): Promise<void> {
    const adminUser = getAuthenticatedAdmin(req);
    const offerId = String((req.params as any)?.offerId || "");
    const round = req.body?.round ? Number(req.body.round) : undefined;
    const ip = req.ip || req.socket?.remoteAddress || "127.0.0.1";
    const data = await adminServiceRequestService.startOrRetryMatching(
        offerId,
        { id: String(adminUser.id), fullName: adminUser.fullName, email: adminUser.email },
        round,
        ip
    );
    res.status(200).json({
        success: true,
        message: `Matching executed for ${offerId} (${data.dispatchStatus || data.status}).`,
        data,
    });
}

export async function getAdminEligibleProvidersForRequest(
    req: Request,
    res: Response
): Promise<void> {
    getAuthenticatedAdmin(req);
    const offerId = String((req.params as any)?.offerId || "");
    const q = req.query ?? {};
    const data = await adminServiceRequestService.findEligibleProviders(offerId, {
        search: typeof q.search === "string" ? q.search : undefined,
        availableOnly: q.availableOnly === "true",
    });
    res.status(200).json({ success: true, data });
}

export async function assignAdminServiceRequestProvider(
    req: Request,
    res: Response
): Promise<void> {
    const adminUser = getAuthenticatedAdmin(req);
    const offerId = String((req.params as any)?.offerId || "");
    const schema = z.object({
        providerId: z.string().min(1),
        mode: z.enum(["OFFER", "ASSIGN"]).default("ASSIGN"),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
        throw new ApiError(400, "VALIDATION_FAILED", "Provider selection is required.");
    }
    const ip = req.ip || req.socket?.remoteAddress || "127.0.0.1";
    const data = await adminServiceRequestService.manualAssignProvider(
        offerId,
        { id: String(adminUser.id), fullName: adminUser.fullName, email: adminUser.email },
        parsed.data.providerId,
        parsed.data.mode,
        ip
    );
    res.status(200).json({
        success: true,
        message: `Provider ${parsed.data.mode === "OFFER" ? "offer sent" : "assigned"} for ${offerId}.`,
        data,
    });
}

export async function cancelAdminServiceRequest(
    req: Request,
    res: Response
): Promise<void> {
    const adminUser = getAuthenticatedAdmin(req);
    const offerId = String((req.params as any)?.offerId || "");
    const reason = String(req.body?.reason || "Cancelled by Admin Operations.").trim();
    const ip = req.ip || req.socket?.remoteAddress || "127.0.0.1";
    const data = await adminServiceRequestService.cancelRequest(
        offerId,
        { id: String(adminUser.id), fullName: adminUser.fullName, email: adminUser.email },
        reason,
        ip
    );
    res.status(200).json({
        success: true,
        message: `Service request ${offerId} cancelled.`,
        data,
    });
}

export async function actionAdminServiceRequest(
    req: Request,
    res: Response
): Promise<void> {
    const adminUser = getAuthenticatedAdmin(req);
    const offerId = String((req.params as any)?.offerId || "");
    const parsed = adminServiceRequestActionSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new ApiError(400, "VALIDATION_FAILED", "Invalid service request action.", {
            issues: parsed.error.issues.map((i) => i.message),
        });
    }

    const offer = await ServiceOfferModel.findOne({ offerId });
    if (!offer) {
        throw new ApiError(404, "SERVICE_REQUEST_NOT_FOUND", "Service request not found.");
    }

    const { action, providerId, reason } = parsed.data;
    const ip = req.ip || req.socket?.remoteAddress || "127.0.0.1";

    if (action === "ASSIGN_PROVIDER") {
        if (!providerId) {
            throw new ApiError(400, "PROVIDER_REQUIRED", "Select a verified provider to dispatch.");
        }
        const provider = await UserModel.findOne({
            _id: providerId,
            role: "provider",
            status: "active",
            approvalStatus: "approved",
            "providerProfile.kycStatus": "verified",
        }).lean();

        if (!provider) {
            throw new ApiError(404, "PROVIDER_NOT_FOUND", "Eligible KYC-verified provider not found.");
        }

        offer.providerId = provider._id;
        offer.status = "PENDING";
        offer.matchingMeta = {
            candidatesEvaluated: (offer.matchingMeta?.candidatesEvaluated || 0) + 1,
            radiusTierKm: offer.matchingMeta?.radiusTierKm ?? 10,
            currentRound: offer.matchingMeta?.currentRound ?? 1,
            providerAssignedName: provider.fullName,
            noMatchReason: undefined,
        };
        await offer.save();

        await ProviderNotificationModel.create({
            recipientId: provider._id,
            type: "OFFER",
            title: `Admin Dispatched Request (${offer.offerId})`,
            message: `${offer.serviceName} for ${offer.customerName} at ${offer.address} on ${offer.requestedDate}.`,
            link: "/provider/requests",
        }).catch(() => {});

        await recordAuditLog({
            admin: { id: adminUser.id, fullName: adminUser.fullName, email: adminUser.email },
            action: "ADMIN_DISPATCH_SERVICE_REQUEST",
            module: "Service Requests",
            recordId: offer.offerId,
            reason: `Manually verified & dispatched request to ${provider.fullName}`,
            details: { providerId: String(provider._id) },
            ip,
        });
    } else if (action === "APPROVE_VERIFY") {
        offer.status = offer.providerId ? "PENDING" : "MATCHING";
        await offer.save();

        await recordAuditLog({
            admin: { id: adminUser.id, fullName: adminUser.fullName, email: adminUser.email },
            action: "VERIFY_SERVICE_REQUEST",
            module: "Service Requests",
            recordId: offer.offerId,
            reason: reason || "Service request verified by Admin Operations.",
            ip,
        });
    } else if (action === "EXPAND_RADIUS") {
        offer.status = "MATCHING";
        offer.matchingMeta = {
            candidatesEvaluated: offer.matchingMeta?.candidatesEvaluated ?? 0,
            providerAssignedName: offer.matchingMeta?.providerAssignedName,
            noMatchReason: offer.matchingMeta?.noMatchReason,
            currentRound: offer.matchingMeta?.currentRound ?? 1,
            radiusTierKm: 10,
        };
        await offer.save();

        await recordAuditLog({
            admin: { id: adminUser.id, fullName: adminUser.fullName, email: adminUser.email },
            action: "EXPAND_SERVICE_REQUEST_RADIUS",
            module: "Service Requests",
            recordId: offer.offerId,
            reason: "Expanded broadcast search radius to 10km.",
            ip,
        });
    } else if (action === "REJECT") {
        if (!reason || reason.length < 5) {
            throw new ApiError(400, "REASON_REQUIRED", "Provide a rejection reason (min 5 characters).");
        }
        offer.status = "REJECTED";
        offer.matchingMeta = {
            candidatesEvaluated: offer.matchingMeta?.candidatesEvaluated ?? 0,
            radiusTierKm: offer.matchingMeta?.radiusTierKm ?? 10,
            currentRound: offer.matchingMeta?.currentRound ?? 1,
            providerAssignedName: offer.matchingMeta?.providerAssignedName,
            noMatchReason: reason,
        };
        await offer.save();

        await recordAuditLog({
            admin: { id: adminUser.id, fullName: adminUser.fullName, email: adminUser.email },
            action: "REJECT_SERVICE_REQUEST",
            module: "Service Requests",
            recordId: offer.offerId,
            reason,
            ip,
        });
    }

    res.status(200).json({
        success: true,
        message: `Service request ${offer.offerId} updated (${offer.status}).`,
        data: offer,
    });
}

/* -------------------------------------------------------------------------- */
/*                     SIDEBAR LIVE COUNTS ENDPOINT                           */
/* -------------------------------------------------------------------------- */

export async function getAdminOverviewTelemetry(
    req: Request,
    res: Response
): Promise<void> {
    getAuthenticatedAdmin(req);

    const completedStatuses = new Set([
        "SERVICE_COMPLETED",
        "CUSTOMER_CONFIRMED",
        "PAYMENT_COMPLETED",
        "RATING_COMPLETED",
    ]);

    const [
        customerCounts,
        providerCounts,
        onlineProvidersCount,
        providersList,
        bookings,
        openComplaints,
        underReviewComplaints,
        prefs,
    ] = await Promise.all([
        UserModel.aggregate([
            { $match: { role: "customer" } },
            { $group: { _id: "$approvalStatus", count: { $sum: 1 } } },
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
        UserModel.countDocuments({
            role: "provider",
            status: "active",
            approvalStatus: "approved",
            "providerProfile.kycStatus": "verified",
            "providerProfile.isAvailable": true,
        }),
        UserModel.find({ role: "provider" })
            .select(
                "status approvalStatus location.city location.district providerProfile.isAvailable providerProfile.kycStatus"
            )
            .lean(),
        BookingModel.find()
            .select(
                "bookingId customerName serviceName category amount commission status scheduledDate createdAt"
            )
            .sort({ createdAt: -1 })
            .lean(),
        SupportTicketModel.countDocuments({
            status: { $in: ["OPEN", "UNDER_REVIEW"] },
        }),
        SupportTicketModel.countDocuments({ status: "UNDER_REVIEW" }),
        getPlatformPreferences().catch(() => null),
    ]);

    const customer = { total: 0, pending: 0, approved: 0 };
    for (const g of customerCounts) {
        const c = g.count || 0;
        customer.total += c;
        if (g._id === "pending" || g._id === "under_review") customer.pending += c;
        if (g._id === "approved") customer.approved += c;
    }

    const provider = {
        total: 0,
        pending: 0,
        approved: 0,
        kycVerified: 0,
        kycPending: 0,
        kycUnderReview: 0,
        onlineActive: onlineProvidersCount,
    };
    for (const g of providerCounts) {
        const c = g.count || 0;
        provider.total += c;
        if (g._id?.approvalStatus === "pending" || g._id?.approvalStatus === "under_review") {
            provider.pending += c;
        }
        if (g._id?.approvalStatus === "approved") provider.approved += c;
        if (g._id?.kycStatus === "verified") provider.kycVerified += c;
        if (g._id?.kycStatus === "pending" || g._id?.kycStatus === "not_submitted") {
            provider.kycPending += c;
        }
        if (g._id?.kycStatus === "under_review") provider.kycUnderReview += c;
    }

    const totalBookings = bookings.length;
    const completedList = bookings.filter((b: any) =>
        completedStatuses.has(String(b.status || ""))
    );
    const completedBookings = completedList.length;
    const standardRate = prefs?.commission?.standardCommissionPercent ?? 10;

    let grossRevenue = 0;
    let platformCommission = 0;
    for (const b of completedList as any[]) {
        const amt = Number(b.amount || 0);
        grossRevenue += amt;
        platformCommission +=
            typeof b.commission === "number" && b.commission > 0
                ? b.commission
                : Math.round((amt * standardRate) / 100);
    }

    // Last 7 days booking & revenue trends
    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const today = new Date();
    const trendDays: Array<{
        key: string;
        day: string;
        bookings: number;
        revenue: number;
    }> = [];
    const trendMap = new Map<string, { bookings: number; revenue: number }>();

    for (let i = 6; i >= 0; i -= 1) {
        const d = new Date(today);
        d.setDate(today.getDate() - i);
        const key = d.toISOString().slice(0, 10);
        const item = { key, day: dayNames[d.getDay()], bookings: 0, revenue: 0 };
        trendDays.push(item);
        trendMap.set(key, item);
    }

    for (const b of bookings as any[]) {
        const dateKey =
            typeof b.scheduledDate === "string" && /^\d{4}-\d{2}-\d{2}/.test(b.scheduledDate)
                ? b.scheduledDate.slice(0, 10)
                : b.createdAt
                  ? new Date(b.createdAt).toISOString().slice(0, 10)
                  : "";
        const bucket = trendMap.get(dateKey);
        if (bucket && b.status !== "CANCELLED") {
            bucket.bookings += 1;
            bucket.revenue += Number(b.amount || 0);
        }
    }

    // Category distribution
    const categoryPalette = [
        "#C6A56B",
        "#1C1B18",
        "#16A34A",
        "#2563EB",
        "#D97706",
        "#7C3AED",
        "#64748B",
    ];
    const categoryCounts = new Map<string, number>();
    for (const b of bookings as any[]) {
        const cat = String(b.category || "General").trim() || "General";
        categoryCounts.set(cat, (categoryCounts.get(cat) || 0) + 1);
    }
    const categoryDistribution = Array.from(categoryCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([name, count], idx) => ({
            name,
            count,
            percent: totalBookings > 0 ? Math.round((count / totalBookings) * 100) : 0,
            color: categoryPalette[idx % categoryPalette.length],
        }));

    // Location-wise provider capacity
    const locStats = new Map<string, { total: number; online: number }>();
    for (const p of providersList as any[]) {
        const area =
            String(p.location?.city || p.location?.district || "Other").trim() ||
            "Other";
        const entry = locStats.get(area) || { total: 0, online: 0 };
        entry.total += 1;
        if (
            p.status === "active" &&
            p.approvalStatus === "approved" &&
            p.providerProfile?.kycStatus === "verified" &&
            p.providerProfile?.isAvailable
        ) {
            entry.online += 1;
        }
        locStats.set(area, entry);
    }
    const locationAvailability = Array.from(locStats.entries())
        .sort((a, b) => b[1].total - a[1].total)
        .slice(0, 6)
        .map(([area, stat]) => ({
            area,
            providers: stat.total,
            onlineCount: stat.online,
            activeRate: `${stat.total > 0 ? Math.round((stat.online / stat.total) * 100) : 0}%`,
        }));

    const recentBookings = (bookings as any[]).slice(0, 10).map((b) => ({
        id: b.bookingId || String(b._id),
        customer: b.customerName || "Customer",
        service: b.serviceName || b.category || "Service",
        amount: `₹${Number(b.amount || 0).toLocaleString("en-IN")}`,
        bookingStatus: String(b.status || "REQUESTED"),
    }));

    res.status(200).json({
        success: true,
        data: {
            customer,
            provider,
            bookings: {
                total: totalBookings,
                completed: completedBookings,
                completionRate:
                    totalBookings > 0
                        ? Number(((completedBookings / totalBookings) * 100).toFixed(1))
                        : 0,
                grossRevenue,
                platformCommission,
                standardCommissionPercent: standardRate,
            },
            support: {
                openComplaints,
                underReviewComplaints,
            },
            weeklyTrends: trendDays,
            categoryDistribution,
            locationAvailability,
            recentBookings,
        },
    });
}

export async function getAdminSidebarCounts(
    req: Request,
    res: Response
): Promise<void> {
    getAuthenticatedAdmin(req);

    const [
        customers,
        providers,
        kycPending,
        liveServiceRequests,
        openComplaints,
    ] = await Promise.all([
        UserModel.countDocuments({ role: "customer" }),
        UserModel.countDocuments({ role: "provider" }),
        UserModel.countDocuments({
            role: "provider",
            "providerProfile.kycStatus": { $in: ["pending", "under_review"] },
        }),
        ServiceOfferModel.countDocuments({
            $or: [
                {
                    dispatchStatus: {
                        $in: [
                            "PENDING_REVIEW",
                            "APPROVED",
                            "MATCHING",
                            "OFFER_SENT",
                            "NO_MATCH",
                        ],
                    },
                },
                {
                    dispatchStatus: { $exists: false },
                    status: { $in: ["PENDING", "MATCHING", "NO_MATCH"] },
                },
            ],
        }),
        SupportTicketModel.countDocuments({
            status: { $in: ["OPEN", "UNDER_REVIEW"] },
        }),
    ]);

    res.status(200).json({
        success: true,
        data: {
            customers,
            providers,
            kycPending,
            liveServiceRequests,
            openComplaints,
        },
    });
}

/* -------------------------------------------------------------------------- */
/*                     PLATFORM SUPPORT & COMPLAINTS ENDPOINTS                */
/* -------------------------------------------------------------------------- */

const updateSupportTicketSchema = z.object({
    status: z.enum(["OPEN", "UNDER_REVIEW", "RESOLVED", "REJECTED"]).optional(),
    adminRemarks: z.string().trim().max(1000).optional(),
});

export async function getAdminSupportTickets(
    req: Request,
    res: Response
): Promise<void> {
    getAuthenticatedAdmin(req);
    const status = typeof req.query?.status === "string" ? req.query.status : undefined;
    const creatorRole =
        typeof req.query?.creatorRole === "string" ? req.query.creatorRole : undefined;
    const tickets = await supportTicketService.getAdminTickets({
        status,
        creatorRole,
    });
    res.status(200).json({
        success: true,
        data: tickets,
    });
}

export async function updateAdminSupportTicket(
    req: Request,
    res: Response
): Promise<void> {
    const adminUser = getAuthenticatedAdmin(req);
    const parsed = updateSupportTicketSchema.safeParse(req.body);
    if (!parsed.success) {
        throw new ApiError(400, "VALIDATION_FAILED", "Invalid ticket update payload.", {
            issues: parsed.error.issues.map((i) => i.message),
        });
    }

    const updated = await supportTicketService.updateAdminTicket(
        String(req.params?.ticketId || ""),
        {
            id: adminUser.id,
            fullName: adminUser.fullName,
            email: adminUser.email,
        },
        parsed.data,
        req.ip || req.socket?.remoteAddress || "127.0.0.1"
    );

    res.status(200).json({
        success: true,
        message: `Support ticket #${updated.ticketId} updated.`,
        data: updated,
    });
}

export async function getAdminSupportTicketMessages(
    req: Request,
    res: Response
): Promise<void> {
    const adminUser = getAuthenticatedAdmin(req);
    const data = await supportTicketService.getTicketMessages(
        String(req.params?.ticketId || ""),
        adminUser.id,
        "admin"
    );
    res.status(200).json({
        success: true,
        data,
    });
}

export async function sendAdminSupportTicketMessage(
    req: Request,
    res: Response
): Promise<void> {
    const adminUser = getAuthenticatedAdmin(req);
    const files = Array.isArray(req.files)
        ? (req.files as Express.Multer.File[])
        : [];
    const data = await supportTicketService.sendTicketMessage(
        String(req.params?.ticketId || ""),
        adminUser.id,
        "admin",
        adminUser.fullName,
        String(req.body?.text || ""),
        files
    );
    res.status(201).json({
        success: true,
        data,
    });
}

export async function getAdminChatProofs(
    req: Request,
    res: Response
): Promise<void> {
    getAuthenticatedAdmin(req);
    const data = await listAdminChatProofs();
    res.status(200).json({
        success: true,
        data,
    });
}
