# HRNexus — AI-Powered HR ERP SaaS: Task Breakdown
_Generated before implementation. All items checkable._

---

## SUB-AGENT A: Database Schema + Migrations + Seed Data

### A1 — Core Tables
- [x] users (add refreshTokenHash, companyId, isEmailVerified)
- [x] companies (multi-tenancy foundation)
- [x] roles (dynamic RBAC roles per company)
- [x] permissions (module-level CRUD + field restrictions)
- [x] user_roles (many-to-many user ↔ role)

### A2 — Route Management Tables
- [ ] route_tables (dynamic module registry)
- [ ] route_children (sub-routes per module)
- [ ] role_route_permissions (top-level module access per role)
- [ ] role_child_route_permissions (child route access per role)

### A3 — Employee Lifecycle Tables (expanded)
- [x] employees (add: personalEmail, altPhone, dob, bloodGroup, maritalStatus, nationality, currentAddress JSON, permanentAddress JSON, emergencyContact JSON, workLocation, confirmationDate, noticePeriodDays, exitDate, exitReason, panNumber, aadhaarNumber, uanNumber, esicNumber, bankName, bankAccount, bankIfsc, onboardingCompletedAt, metadata, deletedAt)
- [x] departments (add: parentDeptId self-ref, costCenter)
- [x] designations (add: code)
- [ ] onboarding_tasks (template tasks per company)
- [ ] employee_onboarding (per-employee checklist status)

### A4 — Attendance
- [x] attendance_records (add: overtimeHours, source, location JSON)
- [ ] shifts (company shift definitions)
- [ ] employee_shifts (employee ↔ shift assignment)
- [x] holidays (add: applicableLocations JSON)

### A5 — Leave
- [x] leave_types (add: color, carryForwardLimit, encashable, encashLimit, requiresApproval, minDays, maxDays, requiresDocument, applicableGender, accrualType, noticeDaysRequired)
- [x] leave_balances (add: openingBalance, accrued, pendingApproval, carriedForward, lapsed)
- [x] leave_requests (add: level1ApproverId, level1Status, level1At, level1Remarks, level2ApproverId, level2Status, level2At, level2Remarks, cancelledAt, cancellationReason)

### A6 — Payroll Engine (redesigned)
- [ ] salary_components (component library: earnings/deductions/employer)
- [ ] salary_structures (templates, not per-employee)
- [ ] salary_structure_components (structure ↔ component linking)
- [ ] employee_salary (employee CTC + structure assignment + history)
- [x] payroll_runs (add: totalEmployerContributions, processedBy, approvedBy, approvedAt)
- [x] payslips (add: earnings JSON, deductions JSON, employerContributions JSON, ytdEarnings, ytdDeductions, tdsAmount, pdfUrl, isEmailed, emailedAt)

### A7 — Performance
- [ ] review_cycles (annual/biannual/quarterly cycles)
- [x] goals (add: reviewCycleId, type okr/kpi/individual, keyResults JSON, visibility, createdBy)
- [ ] performance_reviews (self + manager reviews per cycle)
- [ ] peer_feedback (360° feedback)

### A8 — Recruitment / ATS (expanded)
- [x] jobs (add: slug, designationId, responsibilities, minExperience, maxExperience, minSalary, maxSalary, currency, skillsRequired JSON, filled, sourceLinks JSON)
- [x] candidates (add: currentCompany, currentDesignation, currentCtc, expectedCtc, noticePeriodDays, totalExperienceMonths, resumeUrl, parsedData JSON, coverLetter, portfolioUrl, linkedinUrl, source, referredBy, currentStage, aiScore, aiScoreBreakdown, isDuplicate, duplicateOf, convertedToEmployeeId)
- [ ] pipeline_stages (per-job pipeline configuration)
- [ ] candidate_stage_history (audit trail of stage moves)
- [x] interviews (add: roundNumber, roundName, interviewType, durationMinutes, mode, meetLink, interviewers JSON, feedback JSON, overallRating, recommendation)
- [ ] offers (offer letters with status lifecycle)
- [ ] career_page_settings (public careers page config)

### A9 — Import/Export System
- [ ] import_templates (saved field mapping templates)
- [ ] import_jobs (async import job tracking)
- [ ] import_row_errors (per-row error reporting)

### A10 — Email System
- [ ] email_templates (Handlebars-style templates with variables)
- [ ] email_logs (sent email audit trail)

