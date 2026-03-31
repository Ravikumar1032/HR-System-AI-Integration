# Onboarding

## Purpose

The Onboarding module manages the new employee onboarding workflow — assigning tasks to new hires, tracking completion, and automating welcome communications. It ensures all critical setup steps (bank details, tax documents, training, equipment) are completed before or soon after the employee joins.

## Routes

| Route | Page |
|---|---|
| `/onboarding` | Onboarding task management (HR view) |
| `/onboarding/my-tasks` | My onboarding tasks (employee view) |

## Key Features

### HR Onboarding Dashboard (`/onboarding`)
- List all active onboarding workflows (grouped by employee)
- Columns: Employee Name, Joining Date, Status (In Progress / Completed), Tasks Completed (x/y), Due Date, Actions
- Create onboarding workflow dialog: select employee, select template or manual add tasks
- Task assignment: assign to employee or department
- Track completion: mark tasks as complete, reassign, add comments
- Bulk actions: mark all tasks complete, send reminders

### Employee Onboarding (`/onboarding/my-tasks`)
- My onboarding tasks list: shows assigned tasks with completion status, due dates, and descriptions
- Task types:
  - `info_collection` — fill in personal/bank/tax info (links to employee profile edit)
  - `document_submission` — upload required documents (ID proof, address proof, etc.)
  - `training` — complete training modules
  - `policy_acknowledgment` — read and sign off on company policies
  - `equipment_handover` — IT equipment (laptop, phone, badge)
  - `system_access` — email setup, system credentials
  - `welcome_meeting` — initial meeting with manager
- Mark task as complete when done
- Comment on tasks for clarification
- See deadline and time remaining

### Onboarding Templates
- Pre-built templates (e.g. "Standard Onboarding", "Engineering Onboarding", "Sales Onboarding")
- Each template lists default tasks to assign to new hires
- HR can create custom templates
- Templates are reusable across employees

## API

| Endpoint | Description |
|---|---|
| `GET /api/onboarding/tasks` | Get onboarding tasks for current user (employee) |
| `GET /api/employees/:id/onboarding` | Get onboarding tasks for a specific employee |
| `POST /api/onboarding/tasks` | Create a new onboarding task |
| `PATCH /api/onboarding/tasks/:id` | Update task (mark complete, reassign, comment) |
| `DELETE /api/onboarding/tasks/:id` | Delete task |

### Onboarding Task Object
```json
{
  "id": 3,
  "employeeId": 5,
  "taskType": "info_collection",
  "title": "Complete Bank Details",
  "description": "Add your bank account info for salary deposit",
  "assignedTo": 5,
  "dueDate": "2026-03-25",
  "isComplete": false,
  "completedAt": null,
  "comments": [],
  "relatedLink": "/employees/5/edit?section=bank"
}
```

## Key Files

| File | Role |
|---|---|
| `client/src/pages/onboarding.tsx` | HR onboarding dashboard |
| `client/src/pages/onboarding/my-tasks.tsx` | Employee onboarding tasks view |
| `server/storage.ts` — `getOnboardingTasks()`, `createOnboardingTask()`, `updateTask()` | DB layer |
| `shared/schema.ts` — `onboardingTasks`, `onboardingTemplates` | DB tables |
| `server/routes.ts` — onboarding routes | Onboarding endpoints |

## Onboarding Task Types

| Type | Purpose | Typical Deadline |
|---|---|---|
| `info_collection` | Fill in personal, bank, tax details | Day 1 |
| `document_submission` | Upload ID, address proof, education docs | Day 2–3 |
| `training` | Complete mandatory training (security, compliance) | Day 3–5 |
| `policy_acknowledgment` | Read and sign off on company policies | Day 1 |
| `equipment_handover` | Receive laptop, phone, office badge | Day 1 |
| `system_access` | Email, VPN, and tool access setup | Day 1 |
| `welcome_meeting` | Initial 1:1 with manager | Day 1 |
| `mentor_assignment` | Assign buddy/mentor | Day 1 |
| `department_intro` | Meet team members | Day 2 |

## Important Notes

- When a new employee is created, an onboarding workflow is automatically initiated (uses the default template if configured)
- Tasks are tracked in `onboarding_tasks` table; completion status is in the `isComplete` and `completedAt` fields
- The `relatedLink` field can point to related sections of the app (e.g. edit employee profile, upload document)
- Onboarding templates are stored in `onboarding_templates` and are company-scoped
- Overdue tasks (due date < today and isComplete = false) are highlighted in red
- Email reminders can be sent to employees about pending tasks (requires email templates to be configured)
- HR can mark all tasks as complete in bulk for employees who have completed onboarding externally
- Once all tasks are marked complete, the workflow status changes to `completed`
- Onboarding can be reused for offboarding (exit checklist) by creating an "Exit Onboarding" template
