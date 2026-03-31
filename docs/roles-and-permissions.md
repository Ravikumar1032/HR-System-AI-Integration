# Roles & Permissions

## Purpose

HRNexus uses a database-driven Role-Based Access Control (RBAC) system. Roles are defined in the DB, users are assigned roles, and each role is granted access to specific navigation routes and sub-routes. This controls both what menu items appear in the sidebar and what API endpoints are accessible.

## Where It Lives

Roles and permissions are managed through the Settings page. There is no separate top-level menu item — access is via `/settings/roles` and `/settings/permissions`, which both load the main Settings page with the RBAC tab active.

## Key Concepts

### Roles
A role is a named group (e.g. "Super Admin", "HR Admin", "Manager", "Employee", "Recruiter", "Payroll"). Each user can be assigned one or more roles.

Default roles seeded:
- **Super Admin** — full access to everything
- **HR Admin** — full HR operations, no system settings
- **Manager** — access to their team's attendance, leave approvals, performance
- **Employee** — view own profile, apply for leave, view payslips
- **Recruiter** — recruitment module only
- **Payroll** — payroll module only

### Route Permissions
Each navigation route in the system (`route_tables` table) can be toggled on/off per role. Child routes (sub-menu items) are controlled separately via `role_child_route_permissions`.

When a user logs in:
1. `GET /api/routes/my-routes` is called
2. Backend queries the user's roles → finds all permitted routes → returns filtered list
3. The sidebar renders only permitted items

### User Role Assignment
Admins can assign or remove roles from users through the RBAC section of Settings:
- View all users and their current roles
- Add a role to a user
- Remove a role from a user

## API

| Endpoint | Description |
|---|---|
| `GET /api/rbac/roles` | List all roles |
| `POST /api/rbac/roles` | Create a new role |
| `PUT /api/rbac/roles/:id` | Update role name/description |
| `DELETE /api/rbac/roles/:id` | Delete a role |
| `GET /api/rbac/roles/:id/permissions` | Get route permissions for a role |
| `PUT /api/rbac/roles/:id/permissions` | Update route permissions for a role |
| `GET /api/rbac/users` | List all users with their roles |
| `POST /api/rbac/users/:id/roles` | Assign a role to a user |
| `DELETE /api/rbac/users/:id/roles/:roleId` | Remove a role from a user |
| `GET /api/rbac/my-permissions` | Current user's full permission set |
| `GET /api/routes` | List all route tables (for permission matrix) |
| `GET /api/routes/:routeTableId/permissions` | Permissions per route for all roles |
| `PUT /api/routes/:routeTableId/permissions` | Update permissions for a route |
| `PUT /api/routes/children/:childId/permissions` | Update permissions for a child route |
| `POST /api/routes/validate` | Check if current user can access a given path |
| `GET /api/routes/badge-counts` | Live badge counts for sidebar |

## DB Tables

| Table | Description |
|---|---|
| `roles` | Role definitions (id, name, description, companyId) |
| `permissions` | Individual permission records |
| `user_roles` | Many-to-many: users ↔ roles |
| `route_tables` | Top-level navigation routes |
| `route_children` | Child (sub-menu) routes |
| `role_route_permissions` | Which roles can access which top-level routes |
| `role_child_route_permissions` | Which roles can access which child routes |

## Key Files

| File | Role |
|---|---|
| `client/src/pages/settings.tsx` | Settings page (RBAC tab included) |
| `client/src/components/app-sidebar.tsx` | Renders sidebar using filtered routes |
| `server/routes.ts` — RBAC routes | All `/api/rbac/*` and `/api/routes/*` endpoints |
| `shared/schema.ts` | All RBAC-related DB table schemas |

## Important Notes

- The `authenticate` middleware on every API route only verifies the JWT. Route-level RBAC is enforced at the navigation layer (frontend hides routes) and at the sidebar level — not via explicit permission checks on each individual API route.
- The `Super Admin` role cannot be deleted.
- Badge counts (`/api/routes/badge-counts`) are computed from real data (pending leaves, pending recruitment tasks, unread notifications) and are returned separately from route definitions to keep the route list cacheable.
- Assigning a user to a role takes effect immediately — next request to `/api/routes/my-routes` will reflect the change.
- Permission changes to a role affect all users currently assigned to that role.