### A11 — Other Tables
- [x] notifications (add: companyId, actionUrl, relatedToType, relatedToId, readAt)
- [x] audit_logs (add: companyId, oldValues JSON, newValues JSON, changedFields JSON, isSensitive)
- [x] exit_records (add: noticeWaived, reasonCategory, exitInterview JSON, assetsReturned JSON, accountsRevoked JSON, handoverEmployeeId, settlementGross, settlementDeductions, settlementNet, settlementPaidOn, experienceLetterUrl, relievingLetterUrl, fnfStatus, initiatedBy, approvedBy)
- [ ] system_settings (key-value settings store)

### A12 — Seed Data
- [x] Company: TechCorp Hyderabad
- [x] 6 system roles (Super Admin, HR Admin, Manager, Employee, Recruiter, Payroll Manager)
- [x] 6 demo users (one per role, password: Demo@1234)
- [x] 3 departments, 5 designations, 15 employees
- [x] 3 months attendance, leave balances, 10 leave requests
- [x] 1 processed payroll run with payslips
- [x] 5 goals, 3 reviews, 3 open jobs, 12 candidates
- [ ] All route_tables + route_children seeded
- [ ] All role_route_permissions seeded (6 roles × all routes)
- [ ] System email templates (all 15+ triggers)
- [ ] 30 audit log entries, 30 notifications

---

## SUB-AGENT B: Auth + RBAC Engine + Middleware

### B1 — JWT Authentication
- [ ] server/jwt.ts — signAccessToken, signRefreshToken, verifyToken utilities
- [ ] POST /api/auth/login — return {accessToken, refreshToken, user, permissions}
- [ ] POST /api/auth/refresh — rotate refresh token
- [ ] POST /api/auth/logout — invalidate refresh token
- [ ] POST /api/auth/forgot-password
- [ ] POST /api/auth/reset-password/:token
- [ ] GET /api/auth/me — with full permissions map
- [ ] POST /api/auth/change-password
- [ ] authenticate middleware (verify JWT, attach user)
- [ ] Frontend: Replace session auth with JWT + localStorage
- [ ] Frontend: axiosInstance with token refresh interceptor

### B2 — Dynamic RBAC
- [ ] server/rbac.ts — authorize(module, action) middleware
- [ ] server/rbac.ts — filterFields(module) middleware
- [ ] Permission union logic for multi-role users
- [ ] GET /api/rbac/roles
- [ ] POST /api/rbac/roles — create custom role
- [ ] PUT /api/rbac/roles/:id — update (protect system roles)
- [ ] DELETE /api/rbac/roles/:id — only custom roles
- [ ] GET /api/rbac/roles/:id/permissions
- [ ] PUT /api/rbac/roles/:id/permissions — bulk update
- [ ] GET /api/rbac/users — with role assignments
- [ ] POST /api/rbac/users/:id/roles
- [ ] DELETE /api/rbac/users/:id/roles/:roleId
- [ ] GET /api/rbac/my-permissions

### B3 — Dynamic Route Management
- [ ] GET /api/routes/my-routes — nav tree for current user
- [ ] GET /api/routes — all routes (super admin)
- [ ] GET /api/routes/:id/permissions
- [ ] PUT /api/routes/:id/permissions
- [ ] PUT /api/routes/children/:id/permissions
- [ ] POST /api/routes/validate
- [ ] GET /api/routes/badge-counts

---

## SUB-AGENT C: Core API Routes

### C1 — Employee Routes (expanded)
- [x] GET /api/employees (paginated, filterable, sortable)
- [x] POST /api/employees (+ create user + send welcome email)
- [x] GET /api/employees/:id (full profile with relations)
- [x] PUT /api/employees/:id
- [x] PATCH /api/employees/:id
- [ ] DELETE /api/employees/:id (soft delete, trigger offboarding)
- [ ] GET /api/employees/:id/timeline
- [x] GET /api/employees/:id/documents
- [x] POST /api/employees/:id/documents
- [ ] PATCH /api/employees/:id/documents/:docId
- [ ] GET /api/employees/:id/onboarding
- [ ] PATCH /api/employees/:id/onboarding/:taskId
- [ ] GET /api/employees/directory
- [ ] GET /api/employees/org-chart
- [ ] POST /api/employees/bulk
- [ ] GET /api/employees/export
- [ ] POST /api/employees/from-candidate/:candidateId
- [ ] GET /api/employees/from-candidate/:candidateId/prefill

### C2 — Attendance Routes (expanded)
- [x] POST /api/attendance/checkin
- [x] POST /api/attendance/checkout
- [x] GET /api/attendance
- [x] POST /api/attendance/manual
- [ ] POST /api/attendance/regularize
- [ ] PATCH /api/attendance/regularize/:id
- [ ] GET /api/attendance/summary/:employeeId
- [ ] GET /api/attendance/report
- [ ] GET /api/attendance/live (WebSocket broadcast)

