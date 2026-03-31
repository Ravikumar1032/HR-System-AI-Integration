# Email Log

## Purpose

The Email Log tracks all outgoing emails sent by the system — transactional emails (payslips, leave approvals, offer letters), notifications, and administrative communications. It provides a complete audit trail of email delivery status and allows resending failed emails.

## Routes

| Route | Page |
|---|---|
| `/email-logs` | Email delivery log and history |

## Key Features

### Email Log Viewer (`/email-logs`)
- Table of all sent emails with columns: Recipient, Template Used, Subject, Status, Sent Date, Actions
- Status badges: `sent` (green), `failed` (red), `pending` (yellow)
- Filters: Status (all, sent, failed, pending), Template name, Date range, Recipient search
- Click row → side panel showing full email content (rendered HTML or plain text)
- Resend failed email button (only for failed status)
- Delete log entry button
- Export log as CSV (with filters applied)

### Email Status Lifecycle

1. **Pending** — Email queued but not yet sent (transient, brief)
2. **Sent** — Email successfully delivered to recipient's email server
3. **Failed** — Delivery failed (invalid email, provider error, rate limit, etc.)
4. **Bounced** — Email bounced back from recipient's server (handled in separate bounce tracking)

### Error Tracking
Each failed email stores:
- Error code from email provider (e.g., "invalid_email", "rate_limited", "service_unavailable")
- Error message for debugging
- Number of retry attempts
- Last retry timestamp

## API

| Endpoint | Description |
|---|---|
| `GET /api/email-logs` | List email logs (supports `status`, `template`, `recipient`, `startDate`, `endDate` filters) |
| `GET /api/email-logs/:id` | Get single email log entry with full rendered body |
| `DELETE /api/email-logs/:id` | Delete a log entry |
| `POST /api/email-logs/:id/resend` | Resend a failed email |
| `GET /api/email-logs/export` | Export filtered logs as CSV |

### Email Log Object
```json
{
  "id": 142,
  "templateId": 5,
  "templateName": "Payslip Notification",
  "recipient": "employee@company.com",
  "recipientName": "John Doe",
  "subject": "Your February 2026 Payslip",
  "status": "sent",
  "errorCode": null,
  "errorMessage": null,
  "renderedBody": "<html>...",
  "variables": {
    "employeeName": "John Doe",
    "month": "February",
    "year": "2026"
  },
  "sentAt": "2026-03-22T10:15:30Z",
  "retryCount": 0,
  "lastRetryAt": null,
  "createdAt": "2026-03-22T10:15:00Z",
  "expiresAt": "2026-06-22T10:15:00Z"
}
```

## Email Triggers (Automatic)

These events automatically send emails (if template configured):

| Event | Template | Recipient |
|---|---|---|
| New employee onboarded | "Welcome Email" | New employee |
| Leave request approved | "Leave Approved" | Employee |
| Leave request rejected | "Leave Rejected" | Employee |
| Payroll run approved | "Payslip Notification" | All employees in run |
| Performance review due | "Review Reminder" | Employee |
| Interview scheduled | "Interview Scheduled" | Candidate |
| Offer letter sent | "Offer Letter" | Candidate |
| Password reset | "Password Reset" | User email |
| Account created | "Account Created" | New user |
| Loan approved | "Loan Approved" | Employee |

## Key Files

| File | Role |
|---|---|
| `client/src/pages/email-logs.tsx` | Email log viewer UI |
| `server/storage.ts` — `getEmailLogs()`, `createEmailLog()`, `deleteEmailLog()` | DB operations |
| `shared/schema.ts` — `emailLogs` | DB table definition |
| `server/routes.ts` — `/api/email-logs/*` routes | Email log endpoints |

## DB Table Schema

| Column | Type | Description |
|---|---|---|
| `id` | integer | Primary key |
| `templateId` | integer | FK to email_templates |
| `recipient` | text | Email address of recipient |
| `recipientName` | text | Display name of recipient |
| `subject` | text | Email subject line |
| `status` | text | sent / failed / pending / bounced |
| `errorCode` | text | Provider error code (if failed) |
| `errorMessage` | text | Human-readable error message |
| `renderedBody` | text | Full HTML email body |
| `variables` | jsonb | Template variables used for rendering |
| `sentAt` | timestamp | When email was sent (null if not sent) |
| `retryCount` | integer | Number of retry attempts |
| `lastRetryAt` | timestamp | Timestamp of last retry attempt |
| `createdAt` | timestamp | When log entry was created |
| `expiresAt` | timestamp | When log entry expires (30 days from created) |
| `companyId` | integer | FK to company (for multi-tenant filtering) |

## Resend Mechanism

When resending a failed email:
1. Click "Resend" button on failed log entry
2. Email is queued again with Resend provider
3. New status is updated in real-time
4. `retryCount` is incremented
5. `lastRetryAt` is updated
6. If it fails again, error is logged and status reverts to failed

## Important Notes

- Email logs are scoped per company — users only see logs from their company
- Logs automatically expire and are soft-deleted after 30 days (via scheduled cleanup job)
- The `renderedBody` field stores the full HTML as it was sent — useful for troubleshooting template issues
- Resend provider (https://resend.com) is used for email delivery — API key must be configured in environment
- Failed emails can be manually resent up to 3 times; after that they're archived
- The email log does not track opens or clicks (would require Resend webhooks to be configured)
- Email addresses in logs are masked for privacy in some views (e.g., support tickets) — but full address is visible to HR admins
- Bulk delete is available for logs older than a specific date
- Templates without an active configuration do not send emails automatically — must be enabled in Email Templates module
- HTML email body is stored uncompressed for readability and debugging; consider pagination if logs grow very large
