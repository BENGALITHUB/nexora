import { env } from "../../config/environment.js";

export interface RegistrationReceivedEmailParams {
    fullName: string;
    role: "customer" | "provider";
    registrationRef: string;
}

export function renderRegistrationReceivedEmail(
    params: RegistrationReceivedEmailParams
): {
    subject: string;
    text: string;
    html: string;
} {
    const subject = "NEXORA — Registration Successfully Received";
    const accountType = params.role === "provider" ? "Service Provider" : "Customer";

    const text = [
        `Hello ${params.fullName},`,
        "",
        `We have successfully received your NEXORA ${accountType} registration.`,
        "",
        `Account Type: ${accountType}`,
        `Registration Reference: ${params.registrationRef}`,
        "",
        "Your application is currently awaiting Administrator approval.",
        "For your security, no login credentials are issued prior to administrative approval. You will receive an email with your login credentials once your account is approved.",
        "",
        "— NEXORA Operations Team",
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
                      Pending Approval
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding: 40px 40px 32px 40px;">
              <h1 style="margin: 0 0 16px 0; font-size: 22px; font-weight: 700; color: #101F30; line-height: 1.3;">
                Registration Successfully Received
              </h1>
              <p style="margin: 0 0 20px 0; font-size: 15px; line-height: 1.6; color: #576561;">
                Hello <strong>${escapeHtml(params.fullName)}</strong>,
              </p>
              <p style="margin: 0 0 20px 0; font-size: 15px; line-height: 1.6; color: #101F30;">
                Thank you for registering with NEXORA. Your email has been verified and your <strong>${escapeHtml(accountType)}</strong> application is now awaiting Administrator approval.
              </p>
              <div style="background-color: #F8F6F1; border: 1px solid #E9E5DD; border-left: 3px solid #C6A56B; padding: 16px 20px; border-radius: 8px; margin-bottom: 24px;">
                <p style="margin: 0 0 8px 0; font-size: 13px; color: #576561;">
                  <strong style="color: #101F30;">Account Type:</strong> ${escapeHtml(accountType)}
                </p>
                <p style="margin: 0; font-size: 13px; color: #576561;">
                  <strong style="color: #101F30;">Registration Reference:</strong> <span style="font-family: monospace; color: #101F30;">${escapeHtml(params.registrationRef)}</span>
                </p>
              </div>
              <p style="margin: 0; font-size: 14px; line-height: 1.6; color: #576561;">
                No login credentials are issued prior to approval. Once an administrator reviews and approves your registration, you will receive an email with your login details.
              </p>
            </td>
          </tr>
          <tr>
            <td style="background-color: #F8F6F1; padding: 24px 40px; border-top: 1px solid #E9E5DD; text-align: center;">
              <p style="margin: 0 0 6px 0; font-size: 12px; color: #697B76; font-weight: 600;">
                NEXORA &bull; Dinhata, Cooch Behar, West Bengal 736135
              </p>
              <p style="margin: 0; font-size: 11px; color: #8F9E9A;">
                This is an automated confirmation of your NEXORA registration submission.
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

export interface RegistrationApprovalEmailParams {
    fullName: string;
    role: "customer" | "provider";
    kycVerified?: boolean;
    autoActivated?: boolean;
    loginUrl?: string;
    loginEmail?: string;
    temporaryPassword?: string;
    setupUrl?: string;
}

function escapeHtml(value: string): string {
    const entities: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
    return value.replace(/[&<>"']/g, (character) => entities[character]!);
}

export function renderAccountEmail(subject: string, lines: string[], link?: { label: string; url: string }) {
    return {
        subject,
        text: [...lines, ...(link ? [`${link.label}: ${link.url}`] : []), "— NEXORA Operations Team"].join("\n\n"),
        html: `<div style="background:#F8F6F1;padding:24px;color:#101F30;font-family:Arial,sans-serif">
            <div style="max-width:560px;margin:auto;background:white;border:1px solid #E9E5DD;border-radius:14px;overflow:hidden">
                <div style="background:#101F30;color:#E0C797;padding:20px 28px;font-size:20px;letter-spacing:3px">NEXORA</div>
                <div style="padding:24px 28px;line-height:1.6">
                    <h1 style="font-size:22px">${escapeHtml(subject)}</h1>
                    ${lines.map((line) => `<p>${escapeHtml(line)}</p>`).join("")}
                    ${link ? `<p><a style="display:inline-block;background:#101F30;color:white;padding:10px 16px;border-radius:8px" href="${escapeHtml(link.url)}">${escapeHtml(link.label)}</a></p>` : ""}
                    <p>NEXORA Operations Team</p>
                </div>
            </div>
        </div>`,
    };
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
    const loginUrl = params.loginUrl || new URL("/login", env.CLIENT_URL).toString();
    const hasTempPassword = Boolean(params.temporaryPassword);
    const isAutoCustomer = params.role === "customer" && Boolean(params.autoActivated);
    const subject = isAutoCustomer
        ? "NEXORA — Your Account Is Ready"
        : hasTempPassword
          ? "NEXORA — Account Approved & Your Login Credentials"
          : "Welcome to NEXORA — Your Registration Has Been Approved";

    const isProvider = params.role === "provider";
    const badgeLabel = isAutoCustomer ? "Active" : "Approved";
    const introSentence = isAutoCustomer
        ? "Your NEXORA customer registration is complete and your account is now active. You can sign in immediately using the details below."
        : "Congratulations! Your NEXORA registration has been reviewed and approved by our administrative team.";
    const introText = isAutoCustomer
        ? "Your NEXORA customer registration is complete and your account is now active."
        : "Congratulations! Your NEXORA registration has been approved.";
    const providerDispatchNote = isProvider
        ? params.kycVerified
            ? "Your identity documents and trade credentials have been verified. You are now active for client dispatches."
            : "Your account is approved. Please note that live service dispatch and portal login will activate once your identity verification (KYC) is fully approved."
        : "";
    const signInInstructions = hasTempPassword
        ? "For your security, you will be required to change your temporary password when you sign in for the first time."
        : params.setupUrl
          ? "Create a password before your first sign-in. Your single-use setup link expires after 24 hours."
          : isProvider && !params.kycVerified
            ? "You can access your provider account once KYC verification is complete."
            : "Sign in with your registered email address and password. If you still need to create a password, use Forgot Password on the sign-in page.";

    const text = [
        `Hello ${params.fullName},`,
        "",
        introText,
        "",
        hasTempPassword ? "Your account login details are:" : "",
        params.loginEmail ? `Login Email: ${params.loginEmail}` : "",
        params.temporaryPassword ? `Temporary Password: ${params.temporaryPassword}` : "",
        "",
        `Login Here: ${loginUrl}`,
        "",
        signInInstructions,
        params.setupUrl ? `Set your password: ${params.setupUrl}` : "",
        "",
        providerDispatchNote,
        "",
        "Welcome to NEXORA!",
        "",
        "— NEXORA Operations Team",
    ]
        .filter((line, idx, arr) => !(line === "" && arr[idx - 1] === ""))
        .join("\n")
        .trim();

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
                      ${badgeLabel}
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
                Hello <strong>${escapeHtml(params.fullName)}</strong>,
              </p>
              <p style="margin: 0 0 20px 0; font-size: 15px; line-height: 1.6; color: #101F30;">
                ${introSentence}
              </p>
              ${
                  hasTempPassword
                      ? `<div style="background-color: #F8F6F1; border: 1px solid #E9E5DD; border-left: 3px solid #C6A56B; padding: 18px 20px; border-radius: 8px; margin-bottom: 24px;">
                <p style="margin: 0 0 10px 0; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em; color: #9E7F46;">
                  Your Account Login Details
                </p>
                <p style="margin: 0 0 8px 0; font-size: 14px; color: #101F30;">
                  <strong>Login Email:</strong> ${escapeHtml(params.loginEmail || "")}
                </p>
                <p style="margin: 0; font-size: 14px; color: #101F30;">
                  <strong>Temporary Password:</strong> <code style="background-color: #FFFFFF; padding: 3px 8px; border-radius: 4px; border: 1px solid #E9E5DD; font-family: monospace; font-size: 14px; color: #101F30;">${escapeHtml(params.temporaryPassword || "")}</code>
                </p>
              </div>`
                      : ""
              }
              <p style="margin: 0 0 24px 0; font-size: 15px; line-height: 1.6; color: #576561;">
                ${!hasTempPassword && params.loginEmail ? `Registered login email: <strong>${escapeHtml(params.loginEmail)}</strong><br>` : ""}
                ${signInInstructions}
              </p>
              ${params.setupUrl ? `<p><a href="${escapeHtml(params.setupUrl)}" style="color:#101F30;font-weight:bold">Set your password</a></p>` : ""}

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
    const supportUrl = params.supportUrl || `mailto:${env.SMTP_USER}`;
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
                Hello <strong>${escapeHtml(params.fullName)}</strong>,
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
                  ${escapeHtml(params.reason)}
                </p>
              </div>

              <p style="margin: 0 0 24px 0; font-size: 15px; line-height: 1.6; color: #576561;">
                If you believe this decision requires clarification or if you would like to provide updated credentials, please reach out to our support team.
              </p>

              <!-- Action Button -->
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 24px 0;">
                <tr>
                  <td align="center" style="border-radius: 8px; background-color: #F8F6F1; border: 1px solid #C6A56B;">
                    <a href="${escapeHtml(supportUrl)}" target="_blank" style="font-size: 14px; font-weight: 700; color: #101F30; text-decoration: none; padding: 12px 28px; border-radius: 8px; display: inline-block;">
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
