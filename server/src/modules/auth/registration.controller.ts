import type { Request, Response } from "express";
import { ApiError } from "../../utils/apiError.js";
import {
    normalizeEmail,
    normalizeIndianMobile,
} from "../../utils/normalization.js";
import {
    CLOUDINARY_FOLDERS,
    uploadBufferToCloudinary,
    type CloudinaryFileResult,
} from "../../utils/cloudinary.js";
import { UserModel, toSafeUser } from "../users/user.model.js";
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

function toAsset(result: CloudinaryFileResult) {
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
) {
    if (!file) return undefined;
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
    await claimChallenge(data.challengeId, data.email);
    try {
        const files = (req.files || {}) as FilesMap;
        const photo = await uploadOptional(
            files.profilePhoto?.[0],
            CLOUDINARY_FOLDERS.AVATARS
        );
        const user = await UserModel.create({
            email: normalizeEmail(data.email),
            fullName: data.fullName,
            mobile: normalizeIndianMobile(data.mobile),
            role: "customer",
            status: "active",
            emailVerified: true,
            phoneVerified: false,
            profilePhoto: photo ? toAsset(photo) : undefined,
            location: {
                address: data.address,
                state: data.state,
                district: data.district,
                city: data.city,
                pinCode: data.pinCode,
            },
        });
        res.status(201).json({
            success: true,
            message: "Customer account created successfully.",
            data: { user: toSafeUser(user) },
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
            email: normalizeEmail(data.email),
            fullName: data.fullName,
            mobile: normalizeIndianMobile(data.mobile),
            role: "provider",
            status: "pending",
            emailVerified: true,
            phoneVerified: false,
            profilePhoto: photo ? toAsset(photo) : undefined,
            location: {
                address: data.address,
                state: data.state,
                district: data.district,
                city: data.city,
                pinCode: data.pinCode,
            },
            providerProfile: {
                mainCategory: data.mainCategory,
                additionalCategories: data.additionalCategories,
                skills: data.skills,
                yearsExperience: data.yearsExperience,
                serviceArea: data.serviceArea,
                workingStart: data.workingStart,
                workingEnd: data.workingEnd,
                expectedCharges: data.expectedCharges,
                availability: data.availability,
                identityDocumentType: data.identityDocumentType,
                identityDocument: identityDocument
                    ? toAsset(identityDocument)
                    : undefined,
                professionalCertificate: certificate
                    ? toAsset(certificate)
                    : undefined,
                panLast4: data.panNumber.slice(-4) || undefined,
                bankAccountName: data.bankAccountName || undefined,
                bankAccountLast4: data.bankAccountNumber.slice(-4) || undefined,
                bankIfsc: data.bankIfsc || undefined,
                kycStatus: "pending",
            },
        });
        res.status(201).json({
            success: true,
            message:
                "Provider registration submitted for administrative review.",
            data: { user: toSafeUser(user) },
        });
    } catch (error) {
        await releaseRegistrationChallenge(data.challengeId);
        throw error;
    }
}
