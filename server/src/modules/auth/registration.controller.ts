import { randomUUID } from "node:crypto";
import type { Request, Response } from "express";
import { ApiError } from "../../utils/apiError.js";
import {
    normalizeEmail,
    normalizeIndianMobile,
} from "../../utils/normalization.js";
import {
    CLOUDINARY_FOLDERS,
    isCloudinaryConfigured,
    uploadBufferToCloudinary,
    type CloudinaryFileResult,
} from "../../utils/cloudinary.js";
import { UserModel, toSafeUser } from "../users/user.model.js";
import { SavedAddressModel } from "../customers/customer.model.js";
import { ProviderNotificationModel } from "../providers/provider.model.js";
import { ServiceCategoryModel } from "../categories/category.model.js";
import { categoryService } from "../categories/category.service.js";
import { INITIAL_SERVICE_CATALOGUE } from "../categories/category.seed.js";
import { isValidLatLng } from "../locations/location.service.js";
import {
    claimRegistrationChallenge,
    releaseRegistrationChallenge,
} from "./otp.repository.js";
import {
    customerRegistrationSchema,
    providerRegistrationSchema,
    type CustomerRegistrationInput,
    type ProviderRegistrationInput,
} from "./registration.validation.js";
import {
    queueAccountEmail,
    sendAccountActivation,
} from "../../services/email/email.service.js";
import {
    DEFAULT_LEGAL_POLICIES,
    getPlatformPreferences,
    type RoleLegalPolicies,
} from "../admin/platformPreferences.model.js";

type FilesMap = Record<string, Express.Multer.File[]>;

function parseData<T>(
    raw: unknown,
    schema: {
        safeParse: (
            value: unknown
        ) =>
            | { success: true; data: T }
            | { success: false; error: { issues: unknown } };
    }
): T {
    let value = raw;
    if (typeof raw === "string") {
        try {
            value = JSON.parse(raw);
        } catch {
            throw new ApiError(
                400,
                "VALIDATION_ERROR",
                "Registration data must be valid JSON."
            );
        }
    }
    const parsed = schema.safeParse(value);
    if (!parsed.success)
        throw new ApiError(
            400,
            "VALIDATION_ERROR",
            "The registration data is invalid.",
            parsed.error.issues
        );
    return parsed.data;
}

type AssetResult = {
    publicId: string;
    secureUrl?: string;
    resourceType: string;
};

function toAsset(result: AssetResult) {
    return {
        publicId: result.publicId,
        secureUrl: result.secureUrl,
        resourceType: result.resourceType,
    };
}

async function uploadOptional(
    file: Express.Multer.File | undefined,
    folder: string,
    authenticated = false
): Promise<AssetResult | undefined> {
    if (!file) return undefined;
    if (process.env.NODE_ENV === "test" || !isCloudinaryConfigured) {
        return {
            publicId: `mock_${randomUUID()}`,
            secureUrl: "https://res.cloudinary.com/nexora/image/upload/sample.jpg",
            resourceType: "image",
        };
    }
    return uploadBufferToCloudinary(file.buffer, {
        folder,
        resourceType: "auto",
        deliveryType: authenticated ? "authenticated" : "upload",
        allowedFormats: authenticated
            ? ["jpg", "jpeg", "png", "webp", "pdf"]
            : ["jpg", "jpeg", "png", "webp"],
    });
}

async function claimChallenge(
    challengeId: string,
    email: string
): Promise<void> {
    const claimed = await claimRegistrationChallenge(
        challengeId,
        normalizeEmail(email)
    );
    if (!claimed)
        throw new ApiError(
            409,
            "REGISTRATION_VERIFICATION_REQUIRED",
            "Verify this email again before registering."
        );
}

