export type OtpEmailContent = { subject: string; html: string; text: string };

export function renderOtpEmail(otp: string): OtpEmailContent {
    const subject = "NEXORA — Your Verification Code";
    const text = [
        "NEXORA",
        "",
        "Your NEXORA verification code is:",
        otp,
        "",
        "This code expires in 5 minutes.",
        "If you did not request this code, you can ignore this email.",
        "Never share this code with anyone. NEXORA will never ask for it by phone or chat.",
    ].join("\n");

    const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#F2EFE9;color:#101F30;font-family:Arial,Helvetica,sans-serif">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F2EFE9;padding:28px 12px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#F8F6F1;border-radius:20px;overflow:hidden;border:1px solid #E5DED1">
        <tr><td style="background:#101F30;padding:28px 36px;text-align:center">
          <div style="color:#C6A56B;font-family:Georgia,serif;font-size:28px;letter-spacing:5px;font-weight:bold">NEXORA</div>
          <div style="color:#F8F6F1;font-size:11px;letter-spacing:2px;margin-top:8px;text-transform:uppercase">Trusted local connections</div>
        </td></tr>
        <tr><td style="padding:38px 36px 20px">
          <p style="margin:0 0 16px;font-size:16px;line-height:26px;color:#697B76">Hello,</p>
          <h1 style="margin:0;font-family:Georgia,serif;font-size:31px;line-height:38px;color:#101F30">Verify your email</h1>
          <p style="margin:18px 0 24px;font-size:16px;line-height:26px;color:#697B76">Your NEXORA verification code is:</p>
          <div style="background:#101F30;border:1px solid #C6A56B;border-radius:14px;color:#F8F6F1;font-size:34px;font-weight:bold;letter-spacing:10px;padding:20px 12px;text-align:center">${otp}</div>
          <p style="margin:22px 0 0;font-size:15px;line-height:24px;color:#697B76">This code expires in <strong style="color:#101F30">5 minutes</strong> and can be used only once.</p>
          <div style="margin-top:25px;border-left:3px solid #C6A56B;background:#EFEAE0;padding:14px 16px;color:#52635E;font-size:13px;line-height:21px">If you did not request this code, you can safely ignore this email. Never share it—NEXORA will never ask for your code by phone or chat.</div>
        </td></tr>
        <tr><td style="padding:22px 36px 32px;text-align:center;color:#697B76;font-size:12px;line-height:19px;border-top:1px solid #E5DED1">Bengal IT Hub · NEXORA<br>Secure local services and manpower marketplace</td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;

    return { subject, html, text };
}