### C3 — Leave Routes (expanded)
- [x] GET /api/leave/types
- [x] CRUD /api/leave/types
- [x] GET /api/leave/balances/:employeeId
- [x] GET /api/leave/requests
- [x] POST /api/leave/requests
- [x] PATCH /api/leave/requests/:id/approve
- [x] PATCH /api/leave/requests/:id/reject
- [x] DELETE /api/leave/requests/:id
- [ ] GET /api/leave/calendar
- [ ] POST /api/leave/carry-forward
- [ ] GET /api/leave/report
- [ ] GET /api/leave/pending-count

### C4 — Payroll Routes (redesigned)
- [ ] CRUD /api/payroll/components
- [ ] CRUD /api/payroll/structures
- [ ] GET /api/payroll/structures/:id/components
- [ ] POST /api/payroll/employee-salary
- [ ] GET /api/payroll/employee-salary/:employeeId
- [x] POST /api/payroll/runs
- [x] GET /api/payroll/runs
- [x] GET /api/payroll/runs/:id
- [ ] POST /api/payroll/runs/:id/process (formula engine)
- [ ] POST /api/payroll/runs/:id/approve
- [x] GET /api/payslips/:employeeId
- [ ] GET /api/payslips/:id/download
- [ ] POST /api/payslips/:id/email
- [ ] GET /api/payroll/report

---

## SUB-AGENT D: Frontend Shell + Routing + Layout

### D1 — Auth System
- [x] Login page
- [ ] Forgot Password page
- [ ] Reset Password page
- [ ] JWT token storage (localStorage)
- [ ] Auth store in Zustand
- [ ] Axios interceptors for token refresh

### D2 — Dynamic Routing Engine
- [ ] routeStore (Zustand) — hydrated from /api/routes/my-routes
- [ ] badgeStore (Zustand) — polling every 60s
- [ ] Dynamic React Router routes from store
- [ ] ProtectedRoute with path_pattern regex matching
- [ ] 403 Forbidden page
- [ ] WebSocket listener for permissions:updated

### D3 — Sidebar (fully dynamic)
- [ ] Drive from routeStore (no hardcoded menu items)
- [ ] Dynamic icon loading from lucide-react
- [ ] Badge rendering (count/dot)
- [ ] Active state with regex path matching
- [ ] Collapse/expand per group (localStorage)
- [ ] Edge cases: empty sections hidden, single child

### D4 — Command Palette (Awesome Bar)
- [ ] Cmd+K / Ctrl+K trigger
- [ ] 5 search sources: pages, employees, candidates, quick actions, recent
- [ ] Prefix commands: >, @, #, ?
- [ ] Keyboard navigation (arrow keys + Enter)
- [ ] Debounced API calls (200ms)
- [ ] Skeleton loaders per group
- [ ] Recent pages in localStorage (cleared on logout)
- [ ] AbortController for cancelled searches

### D5 — Layout Components
- [ ] Top bar with: search trigger, notifications bell, avatar menu
- [ ] Breadcrumbs on all inner pages
- [ ] Right-side drawer component (quick view)
- [ ] Toast system

---

## SUB-AGENT E: Secondary APIs + Feature UI

### E1 — Performance Module
- [ ] CRUD /api/performance/cycles
- [ ] CRUD /api/performance/goals
- [ ] GET /api/performance/reviews
- [ ] PATCH /api/performance/reviews/:id/self
- [ ] PATCH /api/performance/reviews/:id/manager
- [ ] POST /api/performance/peer-feedback
- [ ] GET /api/performance/calibration/:cycleId

### E2 — Recruitment / ATS Module
- [x] CRUD /api/recruitment/jobs
- [ ] CRUD /api/recruitment/jobs/:id/stages
- [x] GET /api/recruitment/candidates
- [x] POST /api/recruitment/candidates
- [ ] POST /api/recruitment/candidates/apply/:jobSlug (public)
- [ ] PATCH /api/recruitment/candidates/:id/stage
- [x] POST /api/recruitment/candidates/:id/interviews
- [ ] POST /api/recruitment/candidates/:id/offer
- [ ] PATCH /api/recruitment/offers/:id
- [ ] POST /api/recruitment/candidates/:id/hire
- [ ] GET /api/recruitment/pipeline/:jobId (kanban data)
- [ ] GET /api/recruitment/pending-count

### E3 — Import/Export Module
- [ ] GET /api/import-export/templates
- [ ] POST /api/import-export/templates
- [ ] POST /api/import-export/upload (parse CSV/Excel, return preview)
- [ ] POST /api/import-export/jobs (start import)
- [ ] GET /api/import-export/jobs
- [ ] GET /api/import-export/jobs/:id
- [ ] PATCH /api/import-export/jobs/:id/errors/:rowId
- [ ] POST /api/import-export/export

