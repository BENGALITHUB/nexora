import { describe, expect, it, vi, beforeEach } from "vitest";
import { registerCustomer, registerProvider } from "./registration.controller.js";
import { UserModel, resolveProviderDisplayName } from "../users/user.model.js";
import { OtpChallengeModel } from "./otpChallenge.model.js";
import { SavedAddressModel } from "../customers/customer.model.js";
import { ProviderNotificationModel } from "../providers/provider.model.js";
import { otpService } from "./otp.service.js";
import { verifyOtp, sendOtp } from "./auth.controller.js";
import * as rateLimitService from "./rateLimit.service.js";
import * as emailService from "../../services/email/email.service.js";

describe("Registration Workflows and Mandatory Email Verification", () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        vi.spyOn(emailService, "queueAccountEmail").mockResolvedValue(undefined);
    });

    const validCustomerInput = {
        challengeId: "11111111-1111-4111-8111-111111111111",
        fullName: "Aarav Sharma",
        email: "aarav.sharma@example.com",
        mobile: "9876543210",
        address: "Flat 4B, Greenfield Heights, Park Street",
        state: "West Bengal",
        district: "Kolkata",
        city: "Kolkata",
        pinCode: "700016",
        termsAccepted: true,
        privacyAcknowledged: true,
    };

    const validProviderInput = {
        challengeId: "22222222-2222-4222-8222-222222222222",
        organizationName: "ABC Home Services",
        authorizedContactPerson: "Biswajit Roy",
        email: "biswajit.roy@example.com",
        mobile: "9832145678",
        address: "Station Road, Ward 7, College Para",
        state: "West Bengal",
        district: "Cooch Behar",
        city: "Dinhata",
        pinCode: "736135",
        workingAddress: "Station Road, Dinhata, West Bengal",
        latitude: 26.1336,
        longitude: 89.4694,
        travelRadiusKm: 15,
        serviceCategoryIds: ["cat-electrician", "cat-plumber"],
        skills: ["Wiring", "Inverter Repair"],
        yearsExperience: 5,
        serviceArea: "Dinhata Subdivision",
        workingStart: "09:00",
        workingEnd: "19:00",
        expectedCharges: 400,
        availability: "available",
        identityDocumentType: "Aadhaar Card",
        panNumber: "ABCDE1234F",
        bankAccountName: "Biswajit Roy",
        bankAccountNumber: "123456789012",
        bankIfsc: "SBIN0001234",
        termsAccepted: true,
        kycConsent: true,
    };

    describe("Customer Registration", () => {
        it("fails customer registration when email verification proof (challengeId) is missing or unverified", async () => {
            vi.spyOn(UserModel, "exists").mockResolvedValue(null as never);
            vi.spyOn(OtpChallengeModel, "updateOne").mockResolvedValue({
                modifiedCount: 0,
            } as never);

            const req = {
                body: { data: validCustomerInput },
                files: {},
            };
            const res = {
                status: vi.fn().mockReturnThis(),
                json: vi.fn().mockReturnThis(),
            };

            await expect(
                registerCustomer(req as never, res as never)
            ).rejects.toMatchObject({
                statusCode: 409,
                code: "REGISTRATION_VERIFICATION_REQUIRED",
            });
        });

        it("succeeds with valid customer registration and persists User and Customer profile", async () => {
            vi.spyOn(UserModel, "exists").mockResolvedValue(null as never);
            vi.spyOn(OtpChallengeModel, "updateOne").mockResolvedValue({
                modifiedCount: 1,
            } as never);

            const mockCreatedUser = {
                id: "user_cust_123",
                _id: "user_cust_123",
                email: "aarav.sharma@example.com",
                normalizedEmail: "aarav.sharma@example.com",
                fullName: "Aarav Sharma",
                mobile: "9876543210",
                role: "customer",
                status: "active",
                accountStatus: "active",
                approvalStatus: "approved",
                activationSource: "automatic",
                emailVerified: true,
                emailVerifiedAt: new Date(),
                phoneVerified: false,
            };

            vi.spyOn(UserModel, "create").mockResolvedValue(mockCreatedUser as never);
            const savedAddressCreate = vi
                .spyOn(SavedAddressModel, "create")
                .mockResolvedValue({} as never);
            vi.spyOn(emailService, "sendAccountActivation").mockResolvedValue(true);

            const req = {
                body: { data: validCustomerInput },
                files: {},
            };
            const res = {
                status: vi.fn().mockReturnThis(),
                json: vi.fn().mockReturnThis(),
            };

            await registerCustomer(req as never, res as never);
            expect(emailService.sendAccountActivation).toHaveBeenCalledOnce();
            expect(emailService.sendAccountActivation).toHaveBeenCalledWith(
                expect.objectContaining({ role: "customer" })
            );

            expect(res.status).toHaveBeenCalledWith(201);
            expect(res.json).toHaveBeenCalledWith(
                expect.objectContaining({
                    success: true,
                    message: expect.stringContaining("account is active"),
                    data: expect.objectContaining({
                        activated: true,
                        emailSent: true,
                        user: expect.objectContaining({
                            email: "aarav.sharma@example.com",
                            role: "customer",
                            status: "active",
                            emailVerified: true,
                        }),
                    }),
                })
            );
            expect(savedAddressCreate).toHaveBeenCalledWith(
                expect.objectContaining({
                    customerId: "user_cust_123",
                    city: "Kolkata",
                    pinCode: "700016",
                    isDefault: true,
                })
            );
        });

        it("persists optional postal fields (postOffice, block, division, region) in user location when provided", async () => {
            vi.spyOn(UserModel, "exists").mockResolvedValue(null as never);
            vi.spyOn(OtpChallengeModel, "updateOne").mockResolvedValue({
                modifiedCount: 1,
            } as never);

            const userCreate = vi
                .spyOn(UserModel, "create")
                .mockResolvedValue({
                    id: "user_cust_456",
                    _id: "user_cust_456",
                    email: "aarav.sharma@example.com",
                    normalizedEmail: "aarav.sharma@example.com",
                    fullName: "Aarav Sharma",
                    mobile: "9876543210",
                    role: "customer",
                    status: "pending",
                    accountStatus: "pending",
                    approvalStatus: "pending",
                    emailVerified: true,
                    emailVerifiedAt: new Date(),
                    phoneVerified: false,
                } as never);
            vi.spyOn(SavedAddressModel, "create").mockResolvedValue({} as never);

            const req = {
                body: {
                    data: {
                        ...validCustomerInput,
                        pinCode: "700001",
                        postOffice: "Council House Street",
                        block: "Kolkata",
                        division: "Kolkata Central",
                        region: "Calcutta",
                    },
                },
                files: {},
            };
            const res = {
                status: vi.fn().mockReturnThis(),
                json: vi.fn().mockReturnThis(),
            };

            await registerCustomer(req as never, res as never);
            expect(res.status).toHaveBeenCalledWith(201);
            expect(userCreate).toHaveBeenCalledWith(
                expect.objectContaining({
                    location: expect.objectContaining({
                        pinCode: "700001",
                        postOffice: "Council House Street",
                        block: "Kolkata",
                        division: "Kolkata Central",
                        region: "Calcutta",
                    }),
                })
            );
        });

        it("blocks duplicate email registration safely", async () => {
            vi.spyOn(UserModel, "exists").mockImplementation((query: any) => {
                if (query.email) return Promise.resolve({ _id: "existing_user" }) as never;
                return Promise.resolve(null) as never;
            });

            const req = {
                body: { data: validCustomerInput },
                files: {},
            };
            const res = {
                status: vi.fn().mockReturnThis(),
                json: vi.fn().mockReturnThis(),
            };

            await expect(
                registerCustomer(req as never, res as never)
            ).rejects.toMatchObject({
                statusCode: 409,
                code: "DUPLICATE_ACCOUNT",
                message: "An account with this email already exists.",
            });
        });

        it("blocks duplicate mobile number registration safely", async () => {
            vi.spyOn(UserModel, "exists").mockImplementation((query: any) => {
                if (query.mobile) return Promise.resolve({ _id: "existing_user" }) as never;
                return Promise.resolve(null) as never;
            });

            const req = {
                body: { data: validCustomerInput },
                files: {},
            };
            const res = {
                status: vi.fn().mockReturnThis(),
                json: vi.fn().mockReturnThis(),
            };

            await expect(
                registerCustomer(req as never, res as never)
            ).rejects.toMatchObject({
                statusCode: 409,
                code: "DUPLICATE_ACCOUNT",
                message: "An account with this mobile number already exists.",
            });
        });
    });

    describe("Provider Registration", () => {
        const dummyFile = {
            buffer: Buffer.from("dummy-file-content"),
            originalname: "doc.jpg",
            mimetype: "image/jpeg",
        } as Express.Multer.File;

        it("fails provider registration without required documents", async () => {
            vi.spyOn(UserModel, "exists").mockResolvedValue(null as never);

            const req = {
                body: { data: validProviderInput },
                files: {}, // missing files
            };
            const res = {
                status: vi.fn().mockReturnThis(),
                json: vi.fn().mockReturnThis(),
            };

            await expect(
                registerProvider(req as never, res as never)
            ).rejects.toMatchObject({
                statusCode: 400,
                code: "DOCUMENTS_REQUIRED",
            });
        });

        it("fails provider registration when challenge proof is expired or unverified", async () => {
            vi.spyOn(UserModel, "exists").mockResolvedValue(null as never);
            vi.spyOn(OtpChallengeModel, "updateOne").mockResolvedValue({
                modifiedCount: 0,
            } as never);

            const req = {
                body: { data: validProviderInput },
                files: {
                    profilePhoto: [dummyFile],
                    identityDocument: [dummyFile],
                },
            };
            const res = {
                status: vi.fn().mockReturnThis(),
                json: vi.fn().mockReturnThis(),
            };

            await expect(
                registerProvider(req as never, res as never)
            ).rejects.toMatchObject({
                statusCode: 409,
                code: "REGISTRATION_VERIFICATION_REQUIRED",
            });
        });

        it("succeeds with valid provider registration, sets status to pending (NOT active or verified)", async () => {
            vi.spyOn(UserModel, "exists").mockResolvedValue(null as never);
            vi.spyOn(OtpChallengeModel, "updateOne").mockResolvedValue({
                modifiedCount: 1,
            } as never);

            let createdPayload: any = null;
            vi.spyOn(UserModel, "create").mockImplementation((payload: any) => {
                createdPayload = payload;
                return Promise.resolve({
                    id: "user_prov_456",
                    _id: "user_prov_456",
                    ...payload,
                }) as never;
            });
            const notifCreate = vi
                .spyOn(ProviderNotificationModel, "create")
                .mockResolvedValue({} as never);

            const req = {
                body: { data: validProviderInput },
                files: {
                    profilePhoto: [dummyFile],
                    identityDocument: [dummyFile],
                },
            };
            const res = {
                status: vi.fn().mockReturnThis(),
                json: vi.fn().mockReturnThis(),
            };

            await registerProvider(req as never, res as never);
            expect(emailService.queueAccountEmail).toHaveBeenCalledOnce();
            expect(emailService.queueAccountEmail).toHaveBeenCalledWith(
                expect.objectContaining({ role: "provider" }),
                "receipt"
            );

            expect(res.status).toHaveBeenCalledWith(201);
            expect(res.json).toHaveBeenCalledWith(
                expect.objectContaining({
                    success: true,
                    message:
                        "Your NEXORA service provider registration has been submitted successfully. Your account is pending verification and approval.",
                    data: {
                        user: expect.objectContaining({
                            email: "biswajit.roy@example.com",
                            role: "provider",
                            status: "pending",
                            emailVerified: true,
                        }),
                    },
                })
            );

            // Verify provider lifecycle status is strictly pending, kycStatus is pending, and organization fields persist
            expect(createdPayload.role).toBe("provider");
            expect(createdPayload.fullName).toBe("ABC Home Services");
            expect(createdPayload.status).toBe("pending");
            expect(createdPayload.providerProfile.organizationName).toBe("ABC Home Services");
            expect(createdPayload.providerProfile.authorizedContactPerson).toBe("Biswajit Roy");
            expect(createdPayload.providerProfile.serviceCategoryIds).toEqual([
                "cat-electrician",
                "cat-plumber",
            ]);
            expect(createdPayload.providerProfile.mainCategory).toBe("Electrician");
            expect(createdPayload.providerProfile.additionalCategories).toEqual(["Plumber"]);
            expect(createdPayload.providerProfile.travelRadiusKm).toBe(15);
            expect(createdPayload.providerProfile.coordinates).toEqual({
                type: "Point",
                coordinates: [89.4694, 26.1336],
            });
            expect(createdPayload.providerProfile.kycStatus).toBe("pending");
            expect(notifCreate).toHaveBeenCalledWith(
                expect.objectContaining({
                    recipientId: "user_prov_456",
                    type: "KYC",
                })
            );
        });

        it("rejects provider registration when organizationName or authorizedContactPerson is missing", async () => {
            const reqNoOrg = {
                body: {
                    data: {
                        ...validProviderInput,
                        organizationName: "",
                    },
                },
                files: {
                    profilePhoto: [dummyFile],
                    identityDocument: [dummyFile],
                },
            };
            const reqNoContact = {
                body: {
                    data: {
                        ...validProviderInput,
                        authorizedContactPerson: "",
                    },
                },
                files: {
                    profilePhoto: [dummyFile],
                    identityDocument: [dummyFile],
                },
            };
            const res = {
                status: vi.fn().mockReturnThis(),
                json: vi.fn().mockReturnThis(),
            };

            await expect(
                registerProvider(reqNoOrg as never, res as never)
            ).rejects.toMatchObject({ statusCode: 400 });

            await expect(
                registerProvider(reqNoContact as never, res as never)
            ).rejects.toMatchObject({ statusCode: 400 });
        });

        it("rejects provider registration with invalid serviceCategoryIds", async () => {
            vi.spyOn(UserModel, "exists").mockResolvedValue(null as never);
            const req = {
                body: {
                    data: {
                        ...validProviderInput,
                        serviceCategoryIds: ["cat-nonexistent"],
                    },
                },
                files: {
                    profilePhoto: [dummyFile],
                    identityDocument: [dummyFile],
                },
            };
            const res = {
                status: vi.fn().mockReturnThis(),
                json: vi.fn().mockReturnThis(),
            };

            await expect(
                registerProvider(req as never, res as never)
            ).rejects.toMatchObject({
                statusCode: 400,
                code: "INVALID_SERVICE_CATEGORIES",
            });
        });

        it("resolves legacy provider display name safely without fabricating organizationName", () => {
            expect(
                resolveProviderDisplayName({
                    role: "provider",
                    fullName: "Legacy Individual Name",
                    providerProfile: {},
                })
            ).toBe("Legacy Individual Name");

            expect(
                resolveProviderDisplayName({
                    role: "provider",
                    fullName: "Legacy Individual Name",
                    providerProfile: { organizationName: "ABC Home Services" },
                })
            ).toBe("ABC Home Services");
        });

        it("rejects client attempts to forge role as admin or auto-approve status", async () => {
            vi.spyOn(UserModel, "exists").mockResolvedValue(null as never);
            vi.spyOn(OtpChallengeModel, "updateOne").mockResolvedValue({
                modifiedCount: 1,
            } as never);

            let createdPayload: any = null;
            vi.spyOn(UserModel, "create").mockImplementation((payload: any) => {
                createdPayload = payload;
                return Promise.resolve({
                    id: "user_prov_789",
                    _id: "user_prov_789",
                    ...payload,
                }) as never;
            });
            vi.spyOn(ProviderNotificationModel, "create").mockResolvedValue({} as never);

            // Attacker attempts to pass role: 'admin' and status: 'active'
            const forgedInput = {
                ...validProviderInput,
                role: "admin",
                status: "active",
                kycStatus: "verified",
            };

            const req = {
                body: { data: forgedInput },
                files: {
                    profilePhoto: [dummyFile],
                    identityDocument: [dummyFile],
                },
            };
            const res = {
                status: vi.fn().mockReturnThis(),
                json: vi.fn().mockReturnThis(),
            };

            await registerProvider(req as never, res as never);

            // Server-assigned role must remain provider and status must remain pending!
            expect(createdPayload.role).toBe("provider");
            expect(createdPayload.status).toBe("pending");
            expect(createdPayload.providerProfile.kycStatus).toBe("pending");
        });
    });

    describe("OTP Purpose and Challenge Security", () => {
        it("rejects login verification when challenge purpose is registration", async () => {
            vi.spyOn(otpService, "verify").mockRejectedValue({
                statusCode: 400,
                code: "INVALID_OTP",
                message: "The verification code is not valid.",
            });

            const req = {
                body: {
                    email: "test@example.com",
                    purpose: "login",
                    challengeId: "11111111-1111-4111-8111-111111111111",
                    otp: "123456",
                },
                ip: "127.0.0.1",
            };
            const res = {
                status: vi.fn().mockReturnThis(),
                json: vi.fn().mockReturnThis(),
            };

            await expect(verifyOtp(req as never, res as never)).rejects.toMatchObject({
                statusCode: 400,
                code: "OTP_LOGIN_DISABLED",
            });
        });

        it("sendOtp for registration checks if account already exists", async () => {
            vi.spyOn(rateLimitService, "consumeSharedRateLimit").mockResolvedValue();
            vi.spyOn(UserModel, "exists").mockResolvedValue({ _id: "existing_id" } as never);

            const req = {
                body: {
                    email: "existing@example.com",
                    purpose: "registration",
                },
                ip: "127.0.0.1",
            };
            const res = {
                status: vi.fn().mockReturnThis(),
                json: vi.fn().mockReturnThis(),
            };

            await expect(sendOtp(req as never, res as never)).rejects.toMatchObject({
                statusCode: 409,
                code: "DUPLICATE_ACCOUNT",
                message: "An account with this email already exists.",
            });
        });
    });
});
