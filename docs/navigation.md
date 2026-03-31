# Navigation

## Purpose

Navigation in HRNexus is database-driven and permission-aware. The sidebar renders dynamically based on the authenticated user's role and the RBAC configuration stored in the database. This means different users see different menu items depending on what modules they have access to.

## How It Works

### Dynamic Route Loading

The sidebar component (`client/src/components/app-sidebar.tsx`) calls `GET /api/routes/my-routes` on mount. The backend evaluates the current user's roles and returns only the routes they can access, including which child links to show.

Each route entry returned includes:
- `key` — identifier (e.g. `dashboard`, `payroll`)
- `label` — display name
- `icon` — Lucide icon name (mapped to component via `ICON_MAP`)
- `path` — primary URL path
- `children[]` — nested sub-routes (filtered by `isVisibleInSidebar`)
- `badgeSource` — optional field pointing to a real-time count (e.g. pending leaves)

### Live Badge Counts

The sidebar also calls `GET /api/routes/badge-counts`, which returns numeric counts for:
- Pending leave requests
- Pending recruitment tasks
- Unread notifications

These counts appear as small red/blue badges on the relevant nav items and update automatically on navigation.

### Collapsible Groups

Menu items with children render as collapsible sections (shadcn/ui `Collapsible`). They auto-expand when the current URL matches any child path. Leaf items (no children) are direct links.

## Key Files

| File | Role |
|---|---|
| `client/src/components/app-sidebar.tsx` | Sidebar component — renders dynamic routes, badges, user info |
| `client/src/components/command-palette.tsx` | Ctrl+K command palette for quick navigation |
| `server/routes.ts` — `GET /api/routes/my-routes` | Filters route table by user role permissions |
| `server/routes.ts` — `GET /api/routes/badge-counts` | Returns live badge counts for sidebar |
| `shared/schema.ts` — `routeTables`, `routeChildren`, `roleRoutePermissions` | DB tables that store navigation structure |

## Module Order (Default)

1. Dashboard
2. Employees (with sub-items: Departments, Designations)
3. Attendance (Live, Report, Regularize)
4. Leave (Requests, Types, Holidays)
5. Payroll (Runs, Structures, Components, Employee Salary, Tax Declarations, Payslips, Report)
6. Performance (Goals, Reviews)
7. Recruitment (Jobs, Candidates, Interviews, Offers)
8. Import & Export
9. Analytics
10. Offboarding
11. Email Templates
12. Audit Log
13. Settings

## Important Notes

- Navigation structure is stored in `route_tables` and `route_children` DB tables, not hardcoded.
- Role-based visibility is controlled by `role_route_permissions` and `role_child_route_permissions`.
- The frontend uses `wouter` for client-side routing (not React Router).
- The `command-palette.tsx` component supports keyboard-driven navigation (Ctrl+K or Cmd+K).
- The sidebar footer shows the logged-in user's avatar, name, email, and a logout button.
- On mobile, the sidebar collapses into a hamburger menu using shadcn/ui `useSidebar` hook.
