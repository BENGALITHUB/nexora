import { Schema, model, type InferSchemaType, type QueryFilter } from "mongoose";

export const publicUserRoles = ["customer", "provider"] as const;
export type PublicUserRole = (typeof publicUserRoles)[number];
export type UserRole = PublicUserRole | "admin";
export type AccountStatus = "active" | "pending" | "suspended" | "rejected";
export type ApprovalStatus = "pending" | "under_review" | "approved" | "rejected";
export type KycStatus =
    | "not_submitted"
    | "pending"
    | "under_review"
    | "verified"
    | "rejected";

const assetSchema = new Schema(
    {
        publicId: { type: String, required: true },
        secureUrl: { type: String },
        resourceType: { type: String, required: true },
    },
    { _id: false }
);

const userSchema = new Schema(
    {
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
        },
        normalizedEmail: {
            type: String,
            lowercase: true,
            trim: true,
            index: true,
        },
        emailVerifiedAt: { type: Date },
        fullName: { type: String, required: true, trim: true, maxlength: 100 },
        mobile: { type: String, required: true, unique: true },
        role: {
            type: String,
            enum: ["customer", "provider", "admin"],
            required: true,
        },
        status: {
            type: String,
            enum: ["active", "pending", "suspended", "rejected"],
            required: true,
            default: "pending",
        },
        accountStatus: {
            type: String,
            enum: ["active", "pending", "suspended", "rejected"],
            default: "pending",
        },
        approvalStatus: {
            type: String,
            enum: ["pending", "under_review", "approved", "rejected"],
            default: "pending",
            index: true,
        },
        approvalRemarks: { type: String, trim: true, maxlength: 1000 },
        rejectionReason: { type: String, trim: true, maxlength: 1000 },
        approvedBy: { type: Schema.Types.ObjectId, ref: "User" },
        approvedAt: { type: Date },
        activationSource: {
            type: String,
            enum: ["automatic", "admin", "migration"],
        },
        activatedAt: { type: Date },
        rejectedBy: { type: Schema.Types.ObjectId, ref: "User" },
        rejectedAt: { type: Date },
        underReviewAt: { type: Date },
        reviewedBy: { type: Schema.Types.ObjectId, ref: "User" },
        passwordHash: { type: String, select: false },
        mustChangePassword: { type: Boolean, default: false },
        passwordSetupCompleted: Boolean,
        passwordChangedAt: Date,
        passwordVersion: { type: String, select: false },
        passwordLinkHash: { type: String, select: false },
        passwordLinkPurpose: { type: String, enum: ["setup", "reset"], select: false },
        passwordLinkExpiresAt: { type: Date, select: false },
        passwordLinkIssuedAt: { type: Date, select: false },
        registrationReceiptPending: { type: Boolean, select: false },
        activationEmailPending: { type: Boolean, select: false },
        emailVerified: { type: Boolean, default: false, required: true },
        phoneVerified: { type: Boolean, default: false, required: true },
        profilePhoto: assetSchema,
        location: {
            address: { type: String, trim: true, maxlength: 300 },
            state: { type: String, trim: true, maxlength: 60 },
            district: { type: String, trim: true, maxlength: 60 },
            city: { type: String, trim: true, maxlength: 80 },
            pinCode: { type: String, trim: true },
            postOffice: { type: String, trim: true, maxlength: 100 },
            block: { type: String, trim: true, maxlength: 100 },
            division: { type: String, trim: true, maxlength: 100 },
            region: { type: String, trim: true, maxlength: 100 },
            latitude: { type: Number },
            longitude: { type: Number },
        },
        providerProfile: {
            organizationName: { type: String, trim: true, maxlength: 150 },
            authorizedContactPerson: { type: String, trim: true, maxlength: 100 },
            serviceCategoryIds: [String],
            mainCategory: String,
            additionalCategories: [String],
            skills: [String],
            skillCapabilities: [
                {
                    skill: { type: String, required: true, trim: true },
                    category: { type: String, trim: true },
                    categoryId: { type: String, trim: true },
                    verificationStatus: {
                        type: String,
                        enum: ["PENDING_VERIFICATION", "VERIFIED", "REJECTED"],
                        default: "PENDING_VERIFICATION",
                    },
                    updatedAt: { type: Date, default: Date.now },
                    _id: false,
                },
            ],
            capabilitiesUpdatedAt: Date,
            bio: { type: String, trim: true, maxlength: 1000 },
            yearsExperience: Number,
            serviceArea: String,
            workingStart: String,
            workingEnd: String,
            breakStart: String,
            breakEnd: String,
            serviceDays: [String],
            weeklySchedule: [
                {
                    day: {
                        type: String,
                        enum: [
                            "Monday",
                            "Tuesday",
                            "Wednesday",
                            "Thursday",
                            "Friday",
                            "Saturday",
                            "Sunday",
                        ],
                        required: true,
                    },
                    enabled: { type: Boolean, default: true },
                    startTime: { type: String, default: "09:00" },
                    endTime: { type: String, default: "18:00" },
                    breaks: [
                        {
                            id: String,
                            startTime: { type: String, required: true },
                            endTime: { type: String, required: true },
                            label: { type: String, default: "Break" },
                            _id: false,
                        },
                    ],
                    _id: false,
                },
            ],
            temporaryUnavailablePeriods: [
                {
                    id: { type: String, required: true },
                    date: { type: String, required: true },
                    fullDay: { type: Boolean, default: true },
                    startTime: String,
                    endTime: String,
                    reason: { type: String, default: "Unavailable" },
                    _id: false,
                },
            ],
            expectedCharges: Number,
            availability: String,
            isAvailable: { type: Boolean, default: true },
            emergencyJobsEnabled: { type: Boolean, default: false },
            acceptingOngoingEnquiries: { type: Boolean, default: false },
            temporaryOffDate: String,
            travelRadiusKm: Number,
            workingAddress: String,
            workingPlaceId: String,
            workingLocationUpdatedAt: Date,
            supportsGroupManpower: { type: Boolean, default: true },
            coordinates: {
                type: {
                    type: String,
                    enum: ["Point"],
                },
                coordinates: {
                    type: [Number],
                    default: undefined,
                },
            },
            identityDocumentType: String,
            identityDocument: assetSchema,
            professionalCertificate: assetSchema,
            panLast4: String,
            bankAccountName: String,
            bankAccountLast4: String,
            bankIfsc: String,
            bankName: String,
            kycStatus: {
                type: String,
                enum: [
                    "not_submitted",
                    "pending",
                    "under_review",
                    "verified",
                    "rejected",
                ],
                default: "not_submitted",
            },
            kycRemarks: String,
            kycSubmittedAt: Date,
            kycReviewedAt: Date,
            kycApprovedBy: { type: Schema.Types.ObjectId, ref: "User" },
            kycApprovedAt: Date,
            kycRejectedBy: { type: Schema.Types.ObjectId, ref: "User" },
            kycRejectedAt: Date,
            kycRejectionReason: String,
            todayBookingsCount: { type: Number, default: 0 },
            completedJobsCount: { type: Number, default: 0 },
            averageRating: { type: Number, default: 5.0 },
            totalEarnings: { type: Number, default: 0 },
            pendingSettlements: { type: Number, default: 0 },
        },
        customerProfile: {
            totalBookingsCount: { type: Number, default: 0 },
            activeBookingsCount: { type: Number, default: 0 },
            completedServicesCount: { type: Number, default: 0 },
            pendingRequestsCount: { type: Number, default: 0 },
            smsUpdates: { type: Boolean, default: true },
            otpAlerts: { type: Boolean, default: true },
            promoNotifications: { type: Boolean, default: false },
            language: { type: String, enum: ["en", "bn"], default: "en" },
            preferredLocation: { type: String, trim: true, maxlength: 120 },
        },
        lastLoginAt: Date,
    },
    { timestamps: true }
);

