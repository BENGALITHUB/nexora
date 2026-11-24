import nodemailer, { type Transporter } from "nodemailer";
import { env } from "../../config/environment.js";
import { ApiError } from "../../utils/apiError.js";
import { renderOtpEmail } from "./otpEmailTemplate.js";
import { renderKycEmail, type KycEmailParams } from "./kycEmailTemplate.js";
import {
    renderRegistrationApprovalEmail,
    renderRegistrationRejectionEmail,
    type RegistrationApprovalEmailParams,
    type RegistrationRejectionEmailParams,
} from "./registrationEmailTemplate.js";
import {
    EmailNotificationModel,
    type EmailNotificationDocument,
} from "../../modules/admin/emailNotification.model.js";

let transporter: Transporter | undefined;

function getTransporter(): Transporter {
    if (!transporter) {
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

export async function sendSmtpSmokeEmail(recipient: string): Promise<void> {
    await getTransporter().sendMail({
        from: { name: "NEXORA", address: env.SMTP_USER },
        to: recipient,
        subject: "NEXORA — SMTP Connectivity Test",
        text: "NEXORA SMTP connectivity is working. This message contains no authentication code.",
    });
}

export interface QueueRegistrationEmailOptions {
    recipient: string;
    recipientId: any;
    recipientName: string;
    decision: "approved" | "rejected";
    role: "customer" | "provider";
    reason?: string;
    kycVerified?: boolean;
    idempotencyKey?: string;
}

/**
 * Transactional email outbox pattern for registration decisions.
 * Persists the notification record before attempting dispatch.
 * Transient delivery failures do NOT reverse or affect the database decision.
 */
export async function queueAndDispatchRegistrationEmail(
    options: QueueRegistrationEmailOptions
): Promise<{ notification: EmailNotificationDocument; sent: boolean }> {
    const isApproval = options.decision === "approved";
    const content = isApproval
        ? renderRegistrationApprovalEmail({
              fullName: options.recipientName,
              role: options.role,
              kycVerified: options.kycVerified,
          })
        : renderRegistrationRejectionEmail({
              fullName: options.recipientName,
              role: options.role,
              reason: options.reason || "Application criteria not satisfied.",
          });

    const key =
        options.idempotencyKey ||
        `reg-${options.decision}-${String(options.recipientId)}-${new Date().toISOString().slice(0, 10)}`;

    // 1. Transactional outbox persistence: find existing or create idempotently
    let notification = await EmailNotificationModel.findOne({
        idempotencyKey: key,
    });

    if (!notification) {
        notification = await EmailNotificationModel.create({
            recipient: options.recipient.toLowerCase().trim(),
            recipientId: options.recipientId,
            recipientName: options.recipientName,
            template: isApproval
                ? "REGISTRATION_APPROVED"
                : "REGISTRATION_REJECTED",
            subject: content.subject,
            bodyText: content.text,
            bodyHtml: content.html,
            status: "pending",
            attempts: 0,
            idempotencyKey: key,
            metadata: {
                role: options.role,
                decision: options.decision,
                reason: options.reason,
            },
        });
    }

    if (notification.status === "sent") {
        return { notification, sent: true };
    }

    // 2. Dispatch attempt
    try {
        notification.attempts += 1;
        notification.lastAttemptAt = new Date();

        await getTransporter().sendMail({
            from: { name: "NEXORA Operations Desk", address: env.SMTP_USER },
            to: notification.recipient,
            subject: notification.subject,
            html: notification.bodyHtml,
            text: notification.bodyText,
        });

        notification.status = "sent";
        notification.sentAt = new Date();
        notification.error = undefined;
        await notification.save();

        return { notification, sent: true };
    } catch (error) {
        notification.status = "failed";
        notification.error =
            error instanceof Error ? error.message : "SMTP transport failure";
        await notification.save();

        console.error(
            `[EmailService] Failed to send registration ${options.decision} email to ${notification.recipient}:`,
            error
        );

        return { notification, sent: false };
    }
}

/**
 * Retries failed or pending notifications from the transactional outbox.
 */
export async function retryPendingEmailOutbox(batchSize = 10): Promise<number> {
    const pendingNotifications = await EmailNotificationModel.find({
        status: { $in: ["pending", "failed"] },
        attempts: { $lt: 5 },
    })
        .limit(batchSize)
        .sort({ updatedAt: 1 });

    let sentCount = 0;
    for (const notification of pendingNotifications) {
        try {
            notification.attempts += 1;
            notification.lastAttemptAt = new Date();

            await getTransporter().sendMail({
                from: { name: "NEXORA Operations Desk", address: env.SMTP_USER },
                to: notification.recipient,
                subject: notification.subject,
                html: notification.bodyHtml,
                text: notification.bodyText,
            });

            notification.status = "sent";
            notification.sentAt = new Date();
            notification.error = undefined;
            await notification.save();
            sentCount += 1;
        } catch (error) {
            notification.status = "failed";
            notification.error =
                error instanceof Error ? error.message : "SMTP transport failure";
            await notification.save();
        }
    }

    return sentCount;
}

export type { KycStatusType } from "./kycEmailTemplate.js";
export type OtpMailer = (recipient: string, otp: string) => Promise<void>;
export type KycMailer = (
    recipient: string,
    params: KycEmailParams
) => Promise<boolean>;
