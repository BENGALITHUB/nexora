export type KycStatusType =
    | "submitted"
    | "under_review"
    | "approved"
    | "rejected"
    | "resubmission_required";

export interface KycEmailContent {
    subject: string;
    html: string;
    text: string;
}

export interface KycEmailParams {
    providerName: string;
    status: KycStatusType;
    remarks?: string;
    resubmissionInstructions?: string;
    submittedAt?: string;
    credentials?: {
        email: string;
        temporaryPassword?: string;
        expiresDays?: number;
        loginUrl?: string;
    };
}

export function renderKycEmail(params: KycEmailParams): KycEmailContent {
    const { providerName, status, remarks, resubmissionInstructions, credentials } = params;

    let subject = "";
    let headline = "";
    let badgeBg = "#101F30";
    let badgeText = "#C6A56B";
    let messageBody = "";
    let actionTip = "";

    switch (status) {
        case "submitted":
            subject = "NEXORA — KYC Verification Documents Received";
            headline = "KYC Application Submitted";
            badgeBg = "#101F30";
            badgeText = "#C6A56B";
            messageBody = `Thank you for submitting your identity and trade verification documents to PROJECT NEXORA. Your application has been logged into our verification queue. Our regional operations team in Cooch Behar will review your credentials against municipal standards.`;
            actionTip = `No further action is required from you right now. You can track your verification status live in your Provider Dashboard.`;
            break;

        case "under_review":
            subject = "NEXORA — Your KYC Documents Are Now Under Active Review";
            headline = "KYC Verification Under Review";
            badgeBg = "#182C43";
            badgeText = "#E0C797";
            messageBody = `Your submitted identification credentials and trade licensing records are currently being reviewed by a NEXORA verification officer. This step ensures safety, compliance, and consumer confidence across Dinhata and Cooch Behar.`;
            actionTip = `Review typically takes 24 to 48 hours on business days. We will notify you immediately once a final decision is made.`;
            break;

        case "approved":
            subject = "NEXORA — Congratulations! Your KYC Has Been Approved";
            headline = "KYC Verified & Approved";
            badgeBg = "#16A34A";
            badgeText = "#FFFFFF";
            messageBody = `Congratulations, ${providerName}! Your documents have been thoroughly verified and approved. Your NEXORA professional account is now officially ACTIVE. You are now eligible to receive local doorstep service requests matching your registered trades and working hours.`;
            actionTip = `Log in to your Provider Dashboard with your credentials below, change your temporary password, turn on your Availability switch, and get ready to accept service requests.`;
            break;

        case "rejected":
            subject = "NEXORA — KYC Application Decision: Action Required";
            headline = "KYC Verification Unsuccessful";
            badgeBg = "#DC2626";
            badgeText = "#FFFFFF";
            messageBody = `We regret to inform you that your recent KYC document submission could not be verified by our administrative desk. Reason provided by the review officer: "${remarks || "Document details did not match or were unreadable."}".`;
            actionTip = `Please log in to your Provider Dashboard under 'KYC Verification' to review the officer's remarks and correct your details.`;
            break;

        case "resubmission_required":
            subject = "NEXORA — Additional Documents Required for KYC Verification";
            headline = "KYC Resubmission Required";
            badgeBg = "#D97706";
            badgeText = "#FFFFFF";
            messageBody = `Our verification team requires additional or clearer copies of your credentials before approving your account. Officer remarks: "${remarks || "Clearer document copy required."}".`;
            actionTip = resubmissionInstructions || `Please log in to your Provider Dashboard > KYC Verification, and upload high-resolution, uncropped photos of the requested documents.`;
            break;
    }

    const credentialsText =
        status === "approved" && credentials
            ? credentials.temporaryPassword
                ? [
                      "",
                      "YOUR PROVIDER LOGIN CREDENTIALS:",
                      "------------------------------------------------",
                      `Login Email:        ${credentials.email}`,
                      `Temporary Password: ${credentials.temporaryPassword}`,
                      `Validity:           ${credentials.expiresDays || 7} days`,
                      "",
                      "IMPORTANT SECURITY REQUIREMENT:",
                      "You must change this temporary password immediately after your first successful login.",
                      "",
                  ].join("\n")
                : [
                      "",
                      "LOGIN NOTICE:",
                      "------------------------------------------------",
                      `Login Email: ${credentials.email}`,
                      "Your existing login password remains active.",
                      "",
                  ].join("\n")
            : "";

    const text = [
        "NEXORA — Verified Local Services & Manpower",
        "================================================",
        `Hello ${providerName},`,
        "",
        headline,
        "------------------------------------------------",
        messageBody,
        credentialsText,
        `Next Step: ${actionTip}`,
        "",
        "Access your Provider Dashboard anytime at:",
        status === "approved" && credentials?.loginUrl
            ? credentials.loginUrl
            : "https://nexora.in/provider/kyc",
        "",
        "Bengal IT Hub · NEXORA Support Desk",
        "Dinhata & Cooch Behar, West Bengal",
    ].join("\n");

    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
</head>
<body style="margin:0;background:#F2EFE9;color:#101F30;font-family:'Manrope',Arial,Helvetica,sans-serif;-webkit-font-smoothing:antialiased">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F2EFE9;padding:32px 14px">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#F8F6F1;border-radius:24px;overflow:hidden;border:1px solid #E5DED1;box-shadow:0 12px 40px rgba(16,31,48,0.06)">
          <!-- Brand Header -->
          <tr>
            <td style="background:#101F30;padding:32px 40px;text-align:center">
              <div style="color:#C6A56B;font-family:Georgia,serif;font-size:30px;letter-spacing:6px;font-weight:bold">NEXORA</div>
              <div style="color:#F8F6F1;font-size:11px;letter-spacing:2px;margin-top:6px;text-transform:uppercase">Provider Verification Desk · Dinhata & Cooch Behar</div>
            </td>
          </tr>

          <!-- Content Body -->
          <tr>
            <td style="padding:40px 40px 24px">
              <div style="display:inline-block;padding:6px 14px;border-radius:100px;background:${badgeBg};color:${badgeText};font-size:11px;font-weight:bold;letter-spacing:1px;text-transform:uppercase;margin-bottom:18px">
                ${headline}
              </div>

              <h1 style="margin:0 0 16px;font-family:Georgia,serif;font-size:26px;line-height:34px;color:#101F30">
                Dear ${providerName},
              </h1>

              <p style="margin:0 0 20px;font-size:15px;line-height:26px;color:#576561">
                ${messageBody}
              </p>

              ${
                  status === "approved" && credentials
                      ? credentials.temporaryPassword
                          ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#FAF8F5;border:1px solid #E0C797;border-left:4px solid #C6A56B;border-radius:10px;margin:24px 0;">
                              <tr>
                                <td style="padding:20px;">
                                  <div style="font-size:11px;font-weight:bold;text-transform:uppercase;letter-spacing:0.12em;color:#9E7F46;margin-bottom:12px;">
                                    Your Provider Login Credentials
                                  </div>
                                  <div style="margin-bottom:10px;">
                                    <span style="font-size:12px;color:#83918D;display:block;">Login Email:</span>
                                    <strong style="font-size:15px;color:#101F30;font-family:Consolas,monospace;">${credentials.email}</strong>
                                  </div>
                                  <div style="margin-bottom:12px;">
                                    <span style="font-size:12px;color:#83918D;display:block;">Secure Temporary Password:</span>
                                    <span style="display:inline-block;padding:6px 14px;background-color:#101F30;color:#E0C797;border-radius:6px;font-family:Consolas,monospace;font-size:17px;font-weight:bold;letter-spacing:0.08em;margin-top:4px;">
                                      ${credentials.temporaryPassword}
                                    </span>
                                  </div>
                                  <div style="font-size:12px;color:#B45309;background-color:#FEF3C7;padding:8px 12px;border-radius:6px;line-height:1.4;">
                                    ⚠️ <strong>Security Requirement:</strong> Valid for <strong>${credentials.expiresDays || 7} days</strong>. You must change this temporary password immediately after your first login.
                                  </div>
                                </td>
                              </tr>
                            </table>`
                          : `<div style="background-color:#FAF8F5;border:1px solid #E9E5DD;border-radius:10px;padding:16px;margin:20px 0;font-size:13px;color:#576561;">
                              Login Email: <strong>${credentials.email}</strong><br>
                              Your existing password remains active. Use 'Forgot Password' if you need a reset.
                            </div>`
                      : ""
              }

              ${
                  remarks && (status === "rejected" || status === "resubmission_required")
                      ? `<div style="margin:20px 0;background:#FAF8F5;border:1px solid #E9E5DD;border-left:4px solid ${status === "rejected" ? "#DC2626" : "#D97706"};border-radius:12px;padding:16px 20px">
                          <strong style="display:block;color:#101F30;font-size:13px;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:4px">Officer Remarks:</strong>
                          <span style="color:#576561;font-size:14px;line-height:22px">${remarks}</span>
                        </div>`
                      : ""
              }

              <!-- Action Card -->
              <div style="margin:24px 0;background:#FFFFFF;border:1px solid #E9E5DD;border-radius:16px;padding:20px 24px">
                <strong style="color:#9E7F46;font-size:12px;letter-spacing:1px;text-transform:uppercase;display:block;margin-bottom:6px">Next Action:</strong>
                <p style="margin:0;color:#101F30;font-size:14px;line-height:22px;font-weight:600">
                  ${actionTip}
                </p>
              </div>

              <!-- Button CTA -->
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin:28px 0 10px">
                <tr>
                  <td align="center" style="border-radius:100px;background:#101F30">
                    <a href="${status === "approved" && credentials?.loginUrl ? credentials.loginUrl : "https://nexora.in/provider/kyc"}" style="display:inline-block;padding:14px 32px;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:bold;border-radius:100px">
                      ${status === "approved" ? "Sign In to Provider Portal →" : "Open Provider KYC Desk →"}
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Security Notice -->
          <tr>
            <td style="padding:0 40px 28px">
              <div style="background:#FAF8F5;border-radius:12px;padding:14px 18px;border:1px solid #E9E5DD;color:#83918D;font-size:12px;line-height:19px">
                <strong>Important Security Notice:</strong> NEXORA will never ask you for your passwords, OTP codes, or full bank PIN numbers by email or phone. Sensitive identity documents are stored in encrypted private storage.
              </div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:24px 40px 36px;text-align:center;color:#83918D;font-size:12px;line-height:20px;border-top:1px solid #E5DED1">
              <strong>PROJECT NEXORA</strong> · Location-Based Local Services & Manpower Marketplace<br>
              Bengal IT Hub · Cooch Behar & Dinhata Corridor, West Bengal, India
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
