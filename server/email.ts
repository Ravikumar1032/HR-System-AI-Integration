import { db } from "./db";
import { emailTemplates, emailLogs } from "../shared/schema";
import { eq, sql } from "drizzle-orm";

const EMAIL_FROM = process.env.EMAIL_FROM || "onboarding@resend.dev";

function renderTemplate(html: string, variables: Record<string, string>): string {
  return html.replace(/\{\{(\w+)\}\}/g, (_, key) => variables[key] ?? `{{${key}}}`);
}

export async function sendEmail(opts: {
  to: string;
  subject: string;
  html: string;
  companyId?: number;
  templateId?: number;
  relatedToType?: string;
  relatedToId?: number;
}) {
  const logData = {
    companyId: opts.companyId,
    templateId: opts.templateId,
    toEmail: opts.to,
    subject: opts.subject,
    bodyHtml: opts.html,
    status: "queued" as const,
    relatedToType: opts.relatedToType,
    relatedToId: opts.relatedToId,
  };

  const [log] = await db.insert(emailLogs).values(logData as any).returning();

  try {
    if (process.env.RESEND_API_KEY) {
      const { Resend } = await import("resend");
      const resend = new Resend(process.env.RESEND_API_KEY);
      const result = await resend.emails.send({
        from: EMAIL_FROM,
        to: opts.to,
        subject: opts.subject,
        html: opts.html,
      });
      // FIX #1: Use parameterized query to prevent SQL injection
      const providerId = result.data?.id || "";
      await db.execute(
        sql`UPDATE email_logs SET status = 'sent', sent_at = NOW(), provider_message_id = ${providerId} WHERE id = ${log.id}`
      );
    } else {
      if (process.env.NODE_ENV !== "production") {
        console.log(`📧 [Email Mock] To: ${opts.to} | Subject: ${opts.subject}`);
      }
      // FIX #1: Use parameterized query to prevent SQL injection
      await db.execute(
        sql`UPDATE email_logs SET status = 'sent', sent_at = NOW() WHERE id = ${log.id}`
      );
    }
    return { success: true, logId: log.id };
  } catch (err: any) {
    const errMsg = String(err.message || err);
    // FIX #1: Use parameterized query to prevent SQL injection
    await db.execute(
      sql`UPDATE email_logs SET status = 'failed', error_message = ${errMsg} WHERE id = ${log.id}`
    );
    return { success: false, error: err.message, logId: log.id };
  }
}

export async function sendTemplateEmail(opts: {
  slug: string;
  to: string;
  variables: Record<string, string>;
  companyId?: number;
  relatedToType?: string;
  relatedToId?: number;
}) {
  const [template] = await db.select().from(emailTemplates).where(eq(emailTemplates.slug, opts.slug)).limit(1);
  if (!template) {
    console.warn(`Email template not found: ${opts.slug}`);
    return { success: false, error: "Template not found" };
  }

  const subject = renderTemplate(template.subject, opts.variables);
  const html = renderTemplate(template.bodyHtml, opts.variables);

  return sendEmail({
    to: opts.to,
    subject,
    html,
    companyId: opts.companyId,
    templateId: template.id,
    relatedToType: opts.relatedToType,
    relatedToId: opts.relatedToId,
  });
}
