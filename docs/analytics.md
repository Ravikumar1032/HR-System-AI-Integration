# Analytics

## Purpose

The Analytics module provides workforce intelligence through charts and metrics — headcount trends, attrition rates, payroll cost analysis, and recruitment funnel data. It serves both an overview dashboard and four drill-down detail pages.

## Routes

| Route | Page |
|---|---|
| `/analytics` | Analytics overview — 4 clickable summary cards + charts |
| `/analytics/headcount` | Headcount trend over time |
| `/analytics/attrition` | Attrition rate by month |
| `/analytics/payroll-trends` | Payroll cost trends over time |
| `/analytics/recruitment-funnel` | Candidate pipeline funnel |

## Key Features

### Analytics Overview (`/analytics`)
Summary stat cards:
- **Headcount**: Current total active employees
- **Attrition**: Average monthly attrition rate
- **Payroll**: Total payroll cost (current month or last processed run)
- **Recruitment**: Open jobs count

Charts on the overview page:
- Headcount by month (line chart — 12-month trend)
- Attrition by month (bar chart)
- Gender distribution (pie chart)
- Department payroll cost (horizontal bar chart)
- Leave distribution by type (pie chart)
- Age distribution (bar chart)

Clicking any card navigates to the corresponding detail page.

### Headcount Detail (`/analytics/headcount`)
- Month-by-month bar chart of active employee count
- Data source: employee join dates and exit dates — headcount is derived from active employees at month-end
- Table view of monthly counts

### Attrition Detail (`/analytics/attrition`)
- Monthly attrition rate: `(exits in month / avg headcount) × 100`
- Bar chart + table
- Useful for spotting seasonal turnover patterns

### Payroll Trends (`/analytics/payroll-trends`)
- Monthly total gross, total net, total TDS from approved payroll runs
- Multi-line chart (Gross vs Net vs TDS)
- Data from `payroll_runs` table filtered by `status = approved`

### Recruitment Funnel (`/analytics/recruitment-funnel`)
- Bar chart showing candidate counts at each pipeline stage (Applied, Screening, Interview, Offer, Hired)
- Conversion rates between stages
- Useful for identifying where candidates are dropping off

## API

| Endpoint | Description |
|---|---|
| `GET /api/analytics` | Full analytics data object (all charts in one call) |
| `GET /api/analytics/dashboard` | Alias — same as above |
| `GET /api/analytics/headcount` | Headcount trend data |
| `GET /api/analytics/attrition` | Attrition trend data |
| `GET /api/analytics/payroll-trends` | Payroll trend data from approved runs |
| `GET /api/analytics/recruitment-funnel` | Candidate stage counts |
| `GET /api/payroll/analytics/monthly-trend` | Payroll-specific monthly aggregation |
| `GET /api/payroll/analytics/cost-by-department` | Department-level payroll cost |

## Key Files

| File | Role |
|---|---|
| `client/src/pages/analytics.tsx` | Analytics overview page |
| `client/src/pages/analytics-detailed.tsx` | Shared detail page for all 4 drill-downs |
| `server/routes.ts` — analytics routes | Backend aggregation queries |

## Important Notes

- All charts use **Recharts** (`BarChart`, `LineChart`, `PieChart`, `ResponsiveContainer`).
- The overview page (`/analytics`) loads all data from `GET /api/analytics` in a single call to minimize round-trips.
- Headcount and attrition are computed server-side using employee join/exit dates — not pre-stored aggregates.
- Payroll trends only include runs with `status = approved`; draft or processed-but-not-approved runs are excluded.
- Gender distribution comes from employee `gender` field; age distribution from `dob` field — employees without these set are grouped as "Unknown".
- The detail pages (`/analytics/headcount`, etc.) all load `analytics-detailed.tsx` with the URL path used to determine which chart to display.
- Currency in payroll charts is Indian Rupees (₹).
