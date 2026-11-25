import { afterEach, describe, expect, it, vi } from "vitest";
import { EmailNotificationModel } from "../../modules/admin/emailNotification.model.js";
import { UserModel } from "../../modules/users/user.model.js";
import {
    queueAccountEmail,
    retryPendingEmailOutbox,
    sendAccountActivation,
} from "./email.service.js";

const { sendMail } = vi.hoisted(() => ({ sendMail: vi.fn().mockResolvedValue({}) }));
vi.mock("nodemailer", () => ({
    default: { createTransport: () => ({ sendMail }) },
}));

const user = new UserModel({
    fullName: "Test & Customer",
    email: "customer@example.com",
    role: "customer",
    status: "active",
    accountStatus: "active",
    approvalStatus: "approved",
    emailVerified: true,
    approvedAt: new Date(),
});

function mockOutbox() {
    const docs = new Map<string, InstanceType<typeof EmailNotificationModel>>();
    const query = vi
        .spyOn(EmailNotificationModel, "findOneAndUpdate")
        .mockImplementation(
            (
                filter: { idempotencyKey?: string; _id?: unknown },
                update: { $setOnInsert?: object }
            ) => {
                if (filter.idempotencyKey) {
                    const key = filter.idempotencyKey;
                    if (!docs.has(key)) {
                        docs.set(
                            key,
                            new EmailNotificationModel({
                                ...update.$setOnInsert,
                                createdAt: new Date(),
                            })
                        );
                    }
                    return {
                        orFail: () => Promise.resolve(docs.get(key)),
                    } as never;
                }
                const doc = [...docs.values()].find((record) =>
                    record._id.equals(String(filter._id))
                );
                if (!doc || doc.lastAttemptAt)
                    return Promise.resolve(null) as never;
                doc.lastAttemptAt = new Date();
                doc.attempts++;
                return Promise.resolve(doc) as never;
            }
        );
    vi.spyOn(EmailNotificationModel, "updateOne").mockImplementation(
        (_filter, update) => {
            const doc = [...docs.values()].find((record) =>
                record._id.equals(String(_filter?._id))
            );
            if (doc && update && "$set" in update)
                doc.set(update.$set as object);
            return Promise.resolve({}) as never;
        }
    );
    vi.spyOn(EmailNotificationModel, "find").mockImplementation(
        () =>
            ({
                sort: () => ({
                    limit: () => Promise.resolve([...docs.values()]),
                }),
            }) as never
    );
    vi.spyOn(UserModel, "find").mockReturnValue({
        limit: () => Promise.resolve([]),
    } as never);
    return { docs, query };
}

afterEach(() => {
    vi.restoreAllMocks();
    sendMail.mockClear();
});

describe("account email outbox", () => {
    it("uses one outbox record and sends one registration receipt for duplicate scheduling", async () => {
        const { docs } = mockOutbox();
        vi.spyOn(UserModel, "updateOne").mockResolvedValue({
            modifiedCount: 1,
        } as never);
        await Promise.all([
            queueAccountEmail(user, "receipt"),
            queueAccountEmail(user, "receipt"),
        ]);
        expect(docs.size).toBe(1);
        await retryPendingEmailOutbox();
        await retryPendingEmailOutbox();
        expect(sendMail).toHaveBeenCalledOnce();
        expect(sendMail).toHaveBeenCalledWith(
            expect.objectContaining({
                to: user.email,
                subject: "NEXORA — Registration Successfully Received",
                text: expect.stringContaining(user.id),
                html: expect.stringContaining("awaiting Administrator approval"),
            })
        );
    });

    it("generates temporary credentials only at delivery and waits for verified provider KYC", async () => {
        const { docs } = mockOutbox();
        vi.spyOn(UserModel, "updateOne").mockResolvedValue({
            matchedCount: 1,
        } as never);
        const provider = new UserModel({
            ...user.toObject(),
            role: "provider",
            providerProfile: { kycStatus: "pending" },
        });
        expect(await sendAccountActivation(provider)).toBe(false);
        expect(docs.size).toBe(0);
        provider.providerProfile!.kycStatus = "verified";
        vi.spyOn(UserModel, "findOneAndUpdate").mockImplementation(
            (_filter: any, update: any) =>
                Promise.resolve(
                    new UserModel({
                        ...provider.toObject(),
                        passwordHash: update.$set.passwordHash,
                        mustChangePassword: true,
                    })
                ) as never
        );
        expect(await sendAccountActivation(provider)).toBe(true);
        expect(sendMail).toHaveBeenCalledOnce();
        expect(sendMail).toHaveBeenCalledWith(
            expect.objectContaining({
                subject:
                    "NEXORA — Account Approved & Your Login Credentials",
                text: expect.stringContaining("Temporary Password:"),
                html: expect.stringContaining(provider.email),
            })
        );
        const [mail] = docs.values();
        expect(mail?.bodyText).not.toContain("Temporary Password:");
        expect(mail?.bodyHtml).not.toContain("Temporary Password:");
    });

    it("sends a reset link for a queued password recovery", async () => {
        mockOutbox();
        vi.spyOn(UserModel, "updateOne").mockResolvedValue({
            matchedCount: 1,
        } as never);
        await queueAccountEmail(user, "reset");
        await retryPendingEmailOutbox();
        expect(sendMail).toHaveBeenCalledWith(
            expect.objectContaining({
                subject: "NEXORA — Reset Your Password",
                text: expect.stringMatching(
                    /\/reset-password#token=[a-f0-9]{64}/
                ),
            })
        );
    });
});