export async function registerCustomer(
    req: Request,
    res: Response
): Promise<void> {
    const data = parseData<CustomerRegistrationInput>(
        req.body.data ?? req.body,
        customerRegistrationSchema
    );

    const normalizedEmail = normalizeEmail(data.email);
    const normalizedMobile = normalizeIndianMobile(data.mobile);

    if (await UserModel.exists({ email: normalizedEmail })) {
        throw new ApiError(
            409,
            "DUPLICATE_ACCOUNT",
            "An account with this email already exists."
        );
    }

    if (await UserModel.exists({ mobile: normalizedMobile })) {
        throw new ApiError(
            409,
            "DUPLICATE_ACCOUNT",
            "An account with this mobile number already exists."
        );
    }

    await claimChallenge(data.challengeId, data.email);
    try {
        const files = (req.files || {}) as FilesMap;
        const photo = await uploadOptional(
            files.profilePhoto?.[0],
            CLOUDINARY_FOLDERS.AVATARS
        );

        const hasCustomerCoords = isValidLatLng(data.latitude, data.longitude);
        const now = new Date();
        const user = await UserModel.create({
            email: normalizedEmail,
            normalizedEmail,
            fullName: data.fullName,
            mobile: normalizedMobile,
            role: "customer",
            status: "active",
            accountStatus: "active",
            approvalStatus: "approved",
            activationSource: "automatic",
            activatedAt: now,
            approvedAt: now,
            emailVerified: true,
            activationEmailPending: true,
            emailVerifiedAt: now,
            phoneVerified: false,
            profilePhoto: photo ? toAsset(photo) : undefined,
            location: {
                address: data.address,
                state: data.state,
                district: data.district,
                city: data.city,
                pinCode: data.pinCode,
                ...(data.postOffice ? { postOffice: data.postOffice } : {}),
                ...(data.block ? { block: data.block } : {}),
                ...(data.division ? { division: data.division } : {}),
                ...(data.region ? { region: data.region } : {}),
                ...(hasCustomerCoords
                    ? { latitude: data.latitude, longitude: data.longitude }
                    : {}),
            },
            customerProfile: {
                totalBookingsCount: 0,
                activeBookingsCount: 0,
                completedServicesCount: 0,
                pendingRequestsCount: 0,
            },
        });

        try {
            await SavedAddressModel.create({
                addressId: randomUUID(),
                customerId: user._id,
                label: "Home",
                addressLine: data.address,
                area: data.district || data.city,
                city: data.city,
                pinCode: data.pinCode,
                state: data.state,
                ...(hasCustomerCoords
                    ? { latitude: data.latitude, longitude: data.longitude }
                    : {}),
                isDefault: true,
            });
        } catch {
            // Optional address initialization
        }

        const emailSent = await sendAccountActivation(user).catch(() => {
            console.error("[EmailService] Customer activation email delivery failed.");
            return false;
        });

        res.status(201).json({
            success: true,
            message: emailSent
                ? "Registration complete! Your NEXORA customer account is active and your login details have been sent to your verified email."
                : "Registration complete and your NEXORA customer account is active, but we could not deliver your login email right now. Use Forgot Password on the sign-in page to set your password.",
            data: {
                user: toSafeUser(user),
                activated: true,
                emailSent: Boolean(emailSent),
            },
        });
    } catch (error) {
        await releaseRegistrationChallenge(data.challengeId);
        throw error;
    }
}

