import nodemailer from "nodemailer";

export function createSmtpMailer() {
  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT ?? 587);
  const user = process.env.SMTP_USER?.trim();
  const password = process.env.SMTP_PASSWORD;
  if (!host || !user || !password) {
    throw new Error("SMTP_HOST, SMTP_USER and SMTP_PASSWORD are required");
  }
  if (!Number.isSafeInteger(port) || port < 1 || port > 65535) {
    throw new Error("SMTP_PORT_INVALID");
  }

  return {
    from: process.env.MAIL_FROM?.trim() || user,
    transport: nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      requireTLS: port !== 465,
      auth: { user, pass: password },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
      disableFileAccess: true,
      disableUrlAccess: true,
    }),
  };
}

export async function sendSmtpEmail(message: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}) {
  const { transport, from } = createSmtpMailer();
  const result = await transport.sendMail({ ...message, from });
  if (result.accepted.length === 0) {
    throw new Error("SMTP_RECIPIENT_NOT_ACCEPTED");
  }
  return { messageId: result.messageId };
}
