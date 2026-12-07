import { Schema, model, type Document } from "mongoose";

export interface DistrictLocationConfig {
    id: string;
    name: string;
    state: string;
    active: boolean;
    pincodes: string[];
    serviceRadiusKm: number;
}

export interface RoleLegalPolicies {
    termsAndConditions: string[];
    privacyPolicy: string[];
    updatedAt?: Date;
}

export interface LegalPoliciesConfig {
    customer: RoleLegalPolicies;
    provider: RoleLegalPolicies;
}

export const DEFAULT_LEGAL_POLICIES: LegalPoliciesConfig = {
    customer: {
        termsAndConditions: [
            "Customers must provide accurate personal, contact, and service location details during registration.",
            "Service bookings are subject to local provider availability and confirmed pricing within your selected area.",
            "Cancellations made after the free cancellation window may incur a platform cancellation fee as displayed before booking.",
            "Customers agree to maintain respectful conduct and provide safe working access for assigned service professionals.",
        ],
        privacyPolicy: [
            "NEXORA collects your name, verified email, mobile number, and service address solely to deliver and coordinate requested services.",
            "Your address and contact details are shared only with matched service professionals or assigned supervisors for active bookings.",
            "Payment records, booking history, and support communications are protected using role-based access controls and encrypted transport.",
            "You may request profile updates or account support through the NEXORA customer portal at any time.",
        ],
    },
    provider: {
        termsAndConditions: [
            "Service providers must submit valid identity documents and accurate trade, skill, and service-area credentials for admin verification.",
            "Provider accounts remain in pending review until KYC and profile checks are approved by a NEXORA administrator.",
            "Providers must honor accepted bookings punctually, uphold service quality standards, and follow platform pricing and settlement rules.",
            "Misrepresentation of credentials, repeated no-shows, or policy violations may result in suspension or removal from the platform.",
        ],
        privacyPolicy: [
            "NEXORA collects provider identity, KYC, bank, and service-location information to verify eligibility and process settlements.",
            "KYC documents are stored securely in restricted access storage and are reviewed strictly by authorized administrators.",
            "Your public profile name, trade skills, ratings, and general service area are visible to customers seeking services.",
            "Contact and payout details are safeguarded against unauthorized disclosure and retained in compliance with operational audit rules.",
        ],
    },
};

export interface PlatformPreferences {
    matching: {
        primaryRadiusKm: number;
        secondaryRadiusKm: number;
        tertiaryRadiusKm?: number;
        providerTimeoutSeconds: number;
        maxDispatchCandidates: number;
        autoRetryDispatch: boolean;
        surgeMultiplier: number;
    };
    commission: {
        standardCommissionPercent: number;
        emergencySurchargePercent: number;
        minimumPlatformFee: number;
        settlementCycle: "daily" | "weekly" | "biweekly" | "monthly";
        instantPayoutFeePercent: number;
    };
    cancellation: {
        freeCancellationWindowMinutes: number;
        customerLateCancellationFee: number;
        providerNoShowPenaltyFee: number;
        autoCancelUnassignedMinutes: number;
    };
    locations: {
        supportedDistricts: DistrictLocationConfig[];
    };
    notifications: {
        otpExpiryMinutes: number;
        maxOtpAttempts: number;
        resendCooldownSeconds: number;
        smsSenderId: string;
        emailAlertsEnabled: boolean;
        smsAlertsEnabled: boolean;
        operationalAlertsEnabled: boolean;
    };
    passwordPolicy?: {
        customerMinLength: number;
        providerMinLength: number;
        maxLength: number;
        tempPasswordLength: number;
        requireUppercase: boolean;
        requireNumber: boolean;
        requireSpecialChar: boolean;
        forceChangeOnFirstLogin: boolean;
    };
    chat?: {
        readOnlyHoursAfterClosure: number;
    };
    ongoingEnquiries?: {
        enabled: boolean;
        defaultExpiryDays: number;
        maxExtensions: number;
    };
    legalPolicies?: LegalPoliciesConfig;
    updatedBy?: Schema.Types.ObjectId;
}

export interface PlatformPreferencesDocument extends PlatformPreferences, Document {
    createdAt: Date;
    updatedAt: Date;
}

const DEFAULT_DISTRICTS: DistrictLocationConfig[] = [
    {
        id: "loc-coochbehar",
        name: "Cooch Behar Sadar",
        state: "West Bengal",
        active: true,
        pincodes: ["736101", "736170"],
        serviceRadiusKm: 15,
    },
    {
        id: "loc-dinhata",
        name: "Dinhata",
        state: "West Bengal",
        active: true,
        pincodes: ["736135", "736176"],
        serviceRadiusKm: 12,
    },
    {
        id: "loc-tufanganj",
        name: "Tufanganj",
        state: "West Bengal",
        active: true,
        pincodes: ["736159", "736160"],
        serviceRadiusKm: 12,
    },
    {
        id: "loc-mathabhanga",
        name: "Mathabhanga",
        state: "West Bengal",
        active: true,
        pincodes: ["736146", "736157"],
        serviceRadiusKm: 10,
    },
    {
        id: "loc-mekhliganj",
        name: "Mekhliganj",
        state: "West Bengal",
        active: true,
        pincodes: ["735304", "735301"],
        serviceRadiusKm: 10,
    },
    {
        id: "loc-haldibari",
        name: "Haldibari",
        state: "West Bengal",
        active: true,
        pincodes: ["735122"],
        serviceRadiusKm: 8,
    },
];

