import { createHash, randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import type { Types } from "mongoose";
import { env } from "../../config/environment.js";
import { ApiError } from "../../utils/apiError.js";
import {
    UserModel,
    type UserDocument,
    type UserFilter,
} from "../users/user.model.js";
import { createPrivateKey } from "./otp.crypto.js";
import { publicAccountFilter } from "./passwordPolicy.js";

export type PasswordLinkPurpose = "setup" | "reset";
export const bcryptCost = 12;
const noPassword = { $in: [null, ""] };

export function hasPassword(user: UserDocument): boolean {
    return Boolean(user.passwordHash) && user.passwordSetupCompleted !== false;
}

export function passwordState(purpose: PasswordLinkPurpose): UserFilter {
    return purpose === "setup"
        ? { passwordHash: noPassword, passwordSetupCompleted: { $ne: true } }
        : {
              passwordHash: { $type: "string", $ne: "" },
              passwordSetupCompleted: { $ne: false },
          };
}

function hashToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
}

// The outbox stores a random nonce. Derivation lets delivery retry the same
// link without persisting the bearer token or rendering it into the outbox.
export async function preparePasswordLink(
    userId: Types.ObjectId,
    email: string,
    nonce: string,
    issuedAt: Date,
    purpose: PasswordLinkPurpose
): Promise<string | null> {
    const token = createPrivateKey(
        `password-link:${purpose}:${userId}:${nonce}`
    );
    const hash = hashToken(token);
    const expiresAt = new Date(
        issuedAt.getTime() + (purpose === "setup" ? 24 : 1) * 3_600_000
    );
    if (expiresAt <= new Date()) return null;

    const result = await UserModel.updateOne(
        {
            _id: userId,
            email,
            ...publicAccountFilter,
            ...passwordState(purpose),
            $and: [
                {
                    $or: [
                        { passwordChangedAt: null },
                        { passwordChangedAt: { $lt: issuedAt } },
                    ],
                },
                {
                    $or: [
                        { passwordLinkIssuedAt: null },
                        { passwordLinkIssuedAt: { $lt: issuedAt } },
                        { passwordLinkHash: hash },
                    ],
                },
            ],
        },
        {
            $set: {
                passwordLinkHash: hash,
                passwordLinkPurpose: purpose,
                passwordLinkExpiresAt: expiresAt,
                passwordLinkIssuedAt: issuedAt,
            },
        }
    );
    if (!result.matchedCount) return null;

    const url = new URL(
        purpose === "setup" ? "/set-password" : "/reset-password",
        env.CLIENT_URL
    );
    url.hash = new URLSearchParams({ token }).toString();
    return url.toString();
}

export const clearPasswordLink = {
    passwordLinkHash: 1,
    passwordLinkPurpose: 1,
    passwordLinkExpiresAt: 1,
};

export function newPasswordFields(passwordHash: string) {
    return {
        passwordHash,
        passwordSetupCompleted: true,
        passwordChangedAt: new Date(),
        passwordVersion: randomUUID(),
    };
}

export async function consumePasswordLink(
    token: string,
    password: string,
    purpose: PasswordLinkPurpose
): Promise<void> {
    const filter = {
        ...publicAccountFilter,
        ...passwordState(purpose),
        passwordLinkHash: hashToken(token),
        passwordLinkPurpose: purpose,
    };
    const invalidLink = () =>
        new ApiError(
            400,
            "INVALID_PASSWORD_LINK",
            "This link is invalid or expired. Request a new link to continue."
        );
    if (
        !(await UserModel.exists({
            ...filter,
            passwordLinkExpiresAt: { $gt: new Date() },
        }))
    ) {
        throw invalidLink();
    }
    const passwordHash = await bcrypt.hash(password, bcryptCost);
    const result = await UserModel.updateOne(
        { ...filter, passwordLinkExpiresAt: { $gt: new Date() } },
        { $set: newPasswordFields(passwordHash), $unset: clearPasswordLink }
    );
    if (!result.modifiedCount) throw invalidLink();
}
