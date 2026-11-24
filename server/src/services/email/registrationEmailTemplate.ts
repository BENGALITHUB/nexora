import { env } from "../../config/environment.js";

export interface RegistrationApprovalEmailParams {
    fullName: string;
    role: "customer" | "provider";
    kycVerified?: boolean;
    loginUrl?: string;
}

export interface RegistrationRejectionEmailParams {
    fullName: string;
    role: "customer" | "provider";
    reason: string;
    supportUrl?: string;
}

export function renderRegistrationApprovalEmail(
    params: RegistrationApprovalEmailParams
): {
    subject: string;
    text: string;
    html: string;
} {
    const loginUrl = params.loginUrl || `${env.CLIENT_URL}/login`;
    const subject = "Welcome to NEXORA — Your Registration Has Been Approved";

    const isProvider = params.role === "provider";
    const providerDispatchNote = isProvider
        ? params.kycVerified
            ? "Your identity documents and trade credentials have been verified. You are now active for client dispatches."
            : "Your account is approved. Please note that live service dispatch will activate once your identity verification (KYC) is fully approved."
        : "";

    const text = [
        `Hello ${params.fullName},`,
        "",
        "Your NEXORA registration has been reviewed and approved.",
        "",
        "You can now sign in to your account using your registered email address and verification code.",
        "",
        providerDispatchNote,
        "",
        `Sign in to your account: ${loginUrl}`,
        "",
        "Welcome to NEXORA!",
        "",
        "— NEXORA Operations Team",
    ]
        .filter(Boolean)
        .join("\n");

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #F8F6F1; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #101F30;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #F8F6F1; padding: 40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width: 580px; background-color: #FFFFFF; border-radius: 16px; overflow: hidden; border: 1px solid #E9E5DD; box-shadow: 0 4px 20px rgba(16, 31, 48, 0.05);">
          <!-- Header -->
          <tr>
            <td style="background-color: #101F30; padding: 32px 40px; text-align: left; border-bottom: 2px solid #C6A56B;">
              <table role="presentation" width="100%">
                <tr>
                  <td>
                    <span style="font-size: 22px; font-weight: 800; letter-spacing: 0.15em; color: #FFFFFF; text-transform: uppercase;">NEXORA</span>
                    <span style="display: block; font-size: 11px; letter-spacing: 0.2em; color: #C6A56B; text-transform: uppercase; margin-top: 4px;">Services &amp; Manpower</span>
                  </td>
                  <td align="right">
                    <span style="display: inline-block; padding: 4px 12px; border-radius: 9999px; background-color: rgba(198, 165, 107, 0.15); border: 1px solid #C6A56B; color: #C6A56B; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em;">
                      Approved
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Content -->
          <tr>
            <td style="padding: 40px 40px 32px 40px;">
              <h1 style="margin: 0 0 16px 0; font-size: 24px; font-weight: 700; color: #101F30; line-height: 1.3;">
                Welcome to NEXORA
              </h1>
              <p style="margin: 0 0 20px 0; font-size: 15px; line-height: 1.6; color: #576561;">
                Hello <strong>${params.fullName}</strong>,
              </p>
              <p style="margin: 0 0 20px 0; font-size: 15px; line-height: 1.6; color: #101F30;">
                Your NEXORA registration has been reviewed and approved by our administrative team.
              </p>
              <p style="margin: 0 0 24px 0; font-size: 15px; line-height: 1.6; color: #576561;">
                You can now sign in to your account using your registered email address and secure email verification code.
              </p>

              ${
                  providerDispatchNote
                      ? `<div style="background-color: #F8F6F1; border-left: 3px solid #C6A56B; padding: 14px 16px; border-radius: 4px; margin-bottom: 24px;">
                  <p style="margin: 0; font-size: 14px; line-height: 1.5; color: #101F30;">
                    ${providerDispatchNote}
                  </p>
                </div>`
                      : ""
              }

              <!-- Action Button -->
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 28px 0 24px 0;">
                <tr>
                  <td align="center" style="border-radius: 8px; background-color: #101F30;">
                    <a href="${loginUrl}" target="_blank" style="font-size: 14px; font-weight: 700; color: #FFFFFF; text-decoration: none; padding: 14px 32px; border-radius: 8px; display: inline-block; letter-spacing: 0.05em; border: 1px solid #101F30;">
                      Sign in to NEXORA &rarr;
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin: 0; font-size: 13px; line-height: 1.5; color: #697B76;">
                If you did not register for NEXORA, please ignore this email or contact our trust and safety desk immediately.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #F8F6F1; padding: 24px 40px; border-top: 1px solid #E9E5DD; text-align: center;">
              <p style="margin: 0 0 6px 0; font-size: 12px; color: #697B76; font-weight: 600;">
                NEXORA &bull; Dinhata, Cooch Behar, West Bengal 736135
              </p>
              <p style="margin: 0; font-size: 11px; color: #8F9E9A;">
                This is an automated operational notification regarding your application standing.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

    return { subject, text, html };
}