const platformPreferencesSchema = new Schema<PlatformPreferencesDocument>(
    {
        matching: {
            primaryRadiusKm: { type: Number, default: 5, min: 1, max: 50 },
            secondaryRadiusKm: { type: Number, default: 10, min: 2, max: 100 },
            tertiaryRadiusKm: { type: Number, default: 20, min: 5, max: 150 },
            providerTimeoutSeconds: { type: Number, default: 180, min: 30, max: 1800 },
            maxDispatchCandidates: { type: Number, default: 3, min: 1, max: 10 },
            autoRetryDispatch: { type: Boolean, default: true },
            surgeMultiplier: { type: Number, default: 1.2, min: 1.0, max: 3.0 },
        },
        commission: {
            standardCommissionPercent: { type: Number, default: 10, min: 0, max: 40 },
            emergencySurchargePercent: { type: Number, default: 15, min: 0, max: 50 },
            minimumPlatformFee: { type: Number, default: 50, min: 0, max: 500 },
            settlementCycle: {
                type: String,
                enum: ["daily", "weekly", "biweekly", "monthly"],
                default: "weekly",
            },
            instantPayoutFeePercent: { type: Number, default: 1.5, min: 0, max: 10 },
        },
        cancellation: {
            freeCancellationWindowMinutes: { type: Number, default: 15, min: 0, max: 120 },
            customerLateCancellationFee: { type: Number, default: 100, min: 0, max: 1000 },
            providerNoShowPenaltyFee: { type: Number, default: 200, min: 0, max: 2000 },
            autoCancelUnassignedMinutes: { type: Number, default: 30, min: 5, max: 180 },
        },
        locations: {
            supportedDistricts: {
                type: [
                    {
                        id: { type: String, required: true },
                        name: { type: String, required: true },
                        state: { type: String, required: true },
                        active: { type: Boolean, default: true },
                        pincodes: [{ type: String }],
                        serviceRadiusKm: { type: Number, default: 10 },
                    },
                ],
                default: DEFAULT_DISTRICTS,
            },
        },
        notifications: {
            otpExpiryMinutes: { type: Number, default: 5, min: 1, max: 30 },
            maxOtpAttempts: { type: Number, default: 5, min: 1, max: 10 },
            resendCooldownSeconds: { type: Number, default: 60, min: 15, max: 300 },
            smsSenderId: { type: String, default: "NXORWB" },
            emailAlertsEnabled: { type: Boolean, default: true },
            smsAlertsEnabled: { type: Boolean, default: true },
            operationalAlertsEnabled: { type: Boolean, default: true },
        },
        passwordPolicy: {
            customerMinLength: { type: Number, default: 8, min: 6, max: 32 },
            providerMinLength: { type: Number, default: 8, min: 6, max: 32 },
            maxLength: { type: Number, default: 72, min: 16, max: 128 },
            tempPasswordLength: { type: Number, default: 12, min: 8, max: 32 },
            requireUppercase: { type: Boolean, default: true },
            requireNumber: { type: Boolean, default: true },
            requireSpecialChar: { type: Boolean, default: true },
            forceChangeOnFirstLogin: { type: Boolean, default: true },
        },
        chat: {
            readOnlyHoursAfterClosure: { type: Number, default: 24, min: 0, max: 720 },
        },
        ongoingEnquiries: {
            enabled: { type: Boolean, default: true },
            defaultExpiryDays: { type: Number, default: 7, min: 1, max: 90 },
            maxExtensions: { type: Number, default: 3, min: 0, max: 10 },
        },
        legalPolicies: {
            customer: {
                termsAndConditions: {
                    type: [String],
                    default: () => [...DEFAULT_LEGAL_POLICIES.customer.termsAndConditions],
                },
                privacyPolicy: {
                    type: [String],
                    default: () => [...DEFAULT_LEGAL_POLICIES.customer.privacyPolicy],
                },
                updatedAt: { type: Date },
            },
            provider: {
                termsAndConditions: {
                    type: [String],
                    default: () => [...DEFAULT_LEGAL_POLICIES.provider.termsAndConditions],
                },
                privacyPolicy: {
                    type: [String],
                    default: () => [...DEFAULT_LEGAL_POLICIES.provider.privacyPolicy],
                },
                updatedAt: { type: Date },
            },
        },
        updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
    },
    { timestamps: true }
);

export const PlatformPreferencesModel = model<PlatformPreferencesDocument>(
    "PlatformPreferences",
    platformPreferencesSchema
);

/**
 * Singleton getter for platform preferences.
 * Ensures a settings document always exists in the database.
 */
export async function getPlatformPreferences(): Promise<PlatformPreferencesDocument> {
    let prefs = await PlatformPreferencesModel.findOne();
    if (!prefs) {
        prefs = await PlatformPreferencesModel.create({
            locations: { supportedDistricts: DEFAULT_DISTRICTS },
        });
    }
    return prefs;
}
