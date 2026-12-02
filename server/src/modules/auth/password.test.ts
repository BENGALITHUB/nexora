import { createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { UserModel } from "../users/user.model.js";
import { AuthSessionModel } from "./authSession.model.js";
import {
    passwordLogin,
    requestPasswordLink,
    changePassword,
} from "./password.controller.js";
import {
    consumePasswordLink,
    preparePasswordLink,
} from "./passwordLink.service.js";
import { passwordLinkSchema } from "./passwordPolicy.js";
import {
    ACCESS_COOKIE,
    authenticateAccess,
    createAuthSession,
    CSRF_COOKIE,
    REFRESH_COOKIE,
    refreshAuthSession,
} from "./session.service.js";
import * as rateLimits from "./rateLimit.service.js";
import * as email from "../../services/email/email.service.js";

// These tests execute the production bcrypt cost on the test worker.
vi.setConfig({ testTimeout: 20_000 });

const password = "Apricot kettle 53";
const updatedPassword = "Forest echo lantern 72";
const emailAddress = "customer@example.com";
const terms = { email: emailAddress, password };
const request = (body: object) => ({
    body,
    socket: {},
    get: () => undefined,
    ip: "127.0.0.1",
});
const response = () => ({
    status: vi.fn().mockReturnThis(),
    json: vi.fn(),
    cookie: vi.fn(),
});
const digest = (value: string) =>
    createHash("sha256").update(value).digest("hex");
const account = new UserModel({
    email: emailAddress,
    fullName: "Test Customer",
    role: "customer",
    status: "active",
    accountStatus: "active",
    approvalStatus: "approved",
    emailVerified: true,
});
const accountWithPassword = {
    ...account.toObject(),
    id: account.id,
    passwordHash: bcrypt.hashSync(password, 4),
    passwordVersion: "v1",
};

beforeEach(() => {
    vi.spyOn(rateLimits, "consumeSharedRateLimit").mockResolvedValue(undefined);
});
afterEach(() => vi.restoreAllMocks());

describe("password login", () => {
    it("uses the stored password and backend role to issue a signed session", async () => {
        const provider = {
            ...accountWithPassword,
            role: "provider",
            providerProfile: { kycStatus: "verified" },
        };
        vi.spyOn(UserModel, "findOne").mockReturnValue({
            select: vi.fn().mockResolvedValue(provider),
        } as never);
        vi.spyOn(UserModel, "findOneAndUpdate").mockReturnValue({
            select: vi.fn().mockResolvedValue(provider),
        } as never);
        const session = vi
            .spyOn(AuthSessionModel, "create")
            .mockResolvedValue({} as never);
        vi.spyOn(AuthSessionModel, "updateMany").mockResolvedValue({
            modifiedCount: 1,
        } as never);
        const res = response();
        await passwordLogin(
            request({ ...terms, role: "customer" }) as never,
            res as never
        );
        expect(session).toHaveBeenCalledWith(
            expect.objectContaining({ passwordVersion: "v1" })
        );
        expect(res.cookie).toHaveBeenCalledWith(
            ACCESS_COOKIE,
            expect.any(String),
            expect.objectContaining({ httpOnly: true, signed: true })
        );
        expect(res.json).toHaveBeenCalledWith({
            success: true,
            data: { user: expect.objectContaining({ role: "provider" }) },
        });
        expect(res.json.mock.calls[0]![0].data.user).not.toHaveProperty(
            "passwordHash"
        );
    });

    it.each([
        ["incorrect password", accountWithPassword, "wrong password"],
        [
            "pending",
            { ...accountWithPassword, approvalStatus: "pending" },
            password,
        ],
        [
            "under review",
            { ...accountWithPassword, approvalStatus: "under_review" },
            password,
        ],
        ["rejected", { ...accountWithPassword, status: "rejected" }, password],
        [
            "unverified KYC",
            {
                ...accountWithPassword,
                role: "provider",
                providerProfile: { kycStatus: "pending" },
            },
            password,
        ],
        [
            "missing password",
            { ...accountWithPassword, passwordHash: undefined },
            password,
        ],
        ["unknown account", null, password],
    ] as const)(
        "returns generic credentials failure for %s",
        async (_label, user, entered) => {
            vi.spyOn(UserModel, "findOne").mockReturnValue({
                select: vi.fn().mockResolvedValue(user),
            } as never);
            const res = response();
            await expect(
                passwordLogin(
                    request({
                        email: emailAddress,
                        password: entered,
                    }) as never,
                    res as never
                )
            ).rejects.toMatchObject({
                statusCode: 401,
                code: "AUTHENTICATION_FAILED",
            });
            expect(res.cookie).not.toHaveBeenCalled();
        }
    );
});

describe("password setup and reset", () => {
    it.each(["setup", "reset"] as const)(
        "stores the hash, binds %s tokens to their purpose, and consumes them atomically",
        async (purpose) => {
            const update = vi
                .spyOn(UserModel, "updateOne")
                .mockResolvedValueOnce({ matchedCount: 1 } as never)
                .mockResolvedValueOnce({ modifiedCount: 1 } as never)
                .mockResolvedValueOnce({ modifiedCount: 0 } as never);
            vi.spyOn(UserModel, "exists").mockResolvedValue({
                _id: account._id,
            } as never);
            const url = new URL(
                (await preparePasswordLink(
                    account._id,
                    emailAddress,
                    "outbox-nonce",
                    new Date(),
                    purpose
                ))!
            );
            const token = new URLSearchParams(url.hash.slice(1)).get("token")!;
            expect(url.pathname).toBe(
                purpose === "setup" ? "/set-password" : "/reset-password"
            );
            expect(update.mock.calls[0]?.[1]).toMatchObject({
                $set: {
                    passwordLinkHash: digest(token),
                    passwordLinkPurpose: purpose,
                },
            });
            expect(JSON.stringify(update.mock.calls[0])).not.toContain(token);

            await consumePasswordLink(token, password, purpose);
            expect(update.mock.calls[1]?.[0]).toMatchObject({
                passwordLinkPurpose: purpose,
                passwordLinkHash: digest(token),
                passwordLinkExpiresAt: { $gt: expect.any(Date) },
            });
            const write = update.mock.calls[1]?.[1] as {
                $set: { passwordHash: string };
            };
            expect(
                await bcrypt.compare(password, write.$set.passwordHash)
            ).toBe(true);
            expect(write).toMatchObject({
                $set: {
                    passwordSetupCompleted: true,
                    passwordChangedAt: expect.any(Date),
                    passwordVersion: expect.any(String),
                },
                $unset: { passwordLinkHash: 1 },
            });
            await expect(
                consumePasswordLink(token, password, purpose)
            ).rejects.toMatchObject({ code: "INVALID_PASSWORD_LINK" });
        }
    );

    it("rejects expired or consumed links before computing a password hash", async () => {
        const exists = vi.spyOn(UserModel, "exists").mockResolvedValue(null);
        const hash = vi.spyOn(bcrypt, "hash");
        await expect(
            consumePasswordLink("f".repeat(64), password, "setup")
        ).rejects.toMatchObject({ code: "INVALID_PASSWORD_LINK" });
        expect(exists).toHaveBeenCalledWith(
            expect.objectContaining({
                passwordLinkExpiresAt: { $gt: expect.any(Date) },
            })
        );
        expect(hash).not.toHaveBeenCalled();
        expect(
            passwordLinkSchema.safeParse({
                token: "f".repeat(64),
                password: "🔑".repeat(19),
            }).success
        ).toBe(false);
    });

    it("returns the same recovery response for unknown, legacy, and password-enabled accounts", async () => {
        const queue = vi
            .spyOn(email, "queueAccountEmail")
            .mockResolvedValue(undefined);
        const find = vi.spyOn(UserModel, "findOne");
        const replies = [];
        for (const user of [null, account, accountWithPassword]) {
            find.mockReturnValueOnce({
                select: vi.fn().mockResolvedValue(user),
            } as never);
            const res = response();
            await requestPasswordLink(
                request({ email: emailAddress }) as never,
                res as never
            );
            expect(res.status).toHaveBeenCalledWith(202);
            replies.push(res.json.mock.calls[0]);
        }
        expect(replies[0]).toEqual(replies[1]);
        expect(replies[1]).toEqual(replies[2]);
        expect(queue).toHaveBeenCalledTimes(2);
        expect(queue).toHaveBeenNthCalledWith(1, account, "setup");
        expect(queue).toHaveBeenNthCalledWith(2, accountWithPassword, "reset");
    });
});

describe("password changes and sessions", () => {
    it("requires the current password and rotates the browser session on success", async () => {
        vi.spyOn(UserModel, "findOne").mockReturnValue({
            select: vi.fn().mockResolvedValue(accountWithPassword),
        } as never);
        const updated = { ...accountWithPassword, passwordVersion: "v2" };
        const update = vi.spyOn(UserModel, "findOneAndUpdate").mockReturnValue({
            select: vi.fn().mockResolvedValue(updated),
        } as never);
        const session = vi
            .spyOn(AuthSessionModel, "create")
            .mockResolvedValue({} as never);
        vi.spyOn(AuthSessionModel, "updateMany").mockResolvedValue({
            modifiedCount: 1,
        } as never);
        const csrf = "test-csrf";
        const req = {
            ...request({ currentPassword: "wrong", password: updatedPassword }),
            auth: {
                user: accountWithPassword,
                session: { csrfTokenHash: digest(csrf), passwordVersion: "v1" },
            },
            cookies: { [CSRF_COOKIE]: csrf },
            get: (header: string) =>
                header === "x-csrf-token" ? csrf : undefined,
        };
        await expect(
            changePassword(req as never, response() as never)
        ).rejects.toMatchObject({ code: "CURRENT_PASSWORD_INVALID" });
        expect(update).not.toHaveBeenCalled();
        req.body = { currentPassword: password, password: updatedPassword };
        const res = response();
        await changePassword(req as never, res as never);
        expect(update.mock.calls[0]?.[0]).toMatchObject({
            passwordVersion: "v1",
        });
        const write = update.mock.calls[0]?.[1] as {
            $set: { passwordHash: string };
        };
        expect(
            await bcrypt.compare(updatedPassword, write.$set.passwordHash)
        ).toBe(true);
        expect(session).toHaveBeenCalledWith(
            expect.objectContaining({ passwordVersion: "v2" })
        );
        expect(res.json).toHaveBeenCalledWith({
            success: true,
            data: { user: expect.objectContaining({ mustChangePassword: false }) },
        });
    });

    it("allows a legacy authorized session, then blocks access and refresh after a credential change or loss of approval", async () => {
        const create = vi
            .spyOn(AuthSessionModel, "create")
            .mockResolvedValue({} as never);
        const res = response();
        await createAuthSession(account, request({}) as never, res as never);
        const cookies = Object.fromEntries(
            res.cookie.mock.calls.map(([key, value]) => [key, value])
        );
        const req = {
            signedCookies: {
                [ACCESS_COOKIE]: cookies[ACCESS_COOKIE],
                [REFRESH_COOKIE]: cookies[REFRESH_COOKIE],
            },
            cookies: { [CSRF_COOKIE]: cookies[CSRF_COOKIE] },
            get: () => cookies[CSRF_COOKIE],
        };
        const session = create.mock.calls[0]![0];
        vi.spyOn(AuthSessionModel, "findOne").mockReturnValue({
            select: vi.fn().mockResolvedValue(session),
        } as never);
        const lookup = vi.spyOn(UserModel, "findById");
        lookup.mockReturnValue({
            select: vi.fn().mockResolvedValue(account),
        } as never);
        await expect(authenticateAccess(req as never)).resolves.toMatchObject({
            user: account,
        });
        lookup.mockReturnValue({
            select: vi.fn().mockResolvedValue(accountWithPassword),
        } as never);
        await expect(authenticateAccess(req as never)).rejects.toMatchObject({
            code: "SESSION_EXPIRED",
        });
        await expect(
            refreshAuthSession(req as never, res as never)
        ).rejects.toMatchObject({ code: "SESSION_EXPIRED" });
        lookup.mockReturnValue({
            select: vi.fn().mockResolvedValue({
                ...accountWithPassword,
                approvalStatus: "pending",
            }),
        } as never);
        await expect(authenticateAccess(req as never)).rejects.toMatchObject({
            code: "ACCOUNT_NOT_APPROVED",
        });
    });
});