### E4 — Email Template Module
- [ ] GET /api/email-templates
- [ ] POST /api/email-templates
- [ ] PUT /api/email-templates/:id
- [ ] DELETE /api/email-templates/:id (non-system only)
- [ ] POST /api/email-templates/:id/preview
- [ ] POST /api/email-templates/:id/test
- [ ] Email service: Resend SDK + Handlebars rendering

### E5 — AI Routes
- [ ] POST /api/ai/search (natural language employee search)
- [ ] POST /api/ai/resume-parse
- [ ] POST /api/ai/candidate-score
- [ ] POST /api/ai/salary-explain
- [ ] POST /api/ai/feedback-suggest
- [ ] POST /api/ai/email-generate
- [ ] POST /api/ai/field-mapping-suggest
- [ ] POST /api/ai/insights
- [ ] POST /api/ai/chat (HR assistant)
- [ ] Graceful fallback when no API key

### E6 — RBAC + Routes Admin UI
- [ ] /rbac/roles — roles list with "X/Y modules" badge
- [ ] /rbac/roles/:id — permission matrix editor
  - Route access table (toggles, expandable rows)
  - Data permission table (checkboxes: R/W/U/D/Export/Import)
- [ ] /rbac/users — user + role assignments

### E7 — Remaining Frontend Pages
- [ ] /employees/org-chart — interactive tree
- [ ] /employees/import — 4-step import wizard
- [ ] /attendance/report — with export
- [ ] /attendance/regularize — regularization queue
- [ ] /leave/approvals — approval queue
- [ ] /leave/calendar — team calendar
- [ ] /leave/report — analytics
- [ ] /payroll/components — salary component library
- [ ] /payroll/structures — structure templates
- [ ] /payroll/employee-salary — salary assignments
- [ ] /payroll/run/new — initiate payroll wizard
- [ ] /payroll/run/:id — run detail + process button
- [ ] /payroll/report — payroll summary
- [ ] /performance/reviews — review cycles list
- [ ] /performance/reviews/:cycleId — review dashboard
- [ ] /performance/calibration/:cycleId — calibration matrix
- [ ] /recruitment/jobs/:id — job detail + kanban pipeline
- [ ] /recruitment/candidates/:id — candidate profile
- [ ] /recruitment/offers — offer tracker
- [ ] /import-export — hub page
- [ ] /import-export/new — import wizard
- [ ] /import-export/templates — saved templates
- [ ] /email-templates — template library
- [ ] /email-templates/new — editor with variable picker
- [ ] /email-templates/:id/edit — edit + live preview
- [ ] /careers/settings — careers page builder
- [ ] /careers/preview — preview
- [ ] /settings/company — company profile
- [ ] /settings/payroll — payroll config
- [ ] /settings/leave — leave policies
- [ ] /settings/attendance — attendance rules
- [ ] /settings/notifications — email triggers
- [ ] /settings/branding — logo + colors
- [ ] /analytics/headcount — headcount chart
- [ ] /analytics/attrition — attrition trends
- [ ] /analytics/payroll — payroll trends
- [ ] /analytics/recruitment — funnel
- [ ] /offboarding — cases list
- [ ] /offboarding/:id — workflow steps

### E8 — Real-time (Socket.io)
- [ ] Server: socket.ts setup with JWT auth
- [ ] Events: attendance:checkin/checkout
- [ ] Events: leave:status_changed
- [ ] Events: notification:new
- [ ] Events: import:progress
- [ ] Events: payroll:processing
- [ ] Events: candidate:stage_changed
- [ ] Events: permissions:updated
- [ ] Frontend: socket client in Zustand

### E9 — Public Routes (no auth)
- [ ] /careers/:companySlug — public careers page
- [ ] /careers/:companySlug/jobs/:slug — job detail
- [ ] /apply/:jobSlug — application form with resume upload
- [ ] GET /api/careers/public/:slug
- [ ] GET /api/careers/public/:slug/jobs
- [ ] POST /api/recruitment/candidates/apply/:jobSlug

---

## FINAL CHECKLIST
- [ ] All WebSocket events firing correctly
- [ ] All email triggers working
- [ ] Import/export tested end-to-end
- [ ] Candidate → Employee migration working
- [ ] All AI routes responding (with fallback)
- [ ] All role permissions enforced
- [ ] Public careers page accessible without auth
- [ ] 403 page shown for unauthorized routes
- [ ] Command palette working with all 5 sources
- [ ] Dynamic sidebar driven entirely from DB