export function renderRegistrationRejectionEmail(
    params: RegistrationRejectionEmailParams
): {
    subject: string;
    text: string;
    html: string;
} {
    const supportUrl = params.supportUrl || `${env.CLIENT_URL}/customer/support`;
    const subject = "NEXORA — Registration Review Update";

    const text = [
        `Hello ${params.fullName},`,
        "",
        "Thank you for registering with NEXORA.",
        "",
        "After reviewing your application, we are unable to approve your registration at this time.",
        "",
        `Reason: ${params.reason}`,
        "",
        "If you believe this decision requires clarification, please contact NEXORA support.",
        "",
        `Contact Support: ${supportUrl}`,
        "",
        "— NEXORA Trust & Safety Desk",
    ].join("\n");

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #F8F6F1; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #101F30;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #F8F6F1; padding: 40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width: 580px; background-color: #FFFFFF; border-radius: 16px; overflow: hidden; border: 1px solid #E9E5DD; box-shadow: 0 4px 20px rgba(16, 31, 48, 0.05);">
          <!-- Header -->
          <tr>
            <td style="background-color: #101F30; padding: 32px 40px; text-align: left; border-bottom: 2px solid #C6A56B;">
              <span style="font-size: 22px; font-weight: 800; letter-spacing: 0.15em; color: #FFFFFF; text-transform: uppercase;">NEXORA</span>
              <span style="display: block; font-size: 11px; letter-spacing: 0.2em; color: #C6A56B; text-transform: uppercase; margin-top: 4px;">Trust &amp; Verification Desk</span>
            </td>
          </tr>

          <!-- Main Content -->
          <tr>
            <td style="padding: 40px 40px 32px 40px;">
              <h1 style="margin: 0 0 16px 0; font-size: 22px; font-weight: 700; color: #101F30; line-height: 1.3;">
                Registration Review Update
              </h1>
              <p style="margin: 0 0 20px 0; font-size: 15px; line-height: 1.6; color: #576561;">
                Hello <strong>${params.fullName}</strong>,
              </p>
              <p style="margin: 0 0 20px 0; font-size: 15px; line-height: 1.6; color: #101F30;">
                Thank you for registering with NEXORA. After reviewing your application against our platform onboarding standards, we are unable to approve your registration at this time.
              </p>

              <!-- Reason Box -->
              <div style="background-color: #FFF5F5; border-left: 3px solid #E53E3E; padding: 16px; border-radius: 4px; margin-bottom: 24px;">
                <p style="margin: 0 0 6px 0; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em; color: #C53030;">
                  Reason for Decision
                </p>
                <p style="margin: 0; font-size: 14px; line-height: 1.5; color: #2D3748;">
                  ${params.reason}
                </p>
              </div>

              <p style="margin: 0 0 24px 0; font-size: 15px; line-height: 1.6; color: #576561;">
                If you believe this decision requires clarification or if you would like to provide updated credentials, please reach out to our support team.
              </p>

              <!-- Action Button -->
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 24px 0;">
                <tr>
                  <td align="center" style="border-radius: 8px; background-color: #F8F6F1; border: 1px solid #C6A56B;">
                    <a href="${supportUrl}" target="_blank" style="font-size: 14px; font-weight: 700; color: #101F30; text-decoration: none; padding: 12px 28px; border-radius: 8px; display: inline-block;">
                      Contact NEXORA Support &rarr;
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #F8F6F1; padding: 24px 40px; border-top: 1px solid #E9E5DD; text-align: center;">
              <p style="margin: 0 0 6px 0; font-size: 12px; color: #697B76; font-weight: 600;">
                NEXORA &bull; Dinhata, Cooch Behar, West Bengal 736135
              </p>
              <p style="margin: 0; font-size: 11px; color: #8F9E9A;">
                Confidential administrative notice &bull; Do not forward
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

    return { subject, text, html };
}
