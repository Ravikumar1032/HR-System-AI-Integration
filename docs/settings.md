# Settings

## Purpose

The Settings module allows system administrators to configure company-wide parameters, module-specific defaults, notification preferences, branding, and payroll settings. It is the control centre for how HRNexus behaves across all modules.

## Routes

| Route | Page |
|---|---|
| `/settings` | General company settings (redirect to `/settings/company`) |
| `/settings/company` | Company profile, legal identifiers, regional settings |
| `/settings/payroll` | Payroll defaults (PF, ESI thresholds, PT state) |
| `/settings/leave` | Leave policy defaults |
| `/settings/attendance` | Attendance configuration |
| `/settings/notifications` | Notification preferences |
| `/settings/branding` | Company branding (logo, colors) |
| `/settings/roles` | Role management (loads main settings page with RBAC tab) |
| `/settings/permissions` | Permission matrix (loads main settings page with RBAC tab) |

## Key Features

### Company Settings (`/settings/company`)
Fields:
- Company name, email, phone, website
- Address: street, city, state, country
- Legal identifiers: GSTIN, CIN, PAN
- Currency (default: INR), Timezone (default: Asia/Kolkata)
- Financial year start month (default: April = 4)
- Probation period days (default: 90)
- Notice period days (default: 30)
- Working days per week (default: 5)

### Payroll Settings (`/settings/payroll`)
- Default PT state code (used when employee's state is not set)
- PF applicability toggle
- ESI applicability toggle
- Employer PF contribution rate (default: 12%)
- TDS calculation regime preference (new/old)

### Leave Settings (`/settings/leave`)
- Leave year reset month
- Carry-forward policy (max days, expiry)
- Encashment policy

### Attendance Settings (`/settings/attendance`)
- Default shift timing (start/end)
- Late arrival grace period (minutes)
- Half-day cutoff time
- Biometric integration settings (if applicable)

### Notification Settings (`/settings/notifications`)
- Toggle email notifications for: leave approval, payslip sent, review due, onboarding tasks
- Notification email addresses

### Branding (`/settings/branding`)
- Company logo URL
- Primary brand color
- Application name display override

## API

| Endpoint | Description |
|---|---|
| `GET /api/settings/company` | Get company settings |
| `PUT /api/settings/company` | Update company settings |
| `GET /api/settings/:group` | Get settings for a specific group (payroll, leave, attendance, notifications, branding) |
| `PUT /api/settings/:group` | Update settings for a specific group |
| `GET /api/company-settings` | Legacy alias for company settings GET |
| `PUT /api/company-settings` | Legacy alias for company settings PUT |

The `:group` parameter accepts: `payroll`, `leave`, `attendance`, `notifications`, `branding`.

Settings are stored as JSON blobs in the `system_settings` table, keyed by group name, scoped per company.

## Key Files

| File | Role |
|---|---|
| `client/src/pages/settings.tsx` | General settings and RBAC hub page |
| `client/src/pages/settings/company.tsx` | Company profile form |
| `client/src/pages/settings/payroll.tsx` | Payroll defaults form |
| `client/src/pages/settings/leave.tsx` | Leave policy form |
| `client/src/pages/settings/attendance.tsx` | Attendance config form |
| `client/src/pages/settings/notifications.tsx` | Notification preferences |
| `client/src/pages/settings/branding.tsx` | Branding configuration |
| `server/storage.ts` — `getCompanySettings()`, `updateCompanySettings()` | DB layer |
| `shared/schema.ts` — `systemSettings`, `companySettings` | DB tables |

## Important Notes

- `companySettings` stores structured company profile data (name, address, GSTIN, etc.).
- `systemSettings` stores flexible key-value group settings (payroll, leave, attendance, etc.) as JSONB blobs.
- Settings are scoped per company ID — multi-tenant safe.
- The Financial Year start month (stored as an integer: 1=Jan, 4=Apr) affects payroll TDS calculations and the leave year reset.
- Timezone is stored as an IANA timezone string (e.g. `Asia/Kolkata`) and used in date/time display throughout the app.
- Currency is currently hardcoded to INR in the payroll engine; the settings value is used for display formatting only.
- The branding settings affect the Careers Page appearance and can also affect the login screen logo if implemented in the theme.
