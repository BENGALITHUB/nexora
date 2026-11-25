export interface CustomerRegistrationEmailParams {
    fullName: string;
    email: string;
    temporaryPassword: string;
    expiresDays?: number;
    loginUrl?: string;
}

export interface ProviderRegistrationEmailParams {
    fullName: string;
    email: string;
}

export interface EmailRenderResult {
    subject: string;
    html: string;
    text: string;
}

/**
 * Renders Customer Registration Success & Login Credentials email.
 */
export function renderCustomerRegistrationEmail(
    params: CustomerRegistrationEmailParams
): EmailRenderResult {
    const {
        fullName,
        email,
        temporaryPassword,
        expiresDays = 7,
        loginUrl = "http://localhost:5173/login",
    } = params;

    const subject = "Welcome to NEXORA — Registration Confirmation & Login Credentials";

    const text = [
        "PROJECT NEXORA — Local Services & Manpower Marketplace",
        "===========================================================",
        `Hello ${fullName},`,
        "",
        "Welcome to NEXORA! Your customer account has been registered successfully.",
        "You can now discover and book verified local service professionals across Cooch Behar and surrounding subdivisions.",
        "",
        "YOUR LOGIN CREDENTIALS",
        "-----------------------------------------------------------",
        `Login Email:        ${email}`,
        `Temporary Password: ${temporaryPassword}`,
        `Validity:           ${expiresDays} days`,
        "",
        "SECURITY NOTICE:",
        "For your account security, you are required to change this temporary password immediately upon your first login.",
        "",
        `Sign in to your account here: ${loginUrl}`,
        "",
        "If you did not create this account, please contact our support desk immediately at support@nexora.in.",
        "",
        "Bengal IT Hub · NEXORA Operations",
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
              <span style="font-size:11px;font-weight:bold;letter-spacing:0.18em;color:#C6A56B;text-transform:uppercase;display:block;margin-top:4px;">Local Services &amp; Manpower</span>
            </td>
          </tr>
          <!-- Body -->
          <tr>
            <td style="padding:36px 32px;">
              <span style="display:inline-block;padding:4px 14px;border-radius:999px;font-size:12px;font-weight:bold;letter-spacing:0.05em;background-color:#16A34A;color:#FFFFFF;margin-bottom:16px;">
                Registration Confirmed
              </span>
              <h1 style="margin:0 0 16px 0;font-size:22px;font-weight:800;color:#101F30;line-height:1.3;">
                Welcome to NEXORA, ${fullName}!
              </h1>
              <p style="margin:0 0 24px 0;font-size:14px;line-height:1.6;color:#576561;">
                Your customer account has been registered and verified successfully. You now have full access to discover, book, and schedule certified electricians, plumbers, carpenters, and manpower across our regional network.
              </p>
              
              <!-- Credentials Card -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#FAF8F5;border:1px solid #E0C797;border-left:4px solid #C6A56B;border-radius:10px;margin:24px 0;">
                <tr>
                  <td style="padding:20px;">
                    <div style="font-size:11px;font-weight:bold;text-transform:uppercase;letter-spacing:0.12em;color:#9E7F46;margin-bottom:12px;">
                      Your Initial Login Credentials
                    </div>
                    <div style="margin-bottom:10px;">
                      <span style="font-size:12px;color:#83918D;display:block;">Registered Login Email:</span>
                      <strong style="font-size:15px;color:#101F30;font-family:Consolas,monospace;">${email}</strong>
                    </div>
                    <div style="margin-bottom:12px;">
                      <span style="font-size:12px;color:#83918D;display:block;">Secure Temporary Password:</span>
                      <span style="display:inline-block;padding:6px 14px;background-color:#101F30;color:#E0C797;border-radius:6px;font-family:Consolas,monospace;font-size:17px;font-weight:bold;letter-spacing:0.08em;margin-top:4px;">
                        ${temporaryPassword}
                      </span>
                    </div>
                    <div style="font-size:12px;color:#B45309;background-color:#FEF3C7;padding:8px 12px;border-radius:6px;line-height:1.4;">
                      ⚠️ <strong>Security Requirement:</strong> This temporary password is valid for <strong>${expiresDays} days</strong>. For your protection, you are required to set a permanent, private password immediately after logging in.
                    </div>
                  </td>
                </tr>
              </table>

              <!-- Action Button -->
              <div style="text-align:center;margin:32px 0 24px 0;">
                <a href="${loginUrl}" style="display:inline-block;background-color:#101F30;color:#F8F6F1;text-decoration:none;padding:14px 36px;border-radius:30px;font-size:14px;font-weight:bold;letter-spacing:0.04em;box-shadow:0 4px 16px rgba(16,31,48,0.2);">
                  Sign In to Customer Portal &rarr;
                </a>
              </div>

              <p style="margin:24px 0 0 0;font-size:12px;line-height:1.5;color:#83918D;text-align:center;">
                If you did not register for NEXORA, please ignore this email or notify our security team at <a href="mailto:support@nexora.in" style="color:#C6A56B;text-decoration:underline;">support@nexora.in</a>.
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

/**
 * Renders Provider Registration Confirmation (Submission confirmation while pending review).
 */
export function renderProviderRegistrationEmail(
    params: ProviderRegistrationEmailParams
): EmailRenderResult {
    const { fullName, email } = params;
    const subject = "NEXORA — Professional Partner Application Received";

    const text = [
        "PROJECT NEXORA — Verified Local Services & Manpower",
        "===========================================================",
        `Hello ${fullName},`,
        "",
        "Thank you for submitting your application to join NEXORA as a registered service professional.",
        "Your profile, trade details, and KYC credentials have been received and are now queued for administrative verification.",
        "",
        `Registered Email: ${email}`,
        "Current Status:   Pending Document Review",
        "",
        "WHAT HAPPENS NEXT:",
        "1. Our regional compliance desk will verify your identification documents against local municipal standards.",
        "2. Once verified and approved, you will receive an official approval email containing your secure temporary login password.",
        "3. You will then be able to log in, configure your trade skills, and turn on your availability to receive local service leads.",
        "",
        "Bengal IT Hub · NEXORA Operations",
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
              <span style="font-size:11px;font-weight:bold;letter-spacing:0.18em;color:#C6A56B;text-transform:uppercase;display:block;margin-top:4px;">Provider Onboarding Desk</span>
            </td>
          </tr>
          <!-- Body -->
          <tr>
            <td style="padding:36px 32px;">
              <span style="display:inline-block;padding:4px 14px;border-radius:999px;font-size:12px;font-weight:bold;letter-spacing:0.05em;background-color:#182C43;color:#E0C797;margin-bottom:16px;">
                Application Received
              </span>
              <h1 style="margin:0 0 16px 0;font-size:22px;font-weight:800;color:#101F30;line-height:1.3;">
                Application Submitted, ${fullName}!
              </h1>
              <p style="margin:0 0 20px 0;font-size:14px;line-height:1.6;color:#576561;">
                Thank you for applying to become a verified service professional with PROJECT NEXORA. Your details and submitted credentials have been queued for verification by our administrative desk.
              </p>

              <div style="background-color:#FAF8F5;border:1px solid #E9E5DD;border-radius:10px;padding:20px;margin:24px 0;">
                <div style="font-size:12px;font-weight:bold;color:#101F30;margin-bottom:8px;">Application Summary</div>
                <div style="font-size:13px;color:#576561;margin-bottom:4px;">Applicant: <strong>${fullName}</strong></div>
                <div style="font-size:13px;color:#576561;margin-bottom:4px;">Verified Email: <strong>${email}</strong></div>
                <div style="font-size:13px;color:#D97706;font-weight:bold;">Status: In Verification Queue</div>
              </div>

              <h2 style="font-size:15px;font-weight:bold;color:#101F30;margin:24px 0 12px 0;">What happens next?</h2>
              <ol style="margin:0;padding-left:20px;font-size:13px;color:#576561;line-height:1.7;">
                <li>Our regional operations team in Cooch Behar will review your identity and trade qualifications.</li>
                <li>Upon approval, you will receive an official approval email containing your secure temporary login password.</li>
                <li>You can then sign in, complete your first-login password setup, and start accepting local service calls.</li>
              </ol>

              <p style="margin:24px 0 0 0;font-size:12px;line-height:1.5;color:#83918D;">
                Need help or have questions? Contact us anytime at <a href="mailto:support@nexora.in" style="color:#C6A56B;text-decoration:underline;">support@nexora.in</a>.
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
