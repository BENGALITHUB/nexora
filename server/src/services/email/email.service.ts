import nodemailer, { type Transporter } from "nodemailer";
import { env } from "../../config/environment.js";
import { ApiError } from "../../utils/apiError.js";
import { renderOtpEmail } from "./otpEmailTemplate.js";
import { renderKycEmail, type KycEmailParams } from "./kycEmailTemplate.js";
import {
    renderCustomerRegistrationEmail,
    renderProviderRegistrationEmail,
    type CustomerRegistrationEmailParams,
    type ProviderRegistrationEmailParams,
} from "./registrationEmailTemplate.js";
import {
    renderPasswordResetEmail,
    type PasswordResetEmailParams,
} from "./passwordResetEmailTemplate.js";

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

export async function sendCustomerRegistrationEmail(
    recipient: string,
    params: CustomerRegistrationEmailParams
): Promise<boolean> {
    const content = renderCustomerRegistrationEmail(params);
    try {
        await getTransporter().sendMail({
            from: { name: "NEXORA Customer Care", address: env.SMTP_USER },
            to: recipient,
            subject: content.subject,
            html: content.html,
            text: content.text,
        });
        return true;
    } catch (error) {
        console.error(
            `[EmailService] Failed to deliver customer registration email to ${recipient}:`,
            error
        );
        return false;
    }
}

export async function sendProviderRegistrationEmail(
    recipient: string,
    params: ProviderRegistrationEmailParams
): Promise<boolean> {
    const content = renderProviderRegistrationEmail(params);
    try {
        await getTransporter().sendMail({
            from: { name: "NEXORA Onboarding Desk", address: env.SMTP_USER },
            to: recipient,
            subject: content.subject,
            html: content.html,
            text: content.text,
        });
        return true;
    } catch (error) {
        console.error(
            `[EmailService] Failed to deliver provider application email to ${recipient}:`,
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

export type { KycStatusType } from "./kycEmailTemplate.js";
export type OtpMailer = (recipient: string, otp: string) => Promise<void>;
export type KycMailer = (
    recipient: string,
    params: KycEmailParams
) => Promise<boolean>;
