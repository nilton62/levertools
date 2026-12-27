import { Resend } from "resend";
import nodemailer from "nodemailer";
import type { Config } from "./config.js";
import type { Logger } from "./logger.js";

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
  idempotencyKey?: string;
}

export interface MailSendResult {
  providerMessageId?: string;
}

export interface Mailer {
  send(input: MailMessage): Promise<MailSendResult>;
}

export class MailerError extends Error {
  constructor(
    readonly code: "email_delivery_failed" | "email_not_configured",
    message: string,
    readonly statusCode?: number,
  ) {
    super(message);
    this.name = "MailerError";
  }
}

export function createMailer(config: Config, logger: Logger): Mailer {
  if (config.MAIL_TRANSPORT === "disabled") {
    const send = async (input: MailMessage): Promise<MailSendResult> => {
      logger.warn(
        { event: "mail.disabled", subject: input.subject },
        "MAIL_TRANSPORT=disabled; email not sent",
      );
      throw new MailerError(
        "email_not_configured",
        "El envío de correo no está configurado.",
        503,
      );
    };
    return { send };
  }

  if (config.MAIL_TRANSPORT === "smtp") {
    if (!config.SMTP_URL) {
      return {
        async send() {
          throw new MailerError("email_not_configured", "SMTP_URL no está configurada.", 503);
        },
      };
    }
    const transport = nodemailer.createTransport(config.SMTP_URL);
    return {
      async send(input: MailMessage) {
        const info = await transport.sendMail({
          from: config.MAIL_FROM,
          to: input.to,
          subject: input.subject,
          text: input.text,
          ...(input.html ? { html: input.html } : {}),
          ...(config.MAIL_REPLY_TO ? { replyTo: config.MAIL_REPLY_TO } : {}),
        });
        logger.info(
          { event: "mail.sent", provider: "smtp", providerMessageId: info.messageId },
          "email sent",
        );
        return typeof info.messageId === "string" ? { providerMessageId: info.messageId } : {};
      },
    };
  }

  if (!config.RESEND_API_KEY) {
    return {
      async send() {
        throw new MailerError("email_not_configured", "RESEND_API_KEY no está configurada.", 503);
      },
    };
  }

  const resend = new Resend(config.RESEND_API_KEY);
  return {
    async send(input: MailMessage) {
      let response: Awaited<ReturnType<typeof resend.emails.send>>;
      try {
        response = await resend.emails.send(
          {
            from: config.MAIL_FROM,
            to: input.to,
            subject: input.subject,
            text: input.text,
            ...(input.html ? { html: input.html } : {}),
            ...(config.MAIL_REPLY_TO ? { replyTo: config.MAIL_REPLY_TO } : {}),
          },
          input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : undefined,
        );
      } catch (error) {
        logger.warn(
          { event: "mail.failed", provider: "resend", reason: String(error).slice(0, 300) },
          "Resend request failed",
        );
        throw new MailerError("email_delivery_failed", "No pudimos enviar el correo.", 502);
      }
      if (response.error || !response.data?.id) {
        logger.warn(
          {
            event: "mail.failed",
            provider: "resend",
            statusCode: response.error?.statusCode ?? undefined,
            reason: response.error?.message?.slice(0, 300) ?? "missing message id",
          },
          "Resend rejected email",
        );
        throw new MailerError("email_delivery_failed", "No pudimos enviar el correo.", 502);
      }
      logger.info(
        { event: "mail.sent", provider: "resend", providerMessageId: response.data.id },
        "email sent",
      );
      return { providerMessageId: response.data.id };
    },
  };
}
