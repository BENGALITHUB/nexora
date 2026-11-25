import { Schema, model } from "mongoose";

export const publicUserRoles = ["customer", "provider"] as const;
export type PublicUserRole = (typeof publicUserRoles)[number];
export type UserRole = PublicUserRole | "admin";
export type AccountStatus = "active" | "pending" | "suspended" | "rejected";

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
        },
        passwordHash: { type: String, select: false },
        mustChangePassword: { type: Boolean, default: false },
        temporaryPasswordExpiresAt: { type: Date },
        resetPasswordTokenHash: { type: String, select: false },
        resetPasswordExpiresAt: { type: Date },
        emailVerified: { type: Boolean, default: false, required: true },
        phoneVerified: { type: Boolean, default: false, required: true },
        profilePhoto: assetSchema,
        location: {
            address: { type: String, trim: true, maxlength: 300 },
            state: { type: String, trim: true, maxlength: 60 },
            district: { type: String, trim: true, maxlength: 60 },
            city: { type: String, trim: true, maxlength: 80 },
            pinCode: { type: String, trim: true },
        },
        providerProfile: {
            mainCategory: String,
            additionalCategories: [String],
            skills: [String],
            yearsExperience: Number,
            serviceArea: String,
            workingStart: String,
            workingEnd: String,
            expectedCharges: Number,
            availability: String,
            isAvailable: { type: Boolean, default: true },
            identityDocumentType: String,
            identityDocument: assetSchema,
            professionalCertificate: assetSchema,
            panLast4: String,
            bankAccountName: String,
            bankAccountLast4: String,
            bankIfsc: String,
            kycStatus: {
                type: String,
                enum: ["not_submitted", "pending", "verified", "rejected"],
                default: "not_submitted",
            },
            kycRemarks: String,
            kycSubmittedAt: Date,
            kycReviewedAt: Date,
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
        },
        lastLoginAt: Date,
    },
    { timestamps: true }
);

userSchema.index({ role: 1, status: 1 });

userSchema.pre("save", function () {
    if (this.email && (!this.normalizedEmail || this.isModified("email"))) {
        this.normalizedEmail = this.email.toLowerCase().trim();
    }
    if (this.emailVerified && !this.emailVerifiedAt) {
        this.emailVerifiedAt = new Date();
    }
});

export const UserModel = model("User", userSchema);
export type UserDocument = InstanceType<typeof UserModel>;

export function toSafeUser(user: UserDocument) {
    return {
        id: user.id as string,
        email: user.email as string,
        normalizedEmail:
            user.normalizedEmail || (user.email ? user.email.toLowerCase().trim() : ""),
        fullName: user.fullName as string,
        role: user.role as UserRole,
        status: user.status as AccountStatus,
        accountStatus: user.status as AccountStatus,
        emailVerified: Boolean(user.emailVerified),
        emailVerifiedAt: user.emailVerifiedAt,
        phoneVerified: Boolean(user.phoneVerified),
        mustChangePassword: Boolean((user as any).mustChangePassword),
    };
}