export async function registerProvider(
    req: Request,
    res: Response
): Promise<void> {
    const data = parseData<ProviderRegistrationInput>(
        req.body.data ?? req.body,
        providerRegistrationSchema
    );

    const normalizedEmail = normalizeEmail(data.email);
    const normalizedMobile = normalizeIndianMobile(data.mobile);

    if (await UserModel.exists({ email: normalizedEmail })) {
        throw new ApiError(
            409,
            "DUPLICATE_ACCOUNT",
            "An account with this email already exists."
        );
    }

    if (await UserModel.exists({ mobile: normalizedMobile })) {
        throw new ApiError(
            409,
            "DUPLICATE_ACCOUNT",
            "An account with this mobile number already exists."
        );
    }

    const uniqueCategoryIds = Array.from(
        new Set(data.serviceCategoryIds.map((id) => id.trim()).filter(Boolean))
    );
    const activeCatalogue =
        ServiceCategoryModel.db.readyState === 1
            ? await categoryService.getActiveCatalogue()
            : INITIAL_SERVICE_CATALOGUE.filter((c) => c.active !== false).map((c) => ({
                  id: c.categoryId,
                  name: c.name,
              }));
    const catalogueById = new Map(activeCatalogue.map((cat) => [cat.id, cat]));
    const selectedCategories = uniqueCategoryIds
        .map((id) => catalogueById.get(id))
        .filter((cat): cat is { id: string; name: string } => Boolean(cat));

    if (selectedCategories.length !== uniqueCategoryIds.length || selectedCategories.length === 0) {
        throw new ApiError(
            400,
            "INVALID_SERVICE_CATEGORIES",
            "One or more selected service categories are invalid or inactive."
        );
    }

    const selectedNames = selectedCategories.map((cat) => cat.name);
    const resolvedMainCategory =
        data.mainCategory && selectedNames.includes(data.mainCategory)
            ? data.mainCategory
            : selectedNames[0];
    const resolvedAdditionalCategories = selectedNames.filter(
        (name) => name !== resolvedMainCategory
    );

    const hasCoordinates = isValidLatLng(data.latitude, data.longitude);
    if ((data.latitude !== undefined || data.longitude !== undefined) && !hasCoordinates) {
        throw new ApiError(
            400,
            "INVALID_COORDINATES",
            "Please select a valid working location on the map."
        );
    }

    const files = (req.files || {}) as FilesMap;
    if (!files.profilePhoto?.[0] || !files.identityDocument?.[0]) {
        throw new ApiError(
            400,
            "DOCUMENTS_REQUIRED",
            "A profile photo and identity document are required."
        );
    }

    await claimChallenge(data.challengeId, data.email);
    try {
        const [photo, identityDocument, certificate] = await Promise.all([
            uploadOptional(files.profilePhoto[0], CLOUDINARY_FOLDERS.AVATARS),
            uploadOptional(
                files.identityDocument[0],
                CLOUDINARY_FOLDERS.KYC_DOCUMENTS,
                true
            ),
            uploadOptional(
                files.professionalCertificate?.[0],
                CLOUDINARY_FOLDERS.KYC_DOCUMENTS,
                true
            ),
        ]);
        const user = await UserModel.create({
            email: normalizedEmail,
            normalizedEmail,
            fullName: data.organizationName,
            mobile: normalizedMobile,
            role: "provider",
            status: "pending",
            accountStatus: "pending",
            approvalStatus: "pending",
            emailVerified: true,
            registrationReceiptPending: true,
            emailVerifiedAt: new Date(),
            phoneVerified: false,
            profilePhoto: photo ? toAsset(photo) : undefined,
            location: {
                address: data.address,
                state: data.state,
                district: data.district,
                city: data.city,
                pinCode: data.pinCode,
                ...(data.postOffice ? { postOffice: data.postOffice } : {}),
                ...(data.block ? { block: data.block } : {}),
                ...(data.division ? { division: data.division } : {}),
                ...(data.region ? { region: data.region } : {}),
                ...(hasCoordinates
                    ? { latitude: data.latitude, longitude: data.longitude }
                    : {}),
            },
            providerProfile: {
                organizationName: data.organizationName,
                authorizedContactPerson: data.authorizedContactPerson,
                serviceCategoryIds: uniqueCategoryIds,
                mainCategory: resolvedMainCategory,
                additionalCategories: resolvedAdditionalCategories,
                skills: data.skills,
                skillCapabilities: data.skills.map((skill) => ({
                    skill,
                    category: resolvedMainCategory,
                    verificationStatus: "PENDING_VERIFICATION",
                    updatedAt: new Date(),
                })),
                capabilitiesUpdatedAt: new Date(),
                yearsExperience: data.yearsExperience,
                serviceArea: data.serviceArea,
                ...(data.workingAddress ? { workingAddress: data.workingAddress } : {}),
                ...(data.workingPlaceId ? { workingPlaceId: data.workingPlaceId } : {}),
                ...(typeof data.travelRadiusKm === "number"
                    ? { travelRadiusKm: data.travelRadiusKm }
                    : {}),
                ...(hasCoordinates
                    ? {
                          workingLocationUpdatedAt: new Date(),
                          coordinates: {
                              type: "Point",
                              coordinates: [data.longitude!, data.latitude!],
                          },
                      }
                    : {}),
                workingStart: data.workingStart,
                workingEnd: data.workingEnd,
                expectedCharges: data.expectedCharges,
                availability: data.availability,
                isAvailable: true,
                identityDocumentType: data.identityDocumentType,
                identityDocument: identityDocument
                    ? toAsset(identityDocument)
                    : undefined,
                professionalCertificate: certificate
                    ? toAsset(certificate)
                    : undefined,
                panLast4: data.panNumber?.slice(-4) || undefined,
                bankAccountName: data.bankAccountName || undefined,
                bankAccountLast4: data.bankAccountNumber?.slice(-4) || undefined,
                bankIfsc: data.bankIfsc || undefined,
                kycStatus: "pending",
                kycSubmittedAt: new Date(),
            },
        });

        try {
            await ProviderNotificationModel.create({
                recipientId: user._id,
                type: "KYC",
                title: "KYC Verification Pending",
                message:
                    "Your service provider profile and identity documents have been submitted for verification.",
                link: "/provider/kyc",
                read: false,
            });
        } catch {
            // Optional notification initialization
        }

        await queueAccountEmail(user, "receipt").catch(() => {
            console.error("[EmailService] Registration receipt will be retried.");
        });
        res.status(201).json({
            success: true,
            message:
                "Your NEXORA service provider registration has been submitted successfully. Your account is pending verification and approval.",
            data: { user: toSafeUser(user) },
        });
    } catch (error) {
        await releaseRegistrationChallenge(data.challengeId);
        throw error;
    }
}

function resolveRoleLegalPolicies(
    rolePolicies: Partial<RoleLegalPolicies> | undefined,
    defaults: RoleLegalPolicies
) {
    return {
        termsAndConditions: Array.isArray(rolePolicies?.termsAndConditions)
            ? rolePolicies.termsAndConditions
            : [...defaults.termsAndConditions],
        privacyPolicy: Array.isArray(rolePolicies?.privacyPolicy)
            ? rolePolicies.privacyPolicy
            : [...defaults.privacyPolicy],
        updatedAt: rolePolicies?.updatedAt ?? null,
    };
}

export async function getRegistrationLegalPolicies(
    _req: Request,
    res: Response
): Promise<void> {
    const prefs = await getPlatformPreferences();
    res.status(200).json({
        success: true,
        data: {
            customer: resolveRoleLegalPolicies(
                prefs.legalPolicies?.customer,
                DEFAULT_LEGAL_POLICIES.customer
            ),
            provider: resolveRoleLegalPolicies(
                prefs.legalPolicies?.provider,
                DEFAULT_LEGAL_POLICIES.provider
            ),
        },
    });
}
