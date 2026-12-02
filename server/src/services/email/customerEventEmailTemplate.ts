export type CustomerEmailEventType =
    | "SERVICE_REQUEST_SUBMITTED"
    | "BOOKING_ACCEPTED"
    | "PROVIDER_ARRIVED"
    | "SERVICE_COMPLETED"
    | "BOOKING_CANCELLED"
    | "PAYMENT_COMPLETED"
    | "PAYMENT_FAILED"
    | "MANPOWER_STATUS_UPDATED"
    | "COMPLAINT_UPDATED";

export interface CustomerEventEmailParams {
    customerName: string;
    eventType: CustomerEmailEventType;
    title: string;
    summary: string;
    actionUrl: string;
}

export interface RenderedCustomerEventEmail {
    subject: string;
    html: string;
    text: string;
}

const EVENT_BADGE_MAP: Record<
    CustomerEmailEventType,
    { label: string; bg: string; color: string }
> = {
    SERVICE_REQUEST_SUBMITTED: {
        label: "Service Request Logged",
        bg: "#101F30",
        color: "#C6A56B",
    },
    BOOKING_ACCEPTED: {
        label: "Provider Assigned & Accepted",
        bg: "#16A34A",
        color: "#FFFFFF",
    },
    PROVIDER_ARRIVED: {
        label: "Provider Arrived",
        bg: "#2563EB",
        color: "#FFFFFF",
    },
    SERVICE_COMPLETED: {
        label: "Service Completed",
        bg: "#16A34A",
        color: "#FFFFFF",
    },
    BOOKING_CANCELLED: {
        label: "Booking Cancelled",
        bg: "#DC2626",
        color: "#FFFFFF",
    },
    PAYMENT_COMPLETED: {
        label: "Payment Confirmed",
        bg: "#16A34A",
        color: "#FFFFFF",
    },
    PAYMENT_FAILED: {
        label: "Payment Issue",
        bg: "#DC2626",
        color: "#FFFFFF",
    },
    MANPOWER_STATUS_UPDATED: {
        label: "Manpower Update",
        bg: "#101F30",
        color: "#C6A56B",
    },
    COMPLAINT_UPDATED: {
        label: "Support Ticket Update",
        bg: "#D97706",
        color: "#FFFFFF",
    },
};

function escapeHtml(value: string): string {
    return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

export function renderCustomerEventEmail(
    params: CustomerEventEmailParams
): RenderedCustomerEventEmail {
    const badge = EVENT_BADGE_MAP[params.eventType] || {
        label: "Account Update",
        bg: "#101F30",
        color: "#C6A56B",
    };

    const safeName = escapeHtml(params.customerName || "Valued Customer");
    const safeTitle = escapeHtml(params.title);
    const safeSummary = escapeHtml(params.summary);
    const safeUrl = escapeHtml(params.actionUrl);

    const subject = `NEXORA — ${params.title}`;
    const text = [
        `Hello ${params.customerName || "Valued Customer"},`,
        "",
        `${badge.label}: ${params.title}`,
        params.summary,
        "",
        `View details in your NEXORA Customer Portal: ${params.actionUrl}`,
        "",
        "Thank you for choosing NEXORA Services & Manpower.",
    ].join("\n");

    const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" /><title>${safeTitle}</title></head>
<body style="margin:0;padding:0;background-color:#F8F6F1;font-family:'Segoe UI',Arial,sans-serif;color:#101F30;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E9E5DD;">
          <tr>
            <td style="background:#101F30;padding:24px 32px;">
              <div style="font-size:18px;font-weight:800;letter-spacing:1.5px;color:#C6A56B;">NEXORA</div>
              <div style="font-size:11px;color:#CBD5E1;margin-top:4px;">Services &amp; Manpower Marketplace</div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 32px;">
              <span style="display:inline-block;padding:5px 12px;border-radius:999px;font-size:11px;font-weight:700;background:${badge.bg};color:${badge.color};">${escapeHtml(badge.label)}</span>
              <h1 style="margin:14px 0 10px;font-size:20px;line-height:1.3;color:#101F30;">${safeTitle}</h1>
              <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#334155;">Hello ${safeName},</p>
              <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#334155;">${safeSummary}</p>
              <a href="${safeUrl}" style="display:inline-block;padding:12px 22px;border-radius:10px;background:#C6A56B;color:#0A1420;text-decoration:none;font-size:13px;font-weight:800;">Open Customer Portal</a>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px;background:#F8F6F1;border-top:1px solid #E9E5DD;font-size:11px;color:#64748B;">
              This is an automated service update from NEXORA. Do not share passwords or OTPs with anyone over email.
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
