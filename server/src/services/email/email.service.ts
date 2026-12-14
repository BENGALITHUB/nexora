import { randomInt, randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import type { Types } from "mongoose";
import nodemailer, { type Transporter } from "nodemailer";
import { env } from "../../config/environment.js";
import { ApiError } from "../../utils/apiError.js";
import { renderOtpEmail } from "./otpEmailTemplate.js";
import { renderKycEmail, type KycEmailParams } from "./kycEmailTemplate.js";
import {
    renderRegistrationApprovalEmail,
    renderRegistrationReceivedEmail,
    renderRegistrationRejectionEmail,
    renderAccountEmail,
} from "./registrationEmailTemplate.js";
import {
    renderPasswordResetEmail,
    type PasswordResetEmailParams,
} from "./passwordResetEmailTemplate.js";
import {
    renderCustomerEventEmail,
    type CustomerEmailEventType,
} from "./customerEventEmailTemplate.js";
import { CustomerNotificationModel } from "../../modules/customers/customer.model.js";
import {
    EmailNotificationModel,
    type EmailNotificationDocument,
    type EmailNotificationFilter,
    type EmailNotificationTemplate,
} from "../../modules/admin/emailNotification.model.js";
import {
    UserModel,
    type UserDocument,
} from "../../modules/users/user.model.js";
import {
    bcryptCost,
    hasPassword,
    preparePasswordLink,
    type PasswordLinkPurpose,
} from "../../modules/auth/passwordLink.service.js";
import {
    isEligiblePublicAccount,
    publicAccountFilter,
} from "../../modules/auth/passwordPolicy.js";

let transporter: Transporter | undefined;

function getTransporter(): Transporter {
    if (!transporter) {
        if (env.NODE_ENV === "test" || process.env.NODE_ENV === "test") {
            transporter = nodemailer.createTransport({
                jsonTransport: true,
            });
        } else {
            transporter = nodemailer.createTransport({
                host: env.SMTP_HOST,
                port: env.SMTP_PORT,
                secure: env.SMTP_PORT === 465,
                auth: { user: env.SMTP_USER, pass: env.SMTP_APP_PASSWORD },
                connectionTimeout: 10_000,
                greetingTimeout: 10_000,
                socketTimeout: 20_000,
            });
        }
    }
    return transporter;
}

export async function verifySmtpConnection(): Promise<void> {
    await getTransporter().verify();
}

export async function sendOtpEmail(
    recipient: string,
    otp: string
): Promise<void> {
    const content = renderOtpEmail(otp);
    try {
        await getTransporter().sendMail({
            from: { name: "NEXORA", address: env.SMTP_USER },
            to: recipient,
            subject: content.subject,
            html: content.html,
            text: content.text,
        });
    } catch {
        throw new ApiError(
            503,
            "EMAIL_DELIVERY_FAILED",
            "The verification email could not be delivered. Please try again shortly."
        );
    }
}

export async function sendKycStatusEmail(
    recipient: string,
    params: KycEmailParams
): Promise<boolean> {
    const content = renderKycEmail(params);
    try {
        await getTransporter().sendMail({
            from: { name: "NEXORA Verification Desk", address: env.SMTP_USER },
            to: recipient,
            subject: content.subject,
            html: content.html,
            text: content.text,
        });
        return true;
    } catch (error) {
        console.error(
            `[EmailService] Failed to deliver KYC status (${params.status}) email to ${recipient}:`,
            error
        );
        return false;
    }
}

export async function sendPasswordResetEmail(
    recipient: string,
    params: PasswordResetEmailParams
): Promise<boolean> {
    const content = renderPasswordResetEmail(params);
    try {
        await getTransporter().sendMail({
            from: { name: "NEXORA Security Desk", address: env.SMTP_USER },
            to: recipient,
            subject: content.subject,
            html: content.html,
            text: content.text,
        });
        return true;
    } catch (error) {
        console.error(
            `[EmailService] Failed to deliver password reset email to ${recipient}:`,
            error
        );
        return false;
    }
}

export async function sendSmtpSmokeEmail(recipient: string): Promise<void> {
    await getTransporter().sendMail({
        from: { name: "NEXORA", address: env.SMTP_USER },
        to: recipient,
        subject: "NEXORA — SMTP Connectivity Test",
        text: "NEXORA SMTP connectivity is working. This message contains no authentication code.",
    });
}

export async function sendManpowerEventEmail(params: {
    recipient: string;
    recipientId: Types.ObjectId;
    recipientName: string;
    subject: string;
    text: string;
    html?: string;
    idempotencyKey: string;
    metadata?: Record<string, unknown>;
}): Promise<void> {
    if (!params.recipient) return;
    try {
        const existing = await EmailNotificationModel.findOne({
            idempotencyKey: params.idempotencyKey,
        }).lean();
        if (existing?.status === "sent") return;

        const record = await EmailNotificationModel.findOneAndUpdate(
            { idempotencyKey: params.idempotencyKey },
            {
                $setOnInsert: {
                    recipient: params.recipient,
                    recipientId: params.recipientId,
                    recipientName: params.recipientName,
                    template: "MANPOWER_UPDATE",
                    idempotencyKey: params.idempotencyKey,
                    subject: params.subject,
                    bodyText: params.text,
                    bodyHtml:
                        params.html ||
                        `<div style="font-family:sans-serif;line-height:1.5;color:#101F30"><h2>${params.subject}</h2><p>${params.text}</p></div>`,
                    metadata: params.metadata,
                },
            },
            { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
        );

        await getTransporter().sendMail({
            from: { name: "NEXORA", address: env.SMTP_USER },
            to: params.recipient,
            subject: params.subject,
            text: params.text,
            html: record?.bodyHtml,
        });

        await EmailNotificationModel.updateOne(
            { idempotencyKey: params.idempotencyKey },
            { $set: { status: "sent", sentAt: new Date() } }
        );
    } catch (error) {
        await EmailNotificationModel.updateOne(
            { idempotencyKey: params.idempotencyKey },
            {
                $set: {
                    status: "failed",
                    lastError:
                        error instanceof Error ? error.message : "Email dispatch failed",
                },
                $inc: { attempts: 1 },
            }
        ).catch(() => {});
    }
}

export interface QueueRegistrationEmailOptions {
    recipient: string;
    recipientId: Types.ObjectId;
    recipientName: string;
    decision: "approved" | "rejected";
    role: "customer" | "provider";
    reason?: string;
    kycVerified?: boolean;
    offerSetup?: boolean;
    idempotencyKey?: string;
}

type EmailContent = ReturnType<typeof renderAccountEmail>;
const retryDelay = 120_000;

async function enqueue(fields: {
    recipient: string;
    recipientId: Types.ObjectId;
    recipientName: string;
    template: EmailNotificationTemplate;
    idempotencyKey: string;
    content: EmailContent;
    metadata?: Record<string, unknown>;
}) {
    const { content, ...record } = fields;
    const key = { idempotencyKey: fields.idempotencyKey };
    try {
        return await EmailNotificationModel.findOneAndUpdate(
            key,
            {
                $setOnInsert: {
                    ...record,
                    subject: content.subject,
                    bodyText: content.text,
                    bodyHtml: content.html,
                },
            },
            { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
        ).orFail();
    } catch (error) {
        if ((error as { code?: number }).code !== 11000) throw error;
        return EmailNotificationModel.findOne(key).orFail();
    }
}

export function generateSecureTemporaryPassword(length = 16): string {
    const upper = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const lower = "abcdefghijklmnopqrstuvwxyz";
    const digits = "0123456789";
    const special = "!@#$%^&*_-+=";
    const all = upper + lower + digits + special;

    const chars: string[] = [
        upper[randomInt(0, upper.length)]!,
        upper[randomInt(0, upper.length)]!,
        lower[randomInt(0, lower.length)]!,
        lower[randomInt(0, lower.length)]!,
        digits[randomInt(0, digits.length)]!,
        digits[randomInt(0, digits.length)]!,
        special[randomInt(0, special.length)]!,
        special[randomInt(0, special.length)]!,
    ];

    while (chars.length < length) {
        chars.push(all[randomInt(0, all.length)]!);
    }

    for (let i = chars.length - 1; i > 0; i--) {
        const j = randomInt(0, i + 1);
        [chars[i], chars[j]] = [chars[j]!, chars[i]!];
    }

    return chars.join("");
}

export async function queueAccountEmail(
    user: UserDocument,
    kind: "receipt" | PasswordLinkPurpose
): Promise<boolean> {
    const receipt = kind === "receipt";
    const subject = receipt
        ? "NEXORA — Registration Successfully Received"
        : kind === "setup"
          ? "NEXORA — Set Your Password"
          : "NEXORA — Reset Your Password";
    const content = receipt
        ? renderRegistrationReceivedEmail({
              fullName: user.fullName,
              role: user.role === "provider" ? "provider" : "customer",
              registrationRef: user.id,
          })
        : renderAccountEmail(subject, [
              "A password link was requested for your NEXORA account.",
          ]);
    const notification = await enqueue({
        recipient: user.email,
        recipientId: user._id,
        recipientName: user.fullName,
        template: receipt
            ? "REGISTRATION_RECEIVED"
            : kind === "setup"
              ? "PASSWORD_SETUP"
              : "PASSWORD_RESET",
        idempotencyKey: receipt
            ? `registration-received-${user.id}`
            : `password-${randomUUID()}`,
        metadata: receipt ? undefined : { linkNonce: randomUUID() },
        content,
    });
    const delivered = await dispatchNotification(notification);
    if (receipt) {
        await UserModel.updateOne(
            { _id: user._id },
            { $unset: { registrationReceiptPending: 1 } }
        );
    }
    return delivered;
}

export async function queueAndDispatchRegistrationEmail(
    options: QueueRegistrationEmailOptions
): Promise<{ notification: EmailNotificationDocument; sent: boolean }> {
    const {
        recipient,
        recipientId,
        recipientName,
        role,
        decision,
        kycVerified,
    } = options;
    const isApproval = decision === "approved";
    const content = isApproval
        ? renderRegistrationApprovalEmail({
              fullName: recipientName,
              role,
              kycVerified,
              loginEmail: recipient,
          })
        : renderRegistrationRejectionEmail({
              fullName: recipientName,
              role,
              reason: options.reason || "Application criteria not satisfied.",
          });
    const notification = await enqueue({
        recipient,
        recipientId,
        recipientName,
        template: isApproval
            ? "REGISTRATION_APPROVED"
            : "REGISTRATION_REJECTED",
        idempotencyKey:
            options.idempotencyKey ??
            `reg-${decision}-${recipientId}-${new Date().toISOString().slice(0, 10)}`,
        content,
        metadata: {
            role,
            kycVerified,
            offerSetup: options.offerSetup,
            linkNonce: options.offerSetup ? randomUUID() : undefined,
        },
    });
    const delivered = await dispatchNotification(notification);
    return { notification, sent: delivered };
}

export async function sendAccountActivation(
    user: UserDocument,
    options: { rotateIfPending?: boolean } = {}
): Promise<boolean> {
    if (!isEligiblePublicAccount(user)) return false;
    try {
        const allowRotate =
            options.rotateIfPending === true &&
            user.mustChangePassword === true &&
            user.activationEmailPending === true;

        const passwordFilter = allowRotate
            ? {}
            : {
                  $or: [
                      { passwordHash: null },
                      { passwordHash: "" },
                      { passwordHash: { $exists: false } },
                  ],
              };

        const tempPassword = generateSecureTemporaryPassword(16);
        const hash = await bcrypt.hash(tempPassword, bcryptCost);

        const updatedUser = await UserModel.findOneAndUpdate(
            {
                _id: user._id,
                ...publicAccountFilter,
                ...passwordFilter,
            },
            {
                $set: {
                    passwordHash: hash,
                    mustChangePassword: true,
                    passwordSetupCompleted: true,
                    passwordVersion: randomUUID(),
                    activationEmailPending: true,
                },
            },
            { returnDocument: "after" }
        );

        // Never overwrite an existing password or regenerate credentials on repeated approval requests
        if (!updatedUser) {
            return false;
        }

        const content = renderRegistrationApprovalEmail({
            fullName: updatedUser.fullName,
            role: updatedUser.role as "customer" | "provider",
            kycVerified: updatedUser.role === "provider",
            autoActivated:
                updatedUser.role === "customer" &&
                updatedUser.activationSource === "automatic",
            loginEmail: updatedUser.email,
            temporaryPassword: tempPassword,
        });

        // Store only redacted summary in the outbox — NEVER persist plaintext password in MongoDB
        const idempotencyKey = allowRotate
            ? `account-activation-${updatedUser.id}-rotate-${randomUUID()}`
            : `account-activation-${updatedUser.id}-${updatedUser.approvedAt?.getTime() ?? "legacy"}`;

        const notification = await enqueue({
            recipient: updatedUser.email,
            recipientId: updatedUser._id,
            recipientName: updatedUser.fullName,
            template: "REGISTRATION_APPROVED",
            idempotencyKey,
            content: {
                subject: content.subject,
                text: "Account approved and temporary login credentials dispatched (credential redacted from outbox).",
                html: "<p>Account approved and temporary login credentials dispatched (credential redacted from outbox).</p>",
            },
            metadata: {
                role: updatedUser.role,
                kycVerified: updatedUser.role === "provider",
                credentialDispatched: true,
            },
        });

        if (notification.status === "sent") {
            return true;
        }

        const claimed = await EmailNotificationModel.findOneAndUpdate(
            { _id: notification._id, ...availableNotifications() },
            { $inc: { attempts: 1 }, $set: { lastAttemptAt: new Date() } },
            { returnDocument: "after" }
        );
        if (!claimed) return false;

        try {
            const info = await getTransporter().sendMail({
                from: {
                    name: "NEXORA Operations Desk",
                    address: env.SMTP_USER,
                },
                to: updatedUser.email,
                subject: content.subject,
                text: content.text,
                html: content.html,
                messageId: `<${claimed.id}@${new URL(env.CLIENT_URL).hostname}>`,
            });
            const infoObj = info as { accepted?: unknown[]; rejected?: unknown[] } | undefined;
            const accepted = infoObj && Array.isArray(infoObj.accepted) ? infoObj.accepted.length > 0 : true;
            const rejected = infoObj && Array.isArray(infoObj.rejected) ? infoObj.rejected.length > 0 : false;

            if (!accepted || rejected) {
                await EmailNotificationModel.updateOne(
                    { _id: claimed._id, attempts: claimed.attempts },
                    { $set: { status: "failed", error: "SMTP relay rejected recipient." } }
                );
                return false;
            }

            await EmailNotificationModel.updateOne(
                { _id: claimed._id, attempts: claimed.attempts },
                { $set: { status: "sent", sentAt: new Date() }, $unset: { error: 1 } }
            );
            await UserModel.updateOne(
                { _id: updatedUser._id, approvedAt: updatedUser.approvedAt ?? null },
                { $unset: { activationEmailPending: 1 } }
            );
            return true;
        } catch {
            await EmailNotificationModel.updateOne(
                { _id: claimed._id, attempts: claimed.attempts },
                { $set: { status: "failed", error: "Credential email delivery attempt failed." } }
            );
            return false;
        }
    } catch {
        console.error(
            "[EmailService] Account activation email will require credential rotation/reissue."
        );
        return false;
    }
}

function availableNotifications(): EmailNotificationFilter {
    return {
        status: { $in: ["pending", "failed"] },
        attempts: { $lt: 5 },
        $or: [
            { lastAttemptAt: null },
            { lastAttemptAt: { $lte: new Date(Date.now() - retryDelay) } },
        ],
    };
}

async function deliveryContent(
    notification: EmailNotificationDocument
): Promise<EmailContent | null> {
    const approvalSetup =
        notification.template === "REGISTRATION_APPROVED" &&
        notification.metadata?.offerSetup;
    const recovery =
        notification.template === "PASSWORD_SETUP" ||
        notification.template === "PASSWORD_RESET";
    const stored = {
        subject: notification.subject,
        html: notification.bodyHtml,
        text: notification.bodyText,
    };
    if (!approvalSetup && !recovery) return stored;

    const purpose =
        notification.template === "PASSWORD_RESET" ? "reset" : "setup";
    const url = await preparePasswordLink(
        notification.recipientId,
        notification.recipient,
        notification.metadata.linkNonce,
        notification.createdAt,
        purpose
    );
    if (approvalSetup) {
        if (
            !url &&
            !(await UserModel.exists({
                ...publicAccountFilter,
                _id: notification.recipientId,
                email: notification.recipient,
            }))
        ) {
            return null;
        }
        return url
            ? renderRegistrationApprovalEmail({
                  fullName: notification.recipientName,
                  role: notification.metadata.role,
                  kycVerified: notification.metadata.kycVerified,
                  loginEmail: notification.recipient,
                  setupUrl: url,
              })
            : stored;
    }
    if (!url) return null;

    const setup = purpose === "setup";
    return renderAccountEmail(
        notification.subject,
        [
            `Hello ${notification.recipientName},`,
            setup
                ? "Create a password before your first sign-in. This single-use link expires after 24 hours."
                : "Use this single-use link to reset your password within one hour.",
            "If you didn’t request a password link, you can ignore this email.",
        ],
        { label: setup ? "Set your password" : "Reset your password", url }
    );
}

async function dispatchNotification(
    notification: EmailNotificationDocument
): Promise<boolean> {
    if (notification.status === "sent") return true;
    const claimed = await EmailNotificationModel.findOneAndUpdate(
        { _id: notification._id, ...availableNotifications() },
        { $inc: { attempts: 1 }, $set: { lastAttemptAt: new Date() } },
        { returnDocument: "after" }
    );
    if (!claimed) return false;

    const claim = { _id: claimed._id, attempts: claimed.attempts };
    let delivered = false;
    try {
        const content = await deliveryContent(claimed);
        if (content) {
            const info = await getTransporter().sendMail({
                from: {
                    name: "NEXORA Operations Desk",
                    address: env.SMTP_USER,
                },
                to: claimed.recipient,
                ...content,
                messageId: `<${claimed.id}@${new URL(env.CLIENT_URL).hostname}>`,
            });
            const infoObj = info as { accepted?: unknown[]; rejected?: unknown[] } | undefined;
            const accepted = infoObj && Array.isArray(infoObj.accepted) ? infoObj.accepted.length > 0 : true;
            const rejected = infoObj && Array.isArray(infoObj.rejected) ? infoObj.rejected.length > 0 : false;
            delivered = accepted && !rejected;
        }
    } catch (err) {
        console.error(
            `[EmailService] Customer/outbox email delivery failed for ${claimed.recipient}:`,
            err instanceof Error ? err.message : "Unknown SMTP error"
        );
        await EmailNotificationModel.updateOne(claim, {
            $set: { status: "failed", error: "Email delivery attempt failed" },
        });
        if (claimed.metadata?.customerNotificationId) {
            await CustomerNotificationModel.updateOne(
                { _id: claimed.metadata.customerNotificationId },
                { $set: { emailStatus: "FAILED" } }
            ).catch(() => {});
        }
        return false;
    }

    await EmailNotificationModel.updateOne(
        claim,
        delivered
            ? {
                  $set: { status: "sent", sentAt: new Date() },
                  $unset: { error: 1 },
              }
            : {
                  $set: {
                      status: "failed",
                      error: "Password link superseded or account ineligible",
                      attempts: 5,
                  },
              }
    );
    if (claimed.metadata?.customerNotificationId) {
        await CustomerNotificationModel.updateOne(
            { _id: claimed.metadata.customerNotificationId },
            { $set: { emailStatus: delivered ? "SENT" : "FAILED" } }
        ).catch(() => {});
    }
    return delivered;
}

export async function retryPendingEmailOutbox(batchSize = 10): Promise<number> {
    const pendingNotifications = await EmailNotificationModel.find(
        availableNotifications()
    )
        .sort({ lastAttemptAt: 1, createdAt: 1 })
        .limit(batchSize);
    let sent = 0;
    for (const notification of pendingNotifications) {
        if (notification.metadata?.credentialDispatched) continue;
        if (await dispatchNotification(notification)) sent += 1;
    }

    const pendingReceipts = await UserModel.find({
        registrationReceiptPending: true,
        emailVerified: true,
    }).limit(batchSize);
    for (const user of pendingReceipts)
        await queueAccountEmail(user, "receipt");

    const pendingActivations = await UserModel.find({
        ...publicAccountFilter,
        approvalStatus: "approved",
        activationEmailPending: true,
    }).limit(batchSize);
    for (const user of pendingActivations) {
        if (await sendAccountActivation(user, { rotateIfPending: true })) {
            sent += 1;
        }
    }
    return sent;
}

export async function queueCustomerEventEmail(params: {
    customerId: Types.ObjectId | string;
    eventType: CustomerEmailEventType;
    title: string;
    summary: string;
    link: string;
    idempotencyKey: string;
    customerNotificationId?: string;
}): Promise<{ queued: boolean; outboxId?: string; reason?: string }> {
    const user = await UserModel.findById(params.customerId).select(
        "email fullName emailVerified"
    );
    if (!user || !user.email || user.emailVerified !== true) {
        if (params.customerNotificationId) {
            await CustomerNotificationModel.updateOne(
                { _id: params.customerNotificationId },
                { $set: { emailStatus: "NOT_APPLICABLE" } }
            ).catch(() => {});
        }
        return { queued: false, reason: "UNVERIFIED_OR_MISSING_EMAIL" };
    }

    const baseClient = env.CLIENT_URL.replace(/\/$/, "");
    const actionUrl = params.link.startsWith("http")
        ? params.link
        : `${baseClient}${params.link.startsWith("/") ? "" : "/"}${params.link}`;

    const content = renderCustomerEventEmail({
        customerName: user.fullName,
        eventType: params.eventType,
        title: params.title,
        summary: params.summary,
        actionUrl,
    });

    let outboxDoc: EmailNotificationDocument | null = null;
    try {
        outboxDoc = await EmailNotificationModel.create({
            recipient: user.email,
            recipientId: user._id,
            recipientName: user.fullName,
            template: "CUSTOMER_EVENT",
            subject: content.subject,
            bodyText: content.text,
            bodyHtml: content.html,
            status: "pending",
            idempotencyKey: params.idempotencyKey,
            metadata: {
                kind: "CUSTOMER_EVENT",
                eventType: params.eventType,
                customerNotificationId: params.customerNotificationId,
            },
        });
    } catch (err: any) {
        if (err?.code === 11000) {
            return { queued: false, reason: "DUPLICATE_EVENT" };
        }
        console.error(
            "[EmailService] Failed to persist customer event email outbox:",
            err instanceof Error ? err.message : "Unknown error"
        );
        return { queued: false, reason: "OUTBOX_WRITE_FAILED" };
    }

    if (params.customerNotificationId && outboxDoc) {
        await CustomerNotificationModel.updateOne(
            { _id: params.customerNotificationId },
            {
                $set: {
                    emailStatus: "PENDING",
                    emailOutboxId: String(outboxDoc._id),
                },
            }
        ).catch(() => {});
    }

    if (outboxDoc) {
        void dispatchNotification(outboxDoc).catch(() => {});
    }

    return {
        queued: true,
        outboxId: outboxDoc ? String(outboxDoc._id) : undefined,
    };
}

export async function sendReviewWarningEmail(params: {
    recipient: string;
    recipientName: string;
    violationCategory: string;
    reason: string;
    message?: string;
    bookingId: string;
}): Promise<boolean> {
    if (!params.recipient || !env.SMTP_USER) return false;
    try {
        const subject = `NEXORA Policy Warning — Booking ${params.bookingId}`;
        const text = [
            `Hello ${params.recipientName},`,
            "",
            `You have received an administrative warning regarding your review on booking ${params.bookingId}.`,
            `Category: ${params.violationCategory}`,
            `Reason: ${params.reason}`,
            params.message ? `Note: ${params.message}` : "",
            "",
            "Please follow NEXORA community guidelines. No automatic account suspension has been applied.",
        ]
            .filter(Boolean)
            .join("\n");

        await getTransporter().sendMail({
            from: { name: "NEXORA", address: env.SMTP_USER },
            to: params.recipient,
            subject,
            text,
        });
        return true;
    } catch {
        return false;
    }
}

export type { KycStatusType } from "./kycEmailTemplate.js";
export type { CustomerEmailEventType } from "./customerEventEmailTemplate.js";
export type OtpMailer = (recipient: string, otp: string) => Promise<void>;
export type KycMailer = (
    recipient: string,
    params: KycEmailParams
) => Promise<boolean>;
