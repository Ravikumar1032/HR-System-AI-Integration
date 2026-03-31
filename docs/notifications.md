# Notifications

## Purpose

The Notifications module provides in-app notifications for important HR events — leave approvals, payslip delivery, interview schedules, onboarding tasks, review reminders. Notifications can be marked as read and are displayed in the sidebar and a dedicated notification center.

## Routes

| Route | Page |
|---|---|
| `/notifications` | Notification center (list of all notifications) |

## Key Features

### Notification Center (`/notifications`)
- List all notifications (newest first)
- Filter by type: All, Leave, Payroll, Recruitment, Performance, System
- Filter by status: All, Unread, Read
- Search by content
- Mark single notification as read / mark all as read
- Bulk delete old notifications
- Notifications auto-clear after 30 days

### Sidebar Badge
- Red badge in sidebar showing unread notification count
- Updates in real-time as notifications are read or new ones arrive
- Clicking the badge navigates to notification center

### Notification Types

| Type | Trigger | Example |
|---|---|---|
| `leave_approved` | Manager approves employee's leave request | "Your leave request (15-17 Mar) has been approved" |
| `leave_rejected` | Manager rejects leave | "Your leave request has been rejected: Better timing" |
| `payslip_generated` | Payroll run is approved | "Your February 2026 payslip is ready" |
| `review_due` | Performance review period starts | "Your annual review is due by Mar 31" |
| `interview_scheduled` | New interview assigned | "You have an interview with John Doe on Mar 24" |
| `offer_received` | Offer letter is sent | "You have received an offer letter" |
| `onboarding_task` | New onboarding task assigned | "Complete your bank details in Onboarding" |
| `loan_approved` | Salary loan is approved | "Your loan request has been approved" |

## API

| Endpoint | Description |
|---|---|
| `GET /api/notifications` | Get all notifications for current user |
| `GET /api/notifications/count` | Get unread notification count (for sidebar badge) |
| `GET /api/notifications/unread-count` | Alias for count endpoint |
| `PATCH /api/notifications/read` | Mark multiple notifications as read (body: `{ ids: [1,2,3] }`) |
| `PATCH /api/notifications/:id/read` | Mark single notification as read |
| `POST /api/notifications/mark-all-read` | Mark all notifications as read |

### Notification Object Shape
```json
{
  "id": 42,
  "userId": 5,
  "type": "leave_approved",
  "title": "Leave Approved",
  "message": "Your leave request (15-17 Mar) has been approved",
  "relatedEntityType": "leave_request",
  "relatedEntityId": 12,
  "isRead": false,
  "createdAt": "2026-03-22T09:15:00Z"
}
```

## DB Table

| Column | Type | Description |
|---|---|---|
| `id` | integer | Primary key |
| `userId` | integer | FK to users table |
| `type` | text | Notification type (leave_approved, payslip_generated, etc.) |
| `title` | text | Short title |
| `message` | text | Full notification message |
| `relatedEntityType` | text | Type of entity (leave_request, payroll_run, etc.) |
| `relatedEntityId` | integer | ID of related entity (optional) |
| `isRead` | boolean | Read status |
| `createdAt` | timestamp | When notification was created |
| `expiresAt` | timestamp | Auto-delete after 30 days |

## Key Files

| File | Role |
|---|---|
| `client/src/pages/notifications.tsx` | Notification center UI |
| `client/src/components/app-sidebar.tsx` | Sidebar notification badge (line ~30) |
| `server/storage.ts` — `getNotifications()`, `createNotification()`, `markAsRead()` | DB operations |
| `shared/schema.ts` — `notifications` | DB table definition |
| `server/routes.ts` — `/api/notifications/*` routes | Notification endpoints |

## How Notifications Are Created

Notifications are created automatically when certain events occur in the system. The backend calls `createNotification()` after successful operations. For example:

- **Leave Approved**: `POST /api/leave/requests/:id/approve` triggers notification to the employee
- **Payslip Generated**: `POST /api/payroll/runs/:id/process` triggers notification to all employees in the run
- **Review Due**: Scheduled job (if configured) sends notifications at review start date
- **Interview Scheduled**: `POST /api/recruitment/interviews` triggers notification to candidate

## Important Notes

- Notifications are user-scoped — users only see their own notifications
- Notifications are soft-deleted (marked expired) after 30 days via a scheduled cleanup job
- The sidebar badge (`/api/notifications/count`) is polled every 60 seconds by the frontend
- There is no push notification service; all notifications are in-app only
- Clicking a notification with a `relatedEntityId` should navigate to that entity (e.g. click a leave notification → go to `/leave/requests/:id`)
- Email notifications (in addition to in-app) are sent only if the Email Templates module is configured with matching templates
- Notification type is extensible — new types can be added without schema changes