userSchema.index({ role: 1, status: 1 });
userSchema.index({ role: 1, approvalStatus: 1 });
userSchema.index({ "providerProfile.kycStatus": 1 });
userSchema.index({ "providerProfile.coordinates": "2dsphere" }, { sparse: true });
userSchema.index({ passwordLinkHash: 1 }, { sparse: true });
userSchema.index({ registrationReceiptPending: 1 }, { sparse: true });
userSchema.index({ activationEmailPending: 1 }, { sparse: true });

userSchema.pre("save", function () {
    if (this.email && (!this.normalizedEmail || this.isModified("email"))) {
        this.normalizedEmail = this.email.toLowerCase().trim();
    }
    if (this.emailVerified && !this.emailVerifiedAt) {
        this.emailVerifiedAt = new Date();
    }
    if (this.role === "admin") {
        if (!this.approvalStatus) this.approvalStatus = "approved";
        if (!this.status || this.status === "pending") this.status = "active";
    }
    if (!this.accountStatus && this.status) {
        this.accountStatus = this.status as any;
    }
});

export const UserModel = model("User", userSchema);
export type UserDocument = InstanceType<typeof UserModel>;
export type UserFilter = QueryFilter<InferSchemaType<typeof userSchema>>;

export function resolveProviderDisplayName(
    user:
        | {
              role?: string | null;
              fullName?: string | null;
              providerProfile?: {
                  organizationName?: string | null;
              } | null;
          }
        | null
        | undefined
): string {
    if (!user) return "Service Provider";
    const orgName = user.providerProfile?.organizationName?.trim();
    if (orgName) return orgName;
    return user.fullName?.trim() || "Service Provider";
}

export function toSafeUser(user: UserDocument) {
    const isProvider = user.role === "provider";
    return {
        id: user.id as string,
        email: user.email as string,
        normalizedEmail:
            user.normalizedEmail || (user.email ? user.email.toLowerCase().trim() : ""),
        fullName: isProvider
            ? resolveProviderDisplayName(user)
            : (user.fullName as string),
        ...(isProvider
            ? {
                  organizationName:
                      user.providerProfile?.organizationName || undefined,
                  authorizedContactPerson:
                      user.providerProfile?.authorizedContactPerson || undefined,
                  needsOrganizationProfile:
                      !user.providerProfile?.organizationName?.trim(),
              }
            : {}),
        role: user.role as UserRole,
        status: user.status as AccountStatus,
        accountStatus: (user.accountStatus || user.status) as AccountStatus,
        approvalStatus: (user.approvalStatus || (user.role === "admin" ? "approved" : "pending")) as ApprovalStatus,
        rejectionReason: user.rejectionReason,
        approvedAt: user.approvedAt,
        activationSource: user.activationSource,
        activatedAt: user.activatedAt,
        rejectedAt: user.rejectedAt,
        emailVerified: Boolean(user.emailVerified),
        emailVerifiedAt: user.emailVerifiedAt,
        phoneVerified: Boolean(user.phoneVerified),
        mustChangePassword: Boolean(user.mustChangePassword),
        kycStatus: user.providerProfile?.kycStatus as KycStatus | undefined,
        ...(user.profilePhoto?.secureUrl
            ? {
                  profilePhoto: {
                      publicId: user.profilePhoto.publicId,
                      secureUrl: user.profilePhoto.secureUrl,
                      resourceType: user.profilePhoto.resourceType,
                  },
              }
            : {}),
    };
}
