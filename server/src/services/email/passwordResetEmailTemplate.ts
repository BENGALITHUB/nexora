export interface PasswordResetEmailParams {
    fullName: string;
    email: string;
    resetUrl: string;
    expiresInMinutes?: number;
}

export interface EmailRenderResult {
    subject: string;
    html: string;
    text: string;
}

/**
 * Renders Forgot Password / Password Reset Link email.
 */
export function renderPasswordResetEmail(
    params: PasswordResetEmailParams
): EmailRenderResult {
    const { fullName, email, resetUrl, expiresInMinutes = 60 } = params;
    const subject = "NEXORA — Password Reset Request";

    const text = [
        "PROJECT NEXORA — Security Center",
        "===========================================================",
        `Hello ${fullName},`,
        "",
        `We received a request to reset the password for your NEXORA account (${email}).`,
        "",
        "If you requested this change, use the secure link below to set a new password:",
        resetUrl,
        "",
        `This single-use reset link is valid for ${expiresInMinutes} minutes.`,
        "",
        "SECURITY WARNING:",
        "If you did not request a password reset, please ignore this email. Your existing password will remain safe and unchanged.",
        "",
        "Bengal IT Hub · NEXORA Security",
        "Dinhata & Cooch Behar, West Bengal",
    ].join("\n");

    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
</head>
<body style="margin:0;padding:0;background-color:#F8F6F1;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#101F30;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F8F6F1;padding:40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width:600px;background-color:#FFFFFF;border-radius:16px;border:1px solid #E9E5DD;overflow:hidden;box-shadow:0 12px 36px rgba(16,31,48,0.06);">
          <!-- Header -->
          <tr>
            <td style="background-color:#101F30;padding:28px 32px;text-align:left;">
              <span style="font-family:Georgia,serif;font-size:24px;font-weight:bold;letter-spacing:0.12em;color:#F8F6F1;display:block;">NEXORA</span>
              <span style="font-size:11px;font-weight:bold;letter-spacing:0.18em;color:#C6A56B;text-transform:uppercase;display:block;margin-top:4px;">Account Security</span>
            </td>
          </tr>
          <!-- Body -->
          <tr>
            <td style="padding:36px 32px;">
              <span style="display:inline-block;padding:4px 14px;border-radius:999px;font-size:12px;font-weight:bold;letter-spacing:0.05em;background-color:#182C43;color:#E0C797;margin-bottom:16px;">
                Password Reset
              </span>
              <h1 style="margin:0 0 16px 0;font-size:22px;font-weight:800;color:#101F30;line-height:1.3;">
                Reset Your Password
              </h1>
              <p style="margin:0 0 20px 0;font-size:14px;line-height:1.6;color:#576561;">
                Hello <strong>${fullName}</strong>, we received a request to reset the password associated with your account (<strong>${email}</strong>).
              </p>
              
              <div style="text-align:center;margin:32px 0;">
                <a href="${resetUrl}" style="display:inline-block;background-color:#101F30;color:#F8F6F1;text-decoration:none;padding:14px 36px;border-radius:30px;font-size:14px;font-weight:bold;letter-spacing:0.04em;box-shadow:0 4px 16px rgba(16,31,48,0.2);">
                  Reset Your Password &rarr;
                </a>
              </div>

              <div style="background-color:#FEF3C7;border-left:4px solid #D97706;border-radius:8px;padding:14px 16px;margin:24px 0;font-size:12px;color:#92400E;line-height:1.5;">
                ⏱️ <strong>Time-Sensitive:</strong> This single-use link is valid for <strong>${expiresInMinutes} minutes</strong> only. Once used or expired, a new reset request must be submitted.
              </div>

              <p style="margin:20px 0 0 0;font-size:12px;line-height:1.5;color:#83918D;">
                If you did not request a password reset, you can safely ignore this email. Your existing credentials remain completely secure.
              </p>
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="background-color:#FAF8F5;border-top:1px solid #E9E5DD;padding:20px 32px;text-align:center;font-size:11px;color:#83918D;">
              Bengal IT Hub &middot; PROJECT NEXORA &middot; Dinhata &amp; Cooch Behar, West Bengal
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

    return { subject, html, text };
}
