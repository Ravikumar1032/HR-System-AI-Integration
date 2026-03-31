# Dashboard

## Purpose

The Dashboard is the home screen after login. It gives HR managers and admins an at-a-glance view of workforce health: employee counts, attendance, payroll totals, open positions, and recent hires — all sourced from a single aggregated API call.

## Route

`/dashboard` (also the default redirect from `/`)

## Key Features

- **Stat cards**: Total Employees, Active Employees, On Leave Today, Payroll This Month
- **Department headcount bar chart**: Active employees per department
- **Monthly payroll trend line chart**: Last 6 months of payroll totals
- **Leave utilization chart**: Leave used vs. total balance per leave type
- **Recruitment funnel bar chart**: Candidate stage counts (Applied → Screening → Interview → Offer)
- **Recent employees table**: Last 5–10 employees joined, with name, designation, department, joining date, status badge
- **Pending items**: Pending leave requests count, open job positions, pending performance reviews

## User Flow

1. User logs in → redirected to `/dashboard`.
2. Page fetches `GET /api/dashboard/stats` which returns a single object with all metrics.
3. Charts render using **Recharts** (`BarChart`, `LineChart`, `PieChart`).
4. Time-sensitive greeting ("Good morning / afternoon / evening") is calculated client-side.
5. Clicking a stat card navigates to the relevant section (e.g., clicking employees goes to `/employees`).

## API

| Endpoint | Description |
|---|---|
| `GET /api/dashboard/stats` | Returns all dashboard metrics in one response |

### Response shape (key fields)
```json
{
  "totalEmployees": 50,
  "activeEmployees": 47,
  "onLeaveToday": 3,
  "exitedThisMonth": 1,
  "attendanceRate": 94.2,
  "pendingLeaveRequests": 5,
  "openJobs": 4,
  "pendingReviews": 2,
  "payrollThisMonth": 1938750,
  "departmentHeadcount": [{ "name": "Engineering", "count": 18 }],
  "monthlyPayroll": [{ "month": "Feb 2026", "amount": 1920000 }],
  "leaveUtilization": [{ "type": "Annual Leave", "used": 45, "total": 150 }],
  "recruitmentFunnel": [{ "stage": "Applied", "count": 24 }],
  "recentEmployees": [...]
}
```

## Key Files

| File | Role |
|---|---|
| `client/src/pages/dashboard.tsx` | Dashboard page component |
| `client/src/components/stat-card.tsx` | Reusable stat card component |
| `server/routes.ts` — `GET /api/dashboard/stats` | Aggregates all metrics from multiple DB tables |

## Notes

- All currency values are in Indian Rupees (₹).
- The dashboard does not have real-time auto-refresh; it loads once on mount and updates when the user navigates back.
- `pendingLeaveRequests` is also used to drive the sidebar badge on the Leave menu item.
