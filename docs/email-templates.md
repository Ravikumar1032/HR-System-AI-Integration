# Email Templates

## Purpose

The Email Templates module provides a central library of transactional email templates used throughout the system — offer letters, leave approval notifications, onboarding welcome emails, payslip delivery, and more. Templates support dynamic variables (e.g. `{{employeeName}}`, `{{joiningDate}}`) and can be previewed and tested before use.

## Routes

| Route | Page |
|---|---|
| `/email-templates` | Template library — list, create, edit, delete, test |
| `/email-logs` | Log of all sent emails with status |

## Key Features

### Template Library (`/email-templates`)
- List all templates with: Name, Subject, Trigger Event, Last Updated
- Create/Edit dialog:
  - Template name (internal identifier)
  - Subject line (supports `{{variables}}`)
  - Body (HTML or plain text with `{{variable}}` placeholders)
  - Trigger event type (e.g. `offer_letter`, `leave_approved`, `payslip`, `onboarding`)
- Delete with confirmation dialog

### Variable System
Templates use `{{variableName}}` syntax. Variables are substituted at send-time depending on the trigger event:

| Variable | Available in |
|---|---|
| `{{employeeName}}` | All employee-related templates |
| `{{employeeId}}` | All employee templates |
| `{{joiningDate}}` | Offer letter, onboarding |
| `{{department}}` | Most templates |
| `{{designation}}` | Most templates |
| `{{leaveType}}` | Leave notifications |
| `{{fromDate}}`, `{{toDate}}` | Leave notifications |
| `{{grossSalary}}`, `{{netSalary}}` | Payslip |
| `{{month}}`, `{{year}}` | Payslip |

### Preview & Test
- `POST /api/email-templates/:id/preview` — renders the template with sample variable values, returns HTML
- `POST /api/email-templates/:id/test` — sends the rendered template to a specified test email address using Resend

### Email Logs (`/email-logs`)
- Lists all sent emails: recipient, template used, subject, status (`sent` / `failed`), timestamp
- Click a log entry to see the rendered email body
- Failed emails show the error reason
- Delete log entries to clean up

## API

| Endpoint | Description |
|---|---|
| `GET /api/email-templates` | List all templates |
| `GET /api/email-templates/:id` | Get single template |
| `POST /api/email-templates` | Create a template |
| `PUT /api/email-templates/:id` | Update template |
| `DELETE /api/email-templates/:id` | Delete template |
| `POST /api/email-templates/:id/preview` | Render template with sample data, returns HTML |
| `POST /api/email-templates/:id/test` | Send test email |
| `GET /api/email-logs` | List sent email logs |
| `GET /api/email-logs/:id` | Get single log entry with full rendered body |
| `DELETE /api/email-logs/:id` | Delete a log entry |

## Key Files

| File | Role |
|---|---|
| `client/src/pages/email-templates.tsx` | Template library UI |
| `client/src/pages/email-logs.tsx` | Email delivery log |
| `shared/schema.ts` — `emailTemplates`, `emailLogs` | DB tables |
| `server/routes.ts` — email template and log routes | Backend handlers |

## Integration Notes

- Email delivery uses **Resend** as the provider. The Resend API key must be set as an environment variable (`RESEND_API_KEY`).
- If Resend is not configured, test sends will fail silently (or return an error message).
- The system sends emails automatically for certain events (e.g. leave approved, payslip generated) only when a matching template exists for that trigger event and an email integration is active.
- Email logs track both successful deliveries and failures so admins can troubleshoot delivery issues.
- Template bodies support full HTML; the preview endpoint returns the rendered HTML for display in an iframe.
