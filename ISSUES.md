# HRSystem Issues & Bugs Report

Generated: 2026-04-04

## Table of Contents

1. [Critical Security Issues](#critical-security-issues)
2. [High Priority Bugs](#high-priority-bugs)
3. [Medium Priority Issues](#medium-priority-issues)
4. [Low Priority Issues](#low-priority-issues)
5. [Incomplete/missing Logic](#incompletemissing-logic)
6. [Documentation vs Implementation Gaps](#documentation-vs-implementation-gaps)

---

## Critical Security Issues

### 1. SQL Injection Vulnerability

**Severity:** CRITICAL  
**Location:** `server/email.ts:42-43, 47-48, 52-53`

**Issue:**
Raw SQL queries are constructed using string interpolation instead of parameterized queries:

```typescript
// Line 42-43
await db.execute(
  `UPDATE email_logs SET status = 'sent', sent_at = NOW(), provider_message_id = '${result.data?.id || ""}' WHERE id = ${log.id}`
);

// Line 47-48
await db.execute(
  `UPDATE email_logs SET status = 'sent', sent_at = NOW() WHERE id = ${log.id}`
);

// Line 52-53
await db.execute(
  `UPDATE email_logs SET status = 'failed', error_message = '${String(err.message || err).replace(/'/g, "''")}' WHERE id = ${log.id}`
);
```

**Impact:**
- Attackers could inject malicious SQL through manipulated `log.id` or error messages
- Potential for data exfiltration, data modification, or complete database compromise

**Fix Required:**
Replace with drizzle-orm's parameterized query API:
```typescript
import { sql } from "drizzle-orm";
await db.execute(sql`UPDATE email_logs SET status = 'sent', sent_at = NOW(), provider_message_id = ${result.data?.id || ""} WHERE id = ${log.id}`);
```

---

### 2. Unsafe eval() Usage in Payroll Engine

**Severity:** CRITICAL  
**Location:** `server/services/payroll-engine.ts:165`

**Issue:**
Formula evaluation uses JavaScript's `eval()`:

```typescript
function evaluateFormula(formula: string, vars: Record<string, number>): number {
  try {
    if (!formula) return 0;
    let evalStr = formula;
    // ... variable replacement ...
    
    // Safety check: only allow math/ternary/comparison chars
    if (/[^0-9+\-*/().\s?:<>=!]/.test(evalStr)) return 0;
    
    const result = eval(evalStr); // DANGEROUS
    return typeof result === 'number' && isFinite(result) ? result : 0;
  } catch (e) {
    console.error("Formula evaluation error:", formula, e);
    return 0;
  }
}
```

**Impact:**
- The regex sanitization can potentially be bypassed
- If formulas can be user-supplied (via salary component configuration), this allows arbitrary code execution
- Complete server compromise possible

**Fix Required:**
Use a safe expression evaluator library like `mathjs` or `expr-eval`:
```typescript
import { evaluate } from 'mathjs';
const result = evaluate(evalStr, vars);
```

---

### 3. Hardcoded Default JWT Secrets

**Severity:** CRITICAL  
**Location:** `server/jwt.ts:4-5`

**Issue:**
Default secrets are used if environment variables aren't set:

```typescript
const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || "hrnexus_access_secret_change_in_prod";
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || "hrnexus_refresh_secret_change_in_prod";
```

**Impact:**
- Any attacker knowing these defaults can forge valid JWT tokens
- Complete authentication bypass possible
- Session hijacking trivial

**Fix Required:**
Fail fast if secrets aren't configured:
```typescript
const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET;
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET;

if (!ACCESS_SECRET || !REFRESH_SECRET) {
  throw new Error("JWT secrets must be configured via environment variables");
}
```

---

### 4. CORS Misconfiguration

**Severity:** HIGH  
**Location:** `server/routes.ts:8-14`, `server/socket.ts:8`

**Issue:**
Wildcard CORS origin with credentials:

```typescript
// routes.ts
res.setHeader("Access-Control-Allow-Origin", req.headers.origin || "*");
res.setHeader("Access-Control-Allow-Credentials", "true");

// socket.ts
cors: { origin: "*", methods: ["GET", "POST"] }
```

**Impact:**
- Combined with JWT in headers, enables CSRF attacks
- Malicious websites can make authenticated requests on behalf of users
- Session tokens can be intercepted

**Fix Required:**
Use specific allowed origins:
```typescript
const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'];
if (allowedOrigins.includes(req.headers.origin)) {
  res.setHeader("Access-Control-Allow-Origin", req.headers.origin);
}
```

---

## High Priority Bugs

### 5. Race Condition in Payroll Processing

**Severity:** HIGH  
**Location:** `server/storage.ts:686-688`

**Issue:**
Delete-then-insert pattern without transaction:

```typescript
// Delete existing payslips for this run, then insert new ones
await db.delete(payslips).where(eq(payslips.payrollRunId, runId));
await db.insert(payslips).values(processedPayslips as any);
```

**Impact:**
- If insert fails after delete, all payslip data for the run is lost
- No rollback mechanism
- Data integrity compromised

**Fix Required:**
Wrap in database transaction:
```typescript
await db.transaction(async (tx) => {
  await tx.delete(payslips).where(eq(payslips.payrollRunId, runId));
  await tx.insert(payslips).values(processedPayslips as any);
});
```

---

### 6. Missing Null Check in CheckOut

**Severity:** HIGH  
**Location:** `server/storage.ts:421-422`

**Issue:**
Potential null reference:

```typescript
async checkOut(employeeId: number) {
  const today = new Date().toISOString().split("T")[0];
  const [rec] = await db.select().from(attendanceRecords)
    .where(and(eq(attendanceRecords.employeeId, employeeId), eq(attendanceRecords.date, today))).limit(1);
  
  if (!rec || !rec.checkIn) return null; // Check exists but...
  
  const checkOut = new Date();
  const hours = (checkOut.getTime() - rec.checkIn.getTime()) / 3600000; // rec.checkIn could still be null here
  // ...
}
```

**Impact:**
- Runtime error if `rec.checkIn` is null despite the check
- TypeScript type system not catching this because `checkIn` is marked optional in schema

**Fix Required:**
Add explicit null check before calculation:
```typescript
if (!rec || !rec.checkIn) return null;
const checkOut = new Date();
const hours = (checkOut.getTime() - new Date(rec.checkIn).getTime()) / 3600000;
```

---

### 7. Fire-and-Forget Import Job Processing

**Severity:** HIGH  
**Location:** `server/routes.ts:1272-1275`

**Issue:**
Async operation in setTimeout without error handling:

```typescript
setTimeout(async () => {
  await storage.updateImportJob(job.id, { status: "completed", completedAt: new Date(), successCount: req.body.totalRows || 0, processedRows: req.body.totalRows || 0 });
  emitToUser(req.user!.userId, "import:progress", { jobId: job.id, status: "completed" });
}, 2000);
```

**Impact:**
- Unhandled promise rejections crash Node.js in strict mode
- If server restarts, import job stays in "processing" state forever
- No error reporting to user
- 2-second delay is arbitrary and not configurable

**Fix Required:**
Use proper background job processing with error handling:
```typescript
const processImport = async () => {
  try {
    // ... actual processing ...
    await storage.updateImportJob(job.id, { status: "completed", ... });
  } catch (error) {
    await storage.updateImportJob(job.id, { status: "failed", ... });
    console.error("Import job failed:", error);
  }
};
processImport();
```

---

### 8. Naive CSV Parsing

**Severity:** HIGH  
**Location:** `server/routes.ts:1246-1252`

**Issue:**
CSV parsing doesn't handle quoted fields:

```typescript
if (ext === ".csv") {
  const content = fs.readFileSync(req.file.path, "utf-8");
  const lines = content.split("\n").filter(l => l.trim());
  headers = lines[0].split(",").map(h => h.trim().replace(/"/g, ""));
  rows = lines.slice(1, 6).map(line => {
    const vals = line.split(",").map(v => v.trim().replace(/"/g, ""));
    return headers.reduce((obj, h, i) => ({ ...obj, [h]: vals[i] }), {});
  });
}
```

**Impact:**
- Fields containing commas break parsing: `"Smith, John"` becomes `["Smith", " John"]`
- Fields containing newlines break row detection
- Escaped quotes not handled properly
- Data corruption during import

**Fix Required:**
Use a proper CSV parser like `csv-parse` or `papaparse`:
```typescript
import { parse } from 'csv-parse/sync';
const records = parse(content, { columns: true, skip_empty_lines: true });
```

---

### 9. Inconsistent Error Handling

**Severity:** MEDIUM-HIGH  
**Location:** Throughout `server/routes.ts`

**Issue:**
Many catch blocks don't log errors properly:

```typescript
} catch (e: any) {
  res.status(500).json({ error: e.message });
}
```

**Examples found:**
- Line 85-87: Login error
- Line 129-131: Auth me endpoint
- Line 145-147: Change password
- Line 231+ throughout: Multiple API endpoints

**Impact:**
- Production debugging extremely difficult
- No stack traces logged
- Security incidents may go undetected
- Pattern of silent failures

**Fix Required:**
Add proper logging:
```typescript
} catch (e: any) {
  console.error("[endpoint-name] Error:", e.message, e.stack);
  res.status(500).json({ error: e.message });
}
```

---

## Medium Priority Issues

### 10. Division by Zero Edge Case in TDS Calculation

**Severity:** MEDIUM  
**Location:** `server/services/payroll-engine.ts:379`

**Issue:**
TDS calculation for final month (March):

```typescript
const monthlyTds = Math.max(0, Math.round((totalAnnualTax - ytdTds) / Math.max(1, remainingMonths)));
```

**Impact:**
- While `Math.max(1, remainingMonths)` prevents division by zero, the logic is incorrect for March (month 3)
- `remainingMonths` calculation (lines 296-301) may return 0 for March
- Final month TDS may be calculated incorrectly

**Fix Required:**
Handle final month specially:
```typescript
if (remainingMonths === 0 || month === 3) {
  // Final month: deduct all remaining tax
  monthlyTds = Math.max(0, totalAnnualTax - ytdTds);
} else {
  monthlyTds = Math.round((totalAnnualTax - ytdTds) / remainingMonths);
}
```

---

### 11. Missing Input Validation on File Uploads

**Severity:** MEDIUM  
**Location:** `server/routes.ts:19-20, 1238-1266`

**Issue:**
File upload configuration:

```typescript
const upload = multer({ dest: "uploads/", limits: { fileSize: 10 * 1024 * 1024 } });
```

**Impact:**
- No file type validation at multer level
- Relies on extension checking after upload
- Potential for malicious file upload (PHP, executables)
- No virus scanning

**Fix Required:**
Add file type filter:
```typescript
const upload = multer({
  dest: "uploads/",
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.csv'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) cb(null, true);
    else cb(new Error('Invalid file type'));
  }
});
```

---

### 12. Excessive `as any` Type Assertions

**Severity:** MEDIUM  
**Location:** Throughout codebase

**Issue:**
TypeScript type safety bypassed extensively:

```typescript
// server/storage.ts:607
const ctcAnnual = parseFloat(empSalary.ctcAnnual?.toString() || "0");

// server/storage.ts:596
const allEmployeeSalaries = await db.select().from(employeeSalary).where(eq(employeeSalary.isActive as any, true));

// server/routes.ts:194
const rows = await db.select().from(systemSettings as any)
```

**Impact:**
- TypeScript cannot catch type errors
- Runtime errors may occur from unexpected types
- Code maintenance becomes harder
- IDE autocomplete/intellisense broken

**Fix Required:**
Fix type definitions properly and remove `as any` casts.

---

### 13. Password Reset Token Timing Attack

**Severity:** MEDIUM  
**Location:** `server/routes.ts:150-164`

**Issue:**
Timing difference reveals if email exists:

```typescript
app.post("/api/auth/forgot-password", async (req, res) => {
  try {
    const { email } = req.body;
    const user = await storage.getUserByEmail(email);
    if (user) {
      const token = generateResetToken();
      await storage.setPasswordResetToken(email, token, new Date(Date.now() + 3600000));
      // ... sends email ...
    }
    res.json({ success: true, message: "If that email exists, a reset link has been sent." });
  }
  // ...
});
```

**Impact:**
- Response time differs when user exists vs doesn't exist
- Attackers can enumerate valid email addresses
- Message says "if that email exists" but timing reveals truth

**Fix Required:**
Always perform same operations regardless of user existence:
```typescript
const user = await storage.getUserByEmail(email);
if (user) {
  // send email
} else {
  // Still wait same amount of time
  await new Promise(resolve => setTimeout(resolve, 100));
}
```

---

### 14. Refresh Token Reuse Not Detected

**Severity:** MEDIUM  
**Location:** `server/routes.ts:91-115`

**Issue:**
No token rotation or reuse detection:

```typescript
app.post("/api/auth/refresh", async (req, res) => {
  try {
    const { refreshToken } = req.body;
    const payload = verifyRefreshToken(refreshToken);
    // ... validates hash matches ...
    const newRefreshToken = signRefreshToken(newPayload);
    await storage.saveRefreshToken(user.id, hashToken(newRefreshToken));
    res.json({ accessToken: newAccessToken, refreshToken: newRefreshToken });
  }
  // ...
});
```

**Impact:**
- If refresh token is stolen, both attacker and legitimate user can use it
- No detection of token reuse
- Should implement refresh token rotation with family tracking

**Fix Required:**
Implement refresh token rotation with reuse detection.

---

### 15. Socket.IO Authentication Bypass

**Severity:** MEDIUM  
**Location:** `server/socket.ts:13-22`

**Issue:**
Authentication middleware doesn't reject invalid tokens:

```typescript
io.use((socket, next) => {
  const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.replace("Bearer ", "");
  if (!token) return next(); // Should reject!
  try {
    const payload = verifyAccessToken(token);
    (socket as any).user = payload;
    next();
  } catch {
    next(); // Should reject!
  }
});
```

**Impact:**
- Unauthenticated users can connect to WebSocket
- Can receive broadcasts to all users
- Potential information leakage

**Fix Required:**
Reject invalid/missing tokens:
```typescript
io.use((socket, next) => {
  const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.replace("Bearer ", "");
  if (!token) return next(new Error("Authentication required"));
  try {
    const payload = verifyAccessToken(token);
    (socket as any).user = payload;
    next();
  } catch (e) {
    next(new Error("Invalid token"));
  }
});
```

---

### 16. Missing Transaction in Employee Creation

**Severity:** MEDIUM  
**Location:** `server/routes.ts:402-439`

**Issue:**
Creating employee involves multiple operations without transaction:

```typescript
// Creates user account
const newUser = await storage.createUser({...});

// Assigns role
if (empRole) await storage.assignRole(newUser.id, empRole.id, req.user!.userId);

// Creates employee
const emp = await storage.createEmployee(empData);

// Sends email (can fail)
sendTemplateEmail({...});

// Creates audit log
await storage.createAuditLog({...});
```

**Impact:**
- If any step fails, partial data remains
- User created but employee not created (or vice versa)
- Data inconsistency

**Fix Required:**
Wrap in transaction.

---

### 17. Hardcoded Email From Address

**Severity:** MEDIUM  
**Location:** `server/email.ts:36`

**Issue:**
From address not configurable:

```typescript
from: "HRNexus <noreply@hrnexus.com>",
```

**Impact:**
- Emails may be marked as spam (domain mismatch)
- Cannot customize per company
- `hrnexus.com` domain not owned by deploying organization

**Fix Required:**
Make configurable via settings or environment:
```typescript
from: process.env.EMAIL_FROM || "HRNexus <noreply@hrnexus.com>",
```

---

## Low Priority Issues

### 18. Unused/Dead Code - AI Model Configuration

**Severity:** LOW  
**Location:** `server/ai.ts:11`

**Issue:**
Hardcoded model string may not match available models:

```typescript
const MODEL = "openai/gpt-4o-mini";
```

**Impact:**
- Documentation says "Claude 3 Opus (default)" but code uses GPT-4o-mini
- Model may not be available on OpenRouter
- No fallback mechanism

---

### 19. Console.log in Production Code

**Severity:** LOW  
**Location:** Multiple files

**Issue:**
Debug logging not wrapped in environment check:

```typescript
// server/email.ts:45
console.log(`📧 [Email Mock] To: ${opts.to} | Subject: ${opts.subject}`);

// script/seed.ts: multiple
console.log("✅ Company created");
```

**Impact:**
- Log pollution in production
- Performance impact from string formatting
- Information disclosure

---

### 20. Magic Numbers Throughout Codebase

**Severity:** LOW  
**Location:** Multiple files

**Issue:**
Unexplained constants:

```typescript
// server/services/payroll-engine.ts:193
const pfWage = Math.min(basicMonthly, 15000); // Why 15000?

// server/services/payroll-engine.ts:221
if (grossSalary > 21000) { // Why 21000?

// server/services/payroll-engine.ts:308
let standardDeduction = 50000; // FY-specific
```

**Impact:**
- Code harder to maintain
- Values need updating when laws change
- No documentation of why these values

**Fix Required:**
Use named constants with comments:
```typescript
// PF wage ceiling as per Indian law (₹15,000/month)
const PF_WAGE_CEILING = 15000;

// ESI applicability threshold (₹21,000/month gross)
const ESI_GROSS_THRESHOLD = 21000;
```

---

### 21. No Rate Limiting on Auth Endpoints

**Severity:** LOW-MEDIUM  
**Location:** `server/routes.ts:57-89`

**Issue:**
Login endpoint has no rate limiting:

```typescript
app.post("/api/auth/login", async (req, res) => {
  // No rate limiting
  const { email, password } = req.body;
  // ...
});
```

**Impact:**
- Brute force attacks possible
- Credential stuffing attacks
- Account takeover risk

**Fix Required:**
Add rate limiting middleware for auth endpoints.

---

## Incomplete/Missing Logic

### 22. Email Sending Not Integrated with Events

**Documentation Says:** (`docs/email-templates.md:76-88`)
```
These events automatically send emails (if template configured):
- New employee onboarded → "Welcome Email"
- Leave request approved → "Leave Approved"
- Payroll run approved → "Payslip Notification"
- Performance review due → "Review Reminder"
- Interview scheduled → "Interview Scheduled"
- Offer letter sent → "Offer Letter"
- Password reset → "Password Reset"
- Account created → "Account Created"
- Loan approved → "Loan Approved"
```

**Implementation Status:** NOT IMPLEMENTED

**Location:** `server/routes.ts` - No automatic email triggers found

**Missing Logic:**
- Leave approval/rejection doesn't send email
- Payroll processing doesn't send payslip notifications
- Interview scheduling doesn't notify candidates
- No automated review reminders
- Welcome emails not sent on employee creation

---

### 23. Onboarding Workflow Not Auto-Initiated

**Documentation Says:** (`docs/onboarding.md:97`)
```
When a new employee is created, an onboarding workflow is automatically initiated (uses the default template if configured)
```

**Implementation Status:** NOT IMPLEMENTED

**Location:** `server/routes.ts:402-439` - Employee creation doesn't create onboarding tasks

**Missing Logic:**
- No automatic onboarding task creation when employee is added
- No default template assignment
- `employee_onboarding` table remains empty after employee creation

---

### 24. Notification System Not Triggered by Events

**Documentation Says:** (`docs/notifications.md:95-101`)
```
Notifications are created automatically when certain events occur in the system:
- Leave Approved: POST /api/leave/requests/:id/approve triggers notification
- Payslip Generated: POST /api/payroll/runs/:id/process triggers notification
- Review Due: Scheduled job sends notifications
- Interview Scheduled: POST /api/recruitment/interviews triggers notification
```

**Implementation Status:** PARTIALLY IMPLEMENTED

**Location:** `server/routes.ts` - Manual notification creation only

**Missing Logic:**
- No automatic notifications on leave approval/rejection
- No payslip generation notifications
- No scheduled review reminder job
- Interview scheduling doesn't create notifications

---

### 25. Scheduled Cleanup Jobs Missing

**Documentation Says:**
- `docs/email-log.md:134`: "Logs automatically expire and are soft-deleted after 30 days (via scheduled cleanup job)"
- `docs/notifications.md:105`: "Notifications are soft-deleted (marked expired) after 30 days via a scheduled cleanup job"

**Implementation Status:** NOT IMPLEMENTED

**Missing Logic:**
- No cron job or scheduled task for cleanup
- Email logs accumulate forever
- Notifications accumulate forever
- Database will grow unbounded

---

### 26. AI Response Caching Not Implemented

**Documentation Says:** (`docs/ai-features.md:198`)
```
AI responses are cached for 24 hours to reduce API calls and cost
```

**Implementation Status:** NOT IMPLEMENTED

**Location:** `server/ai.ts` - No caching layer

**Missing Logic:**
- Every AI request hits OpenRouter API
- No Redis or in-memory cache
- Duplicate requests for same input not optimized
- Cost tracking not implemented

---

### 27. AI Rate Limiting Not Implemented

**Documentation Says:** (`docs/ai-features.md:201`)
```
There is a rate limit of 100 AI requests per day per company (configurable)
```

**Implementation Status:** NOT IMPLEMENTED

**Location:** `server/routes.ts:1530-1670` - No rate limiting on AI endpoints

**Missing Logic:**
- No daily request counter per company
- No configurable rate limits
- AI API calls unlimited

---

### 28. Resume File Storage - No Cloud Integration

**Documentation Says:** (`docs/recruitment.md:96`)
```
Resume files are stored as uploads on the server (multer middleware); actual file storage path is relative to the project.
```

**Implementation Status:** AS DOCUMENTED, BUT LIMITATION

**Location:** `server/routes.ts:19-20`

**Issue:**
- Files stored in local `uploads/` directory
- No S3 or cloud storage integration
- Doesn't scale for production
- File backup not handled
- No CDN for public career page resume downloads

---

### 29. No Webhook Support for Email Tracking

**Documentation Says:** (`docs/email-log.md:138`)
```
The email log does not track opens or clicks (would require Resend webhooks to be configured)
```

**Implementation Status:** AS DOCUMENTED, BUT FEATURE MISSING

**Missing Logic:**
- No webhook endpoint for Resend events
- Email open tracking not implemented
- Click tracking not implemented
- Bounce handling not implemented

---

### 30. Payroll Run Locking Not Enforced

**Documentation Says:** (`docs/payroll.md:41`)
```
Lifecycle: draft → processed → approved (or cancelled)
```

**Implementation Status:** PARTIALLY IMPLEMENTED

**Location:** `server/routes.ts:836-867`

**Issue:**
- No validation preventing modification of approved runs
- Approved payslips can still be edited
- No audit trail of who approved when (fields exist but not enforced)

**Missing Logic:**
- Middleware to prevent edits to approved runs
- Validation on payslip updates for approved runs

---

### 31. Employee Data Anonymization for AI Not Implemented

**Documentation Says:** (`docs/ai-features.md:204`)
```
Employee data sent to AI is anonymized where possible to protect privacy
```

**Implementation Status:** NOT IMPLEMENTED

**Location:** `server/routes.ts:1638-1670` - Employee overview sends full data

**Issue:**
```typescript
const prompt = `You are an expert HR analyst. Based on the following employee profile...
Employee:
- Name: ${emp.firstName} ${emp.lastName}
- Employee ID: ${emp.empId}
- ...
```

**Missing Logic:**
- Names sent to AI without anonymization
- Employee IDs sent without hashing
- Privacy concern for GDPR/compliance

---

### 32. No Backup/Restore Mechanism

**Documentation Says:** N/A (missing from docs)

**Implementation Status:** NOT IMPLEMENTED

**Missing Logic:**
- No database backup scripts
- No point-in-time recovery
- No disaster recovery plan
- Critical for production HR systems

---

### 33. Multi-Tenancy Isolation Incomplete

**Documentation Says:** (`docs/settings.md:94`)
```
Settings are scoped per company ID — multi-tenant safe.
```

**Implementation Status:** PARTIALLY IMPLEMENTED

**Location:** Throughout codebase

**Issue:**
- Some queries don't filter by `companyId`:
  - `server/storage.ts:548` - `getPayrollRuns()` doesn't filter by company
  - `server/storage.ts:736` - `getReviewCycles()` doesn't filter by company
  - `server/storage.ts:1038` - `getAuditLogs()` - company filter optional

**Missing Logic:**
- Consistent company scoping on all queries
- Cross-company data leakage prevention
- Company isolation testing

---

## Documentation vs Implementation Gaps

### 34. Authentication Documentation Gap

**Documentation Says:** (`docs/authentication.md:120`)
```
Refresh tokens are stored in httpOnly cookies (cannot be accessed by JavaScript)
```

**Implementation:**
- Tokens stored in localStorage/sessionStorage via `tokenStorage` in `client/src/lib/queryClient.ts`
- Not httpOnly
- Accessible via JavaScript (XSS vulnerability)

---

### 35. RBAC Enforcement Gap

**Documentation Says:** (`docs/roles-and-permissions.md:82-86`)
```
The authenticate middleware on every API route only verifies the JWT. Route-level RBAC is enforced at the navigation layer (frontend hides routes) and at the sidebar level — not via explicit permission checks on each individual API route.
```

**Implementation Status:** AS DOCUMENTED, BUT SECURITY CONCERN

**Issue:**
- Frontend can be bypassed
- Direct API calls bypass RBAC
- Any authenticated user can call any API endpoint
- Authorization only at navigation level, not operation level

**Fix Required:**
Add permission checks at API level for sensitive operations.

---

### 36. Dashboard Auto-Refresh Gap

**Documentation Says:** (`docs/dashboard.md:66`)
```
The dashboard does not have real-time auto-refresh; it loads once on mount and updates when the user navigates back.
```

**Implementation Status:** AS DOCUMENTED

**Issue:**
- Stats become stale quickly
- No polling or WebSocket updates
- User must manually refresh

---

### 37. Attendance Auto-Refresh Implemented Differently

**Documentation Says:** (`docs/attendance.md:23`)
```
Auto-refreshes every 30 seconds
```

**Implementation:**
- May work differently or not at all
- Needs verification against `client/src/pages/attendance/live-attendance.tsx`

---

### 38. Leave Duration Calculation Gap

**Documentation Says:** (`docs/leave.md:28, 77`)
```
Duration auto-calculated from date range (excludes weekends and holidays)
Duration calculation respects weekends (Saturday/Sunday) and company holidays.
```

**Implementation Status:** NEEDS VERIFICATION

**Location:** `client/src/pages/leave/leave-requests.tsx`

**Issue:**
- Frontend may not have holiday integration
- Weekend calculation may not respect company-specific working days from settings

---

### 39. Salary Structure Component Linking

**Documentation Says:** (`docs/payroll.md:23-30`)
```
Each component has: name, code, type, calc type, and optional formula.
Supported calc types: flat, percentage_of_ctc, percentage_of_basic, formula
```

**Implementation:**
- `salary_structure_components` table exists but linking logic may be incomplete
- Formula evaluation only in payroll-engine.ts, not validated at structure creation time

---

## Summary by Priority

| Priority | Count | Issues |
|----------|-------|--------|
| CRITICAL | 3 | SQL Injection, eval() usage, Hardcoded secrets |
| HIGH | 5 | CORS, Race condition, Null check, Import jobs, CSV parsing |
| MEDIUM | 8 | Error handling, TDS edge case, File validation, Type safety, Password reset timing, Refresh token reuse, Socket auth, Employee transaction |
| LOW | 5 | AI model config, Console.log, Magic numbers, Rate limiting, Hardcoded email |
| INCOMPLETE | 12 | Email triggers, Onboarding auto-init, Notifications, Cleanup jobs, AI caching, AI rate limits, File storage, Webhooks, Payroll locking, Data anonymization, Backup, Multi-tenancy |
| DOC GAPS | 5 | Auth cookies, RBAC enforcement, Dashboard refresh, Attendance refresh, Leave calculation |

## Recommended Fix Order

1. **Immediate (This Sprint):**
   - Fix SQL injection (#1)
   - Fix eval() usage (#2)
   - Fix hardcoded secrets (#3)
   - Fix CORS (#4)

2. **High Priority (Next Sprint):**
   - Fix payroll race condition (#5)
   - Fix import job processing (#7)
   - Fix CSV parsing (#8)
   - Implement proper error logging (#9)

3. **Medium Priority (Backlog):**
   - Fix null checks (#6)
   - Add input validation (#11)
   - Fix type safety (#12)
   - Implement missing event triggers (#22, #23, #24)

4. **Low Priority (Future):**
   - Clean up console.log (#19)
   - Add named constants (#20)
   - Add rate limiting (#21)
