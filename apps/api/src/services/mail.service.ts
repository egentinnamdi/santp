import nodemailer, { type Transporter } from "nodemailer";
import { env, getSmtpConfig } from "../config/env.js";
import type { MemberType } from "../models/user.model.js";

let transporterInstance: Transporter | null = null;

function getTransporter(): { transporter: Transporter; from: string } {
  const smtp = getSmtpConfig();
  if (!transporterInstance) {
    transporterInstance = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.port === 465,
      auth: {
        user: smtp.user,
        pass: smtp.pass,
      },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });
  }
  return { transporter: transporterInstance, from: smtp.from };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatCodeSpaced(code: string): string {
  return `${code.slice(0, 3)} ${code.slice(3)}`;
}

function wrapEmailLayout(params: {
  preheader: string;
  bodyHtml: string;
}): string {
  const year = new Date().getFullYear();
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>SANTP EdTech Academy</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f6fb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111111;-webkit-font-smoothing:antialiased;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">
    ${escapeHtml(params.preheader)}
  </div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f4f6fb;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:520px;background-color:#ffffff;border-radius:20px;overflow:hidden;border:1px solid #e6e9f0;">
          <!-- Brand Header -->
          <tr>
            <td style="background-color:#071a52;padding:24px 28px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td>
                    <span style="display:inline-block;font-size:22px;font-weight:800;letter-spacing:-0.4px;color:#ffffff;line-height:1.1;">SANTP</span>
                    <span style="display:block;font-size:12px;font-weight:700;color:#ff7a00;letter-spacing:0.2px;margin-top:2px;">EdTech Academy</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Content -->
          <tr>
            <td style="padding:32px 28px 28px 28px;">
              ${params.bodyHtml}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:20px 28px 26px 28px;border-top:1px solid #e6e9f0;background-color:#fafbfe;">
              <p style="margin:0;font-size:12px;line-height:1.6;color:#5b6472;">
                SANTP EdTech Academy &middot; Innovation &middot; Learning &middot; Development &middot; Excellence
              </p>
              <p style="margin:6px 0 0 0;font-size:11px;line-height:1.5;color:#8a94a6;">
                This is an automated message from noreply@santpedtechacademy.com. Please do not reply directly to this email. &copy; ${year} SANTP EdTech Academy.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export const MailService = {
  async sendVerificationCodeEmail(params: {
    to: string;
    fullName: string;
    code: string;
  }): Promise<void> {
    const { transporter, from } = getTransporter();
    const firstName = params.fullName.trim().split(/\s+/)[0] || "there";
    const spacedCode = formatCodeSpaced(params.code);

    const bodyHtml = `
      <h1 style="margin:0 0 12px 0;font-size:22px;font-weight:800;line-height:1.25;letter-spacing:-0.4px;color:#071a52;">
        Verify your email address
      </h1>
      <p style="margin:0 0 20px 0;font-size:14px;line-height:1.6;color:#4a5568;">
        Hi ${escapeHtml(firstName)},<br /><br />
        Enter the 6-digit verification code below in the SANTP app to verify your email address and complete your registration.
      </p>

      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 22px 0;">
        <tr>
          <td align="center" style="background-color:#eaf0fd;border:1.5px solid #0a47c2;border-radius:16px;padding:22px 16px;">
            <span style="display:inline-block;font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:34px;font-weight:800;letter-spacing:8px;color:#071a52;">
              ${escapeHtml(spacedCode)}
            </span>
          </td>
        </tr>
      </table>

      <p style="margin:0 0 8px 0;font-size:13px;line-height:1.6;color:#5b6472;">
        This code expires in <strong style="color:#111111;">15 minutes</strong>. For your security, never share this code with anyone.
      </p>
      <p style="margin:0;font-size:13px;line-height:1.6;color:#5b6472;">
        If you did not create a SANTP account, you can safely ignore this email.
      </p>
    `;

    await transporter.sendMail({
      from,
      to: params.to,
      subject: `${params.code} is your SANTP verification code`,
      text: [
        `Hi ${firstName},`,
        "",
        `Your SANTP EdTech Academy verification code is: ${params.code}`,
        "",
        "Enter this 6-digit code in the app to complete your registration. It expires in 15 minutes.",
        "",
        "If you did not create a SANTP account, you can safely ignore this email.",
      ].join("\n"),
      html: wrapEmailLayout({
        preheader: `Your SANTP verification code is ${params.code}. Valid for 15 minutes.`,
        bodyHtml,
      }),
    });
  },

  async sendAccountCreatedEmail(params: {
    to: string;
    fullName: string;
    memberType: MemberType;
    department?: string | null;
    registrationNumber?: string | null;
  }): Promise<void> {
    const { transporter, from } = getTransporter();
    const firstName = params.fullName.trim().split(/\s+/)[0] || "there";
    const memberLabel =
      params.memberType === "within"
        ? "Member · Within (UNN)"
        : params.memberType === "outside"
          ? "Member · Outside"
          : "Guest";

    const detailsRows = [
      { label: "Full name", value: params.fullName },
      { label: "Email", value: params.to },
      { label: "Membership", value: memberLabel },
      ...(params.department
        ? [{ label: "Department", value: params.department }]
        : []),
      ...(params.registrationNumber
        ? [{ label: "Reg. number", value: params.registrationNumber }]
        : []),
    ];

    const summaryRowsHtml = detailsRows
      .map(
        (row) => `
        <tr>
          <td style="padding:7px 0;font-size:13px;color:#5b6472;width:120px;vertical-align:top;">${escapeHtml(row.label)}</td>
          <td style="padding:7px 0;font-size:13px;font-weight:700;color:#111111;vertical-align:top;">${escapeHtml(row.value)}</td>
        </tr>`
      )
      .join("");

    const appLink = `${env.APP_URL}/pending`;

    const bodyHtml = `
      <span style="display:inline-block;background-color:#e0f3e0;color:#1c6b1c;font-size:11px;font-weight:800;letter-spacing:0.4px;text-transform:uppercase;padding:6px 12px;border-radius:999px;margin-bottom:14px;">
        Email verified
      </span>
      <h1 style="margin:0 0 12px 0;font-size:22px;font-weight:800;line-height:1.25;letter-spacing:-0.4px;color:#071a52;">
        Welcome to SANTP EdTech Academy!
      </h1>
      <p style="margin:0 0 20px 0;font-size:14px;line-height:1.6;color:#4a5568;">
        Hi ${escapeHtml(firstName)},<br /><br />
        Your email has been verified and your SANTP account has been created successfully. An academy admin is now reviewing your details — we&rsquo;ll notify you as soon as your member pass is confirmed.
      </p>

      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f4f6fb;border-radius:16px;padding:16px 20px;margin:0 0 24px 0;">
        <tr>
          <td>
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
              ${summaryRowsHtml}
              <tr>
                <td style="padding:7px 0;font-size:13px;color:#5b6472;width:120px;vertical-align:top;">Status</td>
                <td style="padding:7px 0;vertical-align:top;">
                  <span style="display:inline-block;background-color:#fff4e8;color:#b85600;font-size:11px;font-weight:800;padding:4px 10px;border-radius:999px;">
                    Pending confirmation
                  </span>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>

      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 16px 0;">
        <tr>
          <td align="center">
            <a href="${escapeHtml(appLink)}" style="display:inline-block;background-color:#0a47c2;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;padding:14px 28px;border-radius:14px;">
              Open SANTP Academy
            </a>
          </td>
        </tr>
      </table>

      <p style="margin:0;font-size:12px;line-height:1.6;color:#5b6472;text-align:center;">
        You can also explore the app as a guest while your profile is being reviewed.
      </p>
    `;

    await transporter.sendMail({
      from,
      to: params.to,
      subject: "Welcome to SANTP EdTech Academy — Account created",
      text: [
        `Hi ${firstName},`,
        "",
        "Your email has been verified and your SANTP EdTech Academy account has been created successfully.",
        "",
        `Full name: ${params.fullName}`,
        `Membership: ${memberLabel}`,
        ...(params.department ? [`Department: ${params.department}`] : []),
        ...(params.registrationNumber
          ? [`Registration number: ${params.registrationNumber}`]
          : []),
        "Status: Pending admin confirmation",
        "",
        `Open SANTP Academy: ${appLink}`,
      ].join("\n"),
      html: wrapEmailLayout({
        preheader:
          "Your email is verified and your SANTP EdTech Academy account is now created.",
        bodyHtml,
      }),
    });
  },

  async sendPasswordResetEmail(params: {
    to: string;
    fullName: string;
    resetUrl: string;
  }): Promise<void> {
    const { transporter, from } = getTransporter();
    const firstName = params.fullName.trim().split(/\s+/)[0] || "there";

    const bodyHtml = `
      <h1 style="margin:0 0 12px 0;font-size:22px;font-weight:800;line-height:1.25;letter-spacing:-0.4px;color:#071a52;">
        Reset your password
      </h1>
      <p style="margin:0 0 22px 0;font-size:14px;line-height:1.6;color:#4a5568;">
        Hi ${escapeHtml(firstName)},<br /><br />
        We received a request to reset the password for your SANTP EdTech Academy account. Click the button below to choose a new password.
      </p>

      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 22px 0;">
        <tr>
          <td align="center">
            <a href="${escapeHtml(params.resetUrl)}" style="display:inline-block;background-color:#0a47c2;color:#ffffff;font-size:15px;font-weight:700;text-decoration:none;padding:15px 32px;border-radius:14px;">
              Reset password
            </a>
          </td>
        </tr>
      </table>

      <p style="margin:0 0 12px 0;font-size:13px;line-height:1.6;color:#5b6472;">
        This link expires in <strong style="color:#111111;">1 hour</strong> and can only be used once. If you didn&rsquo;t request a password reset, you can safely ignore this email &mdash; your password will stay unchanged.
      </p>

      <div style="margin-top:18px;padding:12px 14px;background-color:#f4f6fb;border-radius:12px;">
        <p style="margin:0 0 4px 0;font-size:11px;font-weight:700;color:#5b6472;">
          Button not working? Copy and paste this link into your browser:
        </p>
        <p style="margin:0;font-size:11px;line-height:1.5;word-break:break-all;color:#0a47c2;">
          ${escapeHtml(params.resetUrl)}
        </p>
      </div>
    `;

    await transporter.sendMail({
      from,
      to: params.to,
      subject: "Reset your SANTP EdTech Academy password",
      text: [
        `Hi ${firstName},`,
        "",
        "We received a request to reset your SANTP EdTech Academy password.",
        "",
        `Reset your password here (valid for 1 hour):`,
        params.resetUrl,
        "",
        "If you did not request a password reset, you can safely ignore this email.",
      ].join("\n"),
      html: wrapEmailLayout({
        preheader:
          "Use this link to set a new password for your SANTP account. Valid for 1 hour.",
        bodyHtml,
      }),
    });
  },

  async sendAccountApprovedEmail(params: {
    to: string;
    fullName: string;
    memberType: MemberType;
  }): Promise<void> {
    const { transporter, from } = getTransporter();
    const firstName = params.fullName.trim().split(/\s+/)[0] || "there";
    const memberLabel =
      params.memberType === "within"
        ? "Member · Within"
        : params.memberType === "outside"
          ? "Member · Outside"
          : "Guest";
    const approvedLink = `${env.APP_URL}/approved`;

    const bodyHtml = `
      <span style="display:inline-block;background-color:#e0f3e0;color:#1c6b1c;font-size:11px;font-weight:800;letter-spacing:0.4px;text-transform:uppercase;padding:6px 12px;border-radius:999px;margin-bottom:14px;">
        Membership Confirmed
      </span>
      <h1 style="margin:0 0 12px 0;font-size:22px;font-weight:800;line-height:1.25;letter-spacing:-0.4px;color:#071a52;">
        You&rsquo;re confirmed, ${escapeHtml(firstName)}!
      </h1>
      <p style="margin:0 0 22px 0;font-size:14px;line-height:1.6;color:#4a5568;">
        Great news &mdash; an academy admin has confirmed your profile. Your <strong style="color:#111111;">${escapeHtml(memberLabel)}</strong> tag is now active and you have full member access to SANTP EdTech Academy.
      </p>

      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 16px 0;">
        <tr>
          <td align="center">
            <a href="${escapeHtml(approvedLink)}" style="display:inline-block;background-color:#ff7a00;color:#111111;font-size:15px;font-weight:700;text-decoration:none;padding:15px 32px;border-radius:14px;">
              Open SANTP Home
            </a>
          </td>
        </tr>
      </table>
    `;

    await transporter.sendMail({
      from,
      to: params.to,
      subject: "You’re confirmed! Welcome to SANTP EdTech Academy",
      text: [
        `Hi ${firstName},`,
        "",
        `Great news — an academy admin has confirmed your profile. Your ${memberLabel} tag is now active.`,
        "",
        `Open SANTP Academy: ${approvedLink}`,
      ].join("\n"),
      html: wrapEmailLayout({
        preheader:
          "Your SANTP EdTech Academy membership has been confirmed by an admin.",
        bodyHtml,
      }),
    });
  },
};
