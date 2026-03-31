-- Migration: Add all new tables for HRNexus ERP SaaS
-- Safe to run multiple times (IF NOT EXISTS / IF NOT EXISTS)

-- ── COMPANIES ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS companies (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  logo_url TEXT,
  primary_color TEXT DEFAULT '#3b82f6',
  address TEXT,
  cin TEXT,
  gstin TEXT,
  pan TEXT,
  financial_year_start INT DEFAULT 4,
  payroll_cycle_start INT DEFAULT 1,
  working_days JSONB DEFAULT '["Monday","Tuesday","Wednesday","Thursday","Friday"]',
  timezone TEXT DEFAULT 'Asia/Kolkata',
  phone TEXT,
  email TEXT,
  website TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ── UPDATE USERS TABLE ────────────────────────────────────────────────────────
ALTER TABLE users ADD COLUMN IF NOT EXISTS company_id INT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_email_verified BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMP;
ALTER TABLE users ADD COLUMN IF NOT EXISTS refresh_token_hash TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_reset_token TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_reset_expires TIMESTAMP;
ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP NOT NULL DEFAULT NOW();
-- Rename password to password_hash if needed (add new column)
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT;

-- Copy existing password to password_hash if password_hash is null
UPDATE users SET password_hash = password WHERE password_hash IS NULL AND password IS NOT NULL;

-- ── ROLES ─────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS roles (
  id SERIAL PRIMARY KEY,
  company_id INT,
  name TEXT NOT NULL,
  description TEXT,
  is_system_role BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ── PERMISSIONS ───────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS permissions (
  id SERIAL PRIMARY KEY,
  role_id INT NOT NULL,
  module TEXT NOT NULL,
  sub_module TEXT,
  can_read BOOLEAN NOT NULL DEFAULT false,
  can_write BOOLEAN NOT NULL DEFAULT false,
  can_update BOOLEAN NOT NULL DEFAULT false,
  can_delete BOOLEAN NOT NULL DEFAULT false,
  can_export BOOLEAN NOT NULL DEFAULT false,
  can_import BOOLEAN NOT NULL DEFAULT false,
  field_restrictions JSONB DEFAULT '{}'
);

-- ── USER ROLES ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS user_roles (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL,
  role_id INT NOT NULL,
  assigned_at TIMESTAMP NOT NULL DEFAULT NOW(),
  assigned_by INT
);

-- ── ROUTE TABLES (Dynamic Navigation) ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS route_tables (
  id SERIAL PRIMARY KEY,
  company_id INT,
  key TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  description TEXT,
  icon TEXT,
  path TEXT NOT NULL,
  module TEXT,
  parent_id INT,
  order_index INT NOT NULL DEFAULT 0,
  is_visible_in_sidebar BOOLEAN NOT NULL DEFAULT true,
  is_public BOOLEAN NOT NULL DEFAULT false,
  badge_type TEXT,
  badge_source TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS route_children (
  id SERIAL PRIMARY KEY,
  route_table_id INT NOT NULL,
  label TEXT NOT NULL,
  path TEXT NOT NULL,
  path_pattern TEXT,
  icon TEXT,
  description TEXT,
  is_visible_in_sidebar BOOLEAN NOT NULL DEFAULT true,
  order_index INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS role_route_permissions (
  id SERIAL PRIMARY KEY,
  role_id INT NOT NULL,
  route_table_id INT NOT NULL,
  can_access BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE(role_id, route_table_id)
);

CREATE TABLE IF NOT EXISTS role_child_route_permissions (
  id SERIAL PRIMARY KEY,
  role_id INT NOT NULL,
  route_child_id INT NOT NULL,
  can_access BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE(role_id, route_child_id)
);

-- ── EMPLOYEES (add new columns) ───────────────────────────────────────────────
ALTER TABLE employees ADD COLUMN IF NOT EXISTS company_id INT;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS personal_email TEXT;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS alt_phone TEXT;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS dob DATE;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS blood_group TEXT;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS marital_status TEXT;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS nationality TEXT DEFAULT 'Indian';
ALTER TABLE employees ADD COLUMN IF NOT EXISTS current_address JSONB;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS permanent_address JSONB;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS emergency_contact JSONB;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS work_location TEXT DEFAULT 'office';
ALTER TABLE employees ADD COLUMN IF NOT EXISTS confirmation_date DATE;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS notice_period_days INT DEFAULT 30;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS exit_date DATE;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS exit_reason TEXT;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS pan_number TEXT;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS aadhaar_number TEXT;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS uan_number TEXT;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS esic_number TEXT;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS bank_name TEXT;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS bank_account TEXT;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS bank_ifsc TEXT;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS profile_photo_url TEXT;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS onboarding_completed_at TIMESTAMP;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}';
ALTER TABLE employees ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP;
ALTER TABLE employees ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP NOT NULL DEFAULT NOW();

-- ── DEPARTMENTS (add new columns) ─────────────────────────────────────────────
ALTER TABLE departments ADD COLUMN IF NOT EXISTS company_id INT;
ALTER TABLE departments ADD COLUMN IF NOT EXISTS parent_dept_id INT;
ALTER TABLE departments ADD COLUMN IF NOT EXISTS cost_center TEXT;

-- ── DESIGNATIONS (add new columns) ────────────────────────────────────────────
ALTER TABLE designations ADD COLUMN IF NOT EXISTS company_id INT;
ALTER TABLE designations ADD COLUMN IF NOT EXISTS code TEXT;

-- ── ONBOARDING TASKS ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS onboarding_tasks (
  id SERIAL PRIMARY KEY,
  company_id INT,
  title TEXT NOT NULL,
  description TEXT,
  responsible TEXT DEFAULT 'hr',
  order_index INT NOT NULL DEFAULT 0,
  is_mandatory BOOLEAN NOT NULL DEFAULT true,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS employee_onboarding (
  id SERIAL PRIMARY KEY,
  employee_id INT NOT NULL,
  task_id INT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  completed_at TIMESTAMP,
  completed_by INT,
  notes TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ── ATTENDANCE (add new columns) ──────────────────────────────────────────────
ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS overtime_hours DECIMAL(4,2);
ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS source TEXT DEFAULT 'manual';
ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS location JSONB;
ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS regularization_approved_by INT;

-- ── SHIFTS ────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS shifts (
  id SERIAL PRIMARY KEY,
  company_id INT,
  name TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  break_minutes INT DEFAULT 60,
  grace_minutes INT DEFAULT 15,
  overtime_after_minutes INT DEFAULT 30,
  is_default BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS employee_shifts (
  id SERIAL PRIMARY KEY,
  employee_id INT NOT NULL,
  shift_id INT NOT NULL,
  effective_from DATE NOT NULL,
  effective_to DATE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ── HOLIDAYS (add columns) ────────────────────────────────────────────────────
ALTER TABLE holidays ADD COLUMN IF NOT EXISTS company_id INT;
ALTER TABLE holidays ADD COLUMN IF NOT EXISTS applicable_locations JSONB;

-- ── LEAVE TYPES (add columns) ─────────────────────────────────────────────────
ALTER TABLE leave_types ADD COLUMN IF NOT EXISTS company_id INT;
ALTER TABLE leave_types ADD COLUMN IF NOT EXISTS color TEXT DEFAULT '#3b82f6';
ALTER TABLE leave_types ADD COLUMN IF NOT EXISTS days_allowed_per_year DECIMAL(5,2) DEFAULT 0;
ALTER TABLE leave_types ADD COLUMN IF NOT EXISTS carry_forward_limit INT DEFAULT 0;
ALTER TABLE leave_types ADD COLUMN IF NOT EXISTS encashable BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE leave_types ADD COLUMN IF NOT EXISTS encash_limit INT DEFAULT 0;
ALTER TABLE leave_types ADD COLUMN IF NOT EXISTS requires_approval BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE leave_types ADD COLUMN IF NOT EXISTS min_days DECIMAL(3,1) DEFAULT 0.5;
ALTER TABLE leave_types ADD COLUMN IF NOT EXISTS max_days INT DEFAULT 365;
ALTER TABLE leave_types ADD COLUMN IF NOT EXISTS requires_document BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE leave_types ADD COLUMN IF NOT EXISTS applicable_gender TEXT DEFAULT 'all';
ALTER TABLE leave_types ADD COLUMN IF NOT EXISTS accrual_type TEXT DEFAULT 'upfront';
ALTER TABLE leave_types ADD COLUMN IF NOT EXISTS notice_days_required INT DEFAULT 0;

-- ── LEAVE BALANCES (add columns) ──────────────────────────────────────────────
ALTER TABLE leave_balances ADD COLUMN IF NOT EXISTS opening_balance DECIMAL(5,2) DEFAULT 0;
ALTER TABLE leave_balances ADD COLUMN IF NOT EXISTS accrued DECIMAL(5,2) DEFAULT 0;
ALTER TABLE leave_balances ADD COLUMN IF NOT EXISTS pending_approval DECIMAL(5,2) DEFAULT 0;
ALTER TABLE leave_balances ADD COLUMN IF NOT EXISTS carried_forward DECIMAL(5,2) DEFAULT 0;
ALTER TABLE leave_balances ADD COLUMN IF NOT EXISTS lapsed DECIMAL(5,2) DEFAULT 0;
ALTER TABLE leave_balances ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP NOT NULL DEFAULT NOW();

-- ── LEAVE REQUESTS (add columns) ──────────────────────────────────────────────
ALTER TABLE leave_requests ADD COLUMN IF NOT EXISTS level1_approver_id INT;
ALTER TABLE leave_requests ADD COLUMN IF NOT EXISTS level1_status TEXT;
ALTER TABLE leave_requests ADD COLUMN IF NOT EXISTS level1_at TIMESTAMP;
ALTER TABLE leave_requests ADD COLUMN IF NOT EXISTS level1_remarks TEXT;
ALTER TABLE leave_requests ADD COLUMN IF NOT EXISTS level2_approver_id INT;
ALTER TABLE leave_requests ADD COLUMN IF NOT EXISTS level2_status TEXT;
ALTER TABLE leave_requests ADD COLUMN IF NOT EXISTS level2_at TIMESTAMP;
ALTER TABLE leave_requests ADD COLUMN IF NOT EXISTS level2_remarks TEXT;
ALTER TABLE leave_requests ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMP;
ALTER TABLE leave_requests ADD COLUMN IF NOT EXISTS cancellation_reason TEXT;

-- ── SALARY COMPONENTS ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS salary_components (
  id SERIAL PRIMARY KEY,
  company_id INT,
  name TEXT NOT NULL,
  code TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'earning',
  calc_type TEXT NOT NULL DEFAULT 'flat',
  formula TEXT,
  is_taxable BOOLEAN NOT NULL DEFAULT true,
  is_pf_applicable BOOLEAN NOT NULL DEFAULT false,
  is_mandatory BOOLEAN NOT NULL DEFAULT false,
  display_order INT DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ── SALARY STRUCTURES (add columns) ──────────────────────────────────────────
ALTER TABLE salary_structures ADD COLUMN IF NOT EXISTS company_id INT;
ALTER TABLE salary_structures ADD COLUMN IF NOT EXISTS name TEXT;
ALTER TABLE salary_structures ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE salary_structures ADD COLUMN IF NOT EXISTS is_default BOOLEAN NOT NULL DEFAULT false;

-- ── SALARY STRUCTURE COMPONENTS ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS salary_structure_components (
  id SERIAL PRIMARY KEY,
  structure_id INT NOT NULL,
  component_id INT NOT NULL,
  value DECIMAL(12,2),
  formula_override TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ── EMPLOYEE SALARY ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS employee_salary (
  id SERIAL PRIMARY KEY,
  employee_id INT NOT NULL,
  structure_id INT,
  ctc_annual DECIMAL(12,2) NOT NULL,
  basic DECIMAL(12,2) NOT NULL,
  effective_from DATE NOT NULL,
  effective_to DATE,
  increment_reason TEXT,
  approved_by INT,
  revision_history JSONB DEFAULT '[]',
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ── PAYROLL RUNS (add columns) ────────────────────────────────────────────────
ALTER TABLE payroll_runs ADD COLUMN IF NOT EXISTS company_id INT;
ALTER TABLE payroll_runs ADD COLUMN IF NOT EXISTS total_employer_contributions DECIMAL(14,2) DEFAULT 0;
ALTER TABLE payroll_runs ADD COLUMN IF NOT EXISTS processed_by INT;
ALTER TABLE payroll_runs ADD COLUMN IF NOT EXISTS approved_by INT;
ALTER TABLE payroll_runs ADD COLUMN IF NOT EXISTS approved_at TIMESTAMP;

-- ── PAYSLIPS (add columns) ────────────────────────────────────────────────────
ALTER TABLE payslips ADD COLUMN IF NOT EXISTS earnings JSONB DEFAULT '{}';
ALTER TABLE payslips ADD COLUMN IF NOT EXISTS deductions JSONB DEFAULT '{}';
ALTER TABLE payslips ADD COLUMN IF NOT EXISTS employer_contributions JSONB DEFAULT '{}';
ALTER TABLE payslips ADD COLUMN IF NOT EXISTS ytd_earnings DECIMAL(14,2) DEFAULT 0;
ALTER TABLE payslips ADD COLUMN IF NOT EXISTS ytd_deductions DECIMAL(14,2) DEFAULT 0;
ALTER TABLE payslips ADD COLUMN IF NOT EXISTS tds_amount DECIMAL(12,2) DEFAULT 0;
ALTER TABLE payslips ADD COLUMN IF NOT EXISTS pdf_url TEXT;
ALTER TABLE payslips ADD COLUMN IF NOT EXISTS is_emailed BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE payslips ADD COLUMN IF NOT EXISTS emailed_at TIMESTAMP;
ALTER TABLE payslips ADD COLUMN IF NOT EXISTS working_days INT DEFAULT 26;
ALTER TABLE payslips ADD COLUMN IF NOT EXISTS present_days DECIMAL(4,1) DEFAULT 0;
ALTER TABLE payslips ADD COLUMN IF NOT EXISTS lop_days DECIMAL(4,1) DEFAULT 0;
ALTER TABLE payslips ADD COLUMN IF NOT EXISTS paid_days DECIMAL(4,1) DEFAULT 0;

-- ── REVIEW CYCLES ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS review_cycles (
  id SERIAL PRIMARY KEY,
  company_id INT,
  name TEXT NOT NULL,
  year INT NOT NULL,
  frequency TEXT NOT NULL DEFAULT 'annual',
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  self_review_deadline DATE,
  manager_review_deadline DATE,
  status TEXT NOT NULL DEFAULT 'upcoming',
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ── GOALS (add columns) ───────────────────────────────────────────────────────
ALTER TABLE goals ADD COLUMN IF NOT EXISTS review_cycle_id INT;
ALTER TABLE goals ADD COLUMN IF NOT EXISTS type TEXT DEFAULT 'individual';
ALTER TABLE goals ADD COLUMN IF NOT EXISTS key_results JSONB DEFAULT '[]';
ALTER TABLE goals ADD COLUMN IF NOT EXISTS visibility TEXT DEFAULT 'manager';
ALTER TABLE goals ADD COLUMN IF NOT EXISTS created_by INT;
ALTER TABLE goals ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP NOT NULL DEFAULT NOW();

-- ── REVIEWS (add columns) ─────────────────────────────────────────────────────
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS review_cycle_id INT;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS self_rating DECIMAL(3,1);
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS self_comments TEXT;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS manager_rating DECIMAL(3,1);
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS manager_comments TEXT;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS final_rating DECIMAL(3,1);
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS potential_rating DECIMAL(3,1);
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS strengths TEXT;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS improvements TEXT;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS pip_required BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS pip_details TEXT;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMP;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS finalized_at TIMESTAMP;

-- ── PEER FEEDBACK ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS peer_feedback (
  id SERIAL PRIMARY KEY,
  from_id INT NOT NULL,
  to_id INT NOT NULL,
  review_cycle_id INT,
  relationship TEXT DEFAULT 'peer',
  ratings JSONB DEFAULT '{}',
  comments TEXT,
  is_anonymous BOOLEAN NOT NULL DEFAULT false,
  submitted_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ── JOBS (add columns) ────────────────────────────────────────────────────────
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS company_id INT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS slug TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS designation_id INT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS responsibilities TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS min_experience INT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS max_experience INT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS min_salary DECIMAL(12,2);
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS max_salary DECIMAL(12,2);
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'INR';
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS skills_required JSONB DEFAULT '[]';
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS filled INT DEFAULT 0;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS source_links JSONB DEFAULT '{}';
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS posted_by INT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS posted_at TIMESTAMP;

-- ── PIPELINE STAGES ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS pipeline_stages (
  id SERIAL PRIMARY KEY,
  job_id INT NOT NULL,
  name TEXT NOT NULL,
  order_index INT NOT NULL DEFAULT 0,
  stage_type TEXT NOT NULL DEFAULT 'applied',
  sla_days INT DEFAULT 7,
  email_template_id INT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ── CANDIDATES (add columns) ──────────────────────────────────────────────────
ALTER TABLE candidates ADD COLUMN IF NOT EXISTS company_id INT;
ALTER TABLE candidates ADD COLUMN IF NOT EXISTS current_company TEXT;
ALTER TABLE candidates ADD COLUMN IF NOT EXISTS current_designation TEXT;
ALTER TABLE candidates ADD COLUMN IF NOT EXISTS current_ctc DECIMAL(12,2);
ALTER TABLE candidates ADD COLUMN IF NOT EXISTS expected_ctc DECIMAL(12,2);
ALTER TABLE candidates ADD COLUMN IF NOT EXISTS notice_period_days INT DEFAULT 30;
ALTER TABLE candidates ADD COLUMN IF NOT EXISTS total_experience_months INT;
ALTER TABLE candidates ADD COLUMN IF NOT EXISTS resume_url TEXT;
ALTER TABLE candidates ADD COLUMN IF NOT EXISTS parsed_data JSONB DEFAULT '{}';
ALTER TABLE candidates ADD COLUMN IF NOT EXISTS cover_letter TEXT;
ALTER TABLE candidates ADD COLUMN IF NOT EXISTS portfolio_url TEXT;
ALTER TABLE candidates ADD COLUMN IF NOT EXISTS linkedin_url TEXT;
ALTER TABLE candidates ADD COLUMN IF NOT EXISTS source TEXT DEFAULT 'direct';
ALTER TABLE candidates ADD COLUMN IF NOT EXISTS referred_by INT;
ALTER TABLE candidates ADD COLUMN IF NOT EXISTS current_stage TEXT DEFAULT 'applied';
ALTER TABLE candidates ADD COLUMN IF NOT EXISTS ai_score DECIMAL(5,2);
ALTER TABLE candidates ADD COLUMN IF NOT EXISTS ai_score_breakdown JSONB DEFAULT '{}';
ALTER TABLE candidates ADD COLUMN IF NOT EXISTS is_duplicate BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE candidates ADD COLUMN IF NOT EXISTS duplicate_of INT;
ALTER TABLE candidates ADD COLUMN IF NOT EXISTS blacklist_reason TEXT;
ALTER TABLE candidates ADD COLUMN IF NOT EXISTS converted_to_employee_id INT;

-- ── CANDIDATE STAGE HISTORY ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS candidate_stage_history (
  id SERIAL PRIMARY KEY,
  candidate_id INT NOT NULL,
  job_id INT,
  from_stage TEXT,
  to_stage TEXT NOT NULL,
  moved_by INT,
  moved_at TIMESTAMP NOT NULL DEFAULT NOW(),
  notes TEXT,
  rejection_reason TEXT
);

-- ── INTERVIEWS (add columns) ──────────────────────────────────────────────────
ALTER TABLE interviews ADD COLUMN IF NOT EXISTS round_number INT DEFAULT 1;
ALTER TABLE interviews ADD COLUMN IF NOT EXISTS round_name TEXT;
ALTER TABLE interviews ADD COLUMN IF NOT EXISTS interview_type TEXT DEFAULT 'hr';
ALTER TABLE interviews ADD COLUMN IF NOT EXISTS duration_minutes INT DEFAULT 60;
ALTER TABLE interviews ADD COLUMN IF NOT EXISTS mode TEXT DEFAULT 'video';
ALTER TABLE interviews ADD COLUMN IF NOT EXISTS meet_link TEXT;
ALTER TABLE interviews ADD COLUMN IF NOT EXISTS interviewers JSONB DEFAULT '[]';
ALTER TABLE interviews ADD COLUMN IF NOT EXISTS feedback JSONB DEFAULT '{}';
ALTER TABLE interviews ADD COLUMN IF NOT EXISTS overall_rating DECIMAL(3,1);
ALTER TABLE interviews ADD COLUMN IF NOT EXISTS recommendation TEXT;

-- ── OFFERS ────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS offers (
  id SERIAL PRIMARY KEY,
  candidate_id INT NOT NULL,
  job_id INT NOT NULL,
  ctc DECIMAL(12,2) NOT NULL,
  joining_date DATE,
  offer_letter_url TEXT,
  status TEXT NOT NULL DEFAULT 'draft',
  valid_till DATE,
  sent_at TIMESTAMP,
  responded_at TIMESTAMP,
  rejection_reason TEXT,
  created_by INT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ── CAREER PAGE SETTINGS ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS career_page_settings (
  id SERIAL PRIMARY KEY,
  company_id INT NOT NULL,
  headline TEXT DEFAULT 'Join Our Team',
  sub_headline TEXT,
  about_text TEXT,
  culture_text TEXT,
  perks JSONB DEFAULT '[]',
  hero_image_url TEXT,
  logo_url TEXT,
  brand_color TEXT DEFAULT '#3b82f6',
  custom_domain TEXT,
  is_published BOOLEAN NOT NULL DEFAULT false,
  seo_title TEXT,
  seo_description TEXT,
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ── IMPORT TEMPLATES ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS import_templates (
  id SERIAL PRIMARY KEY,
  company_id INT,
  module TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  field_mappings JSONB DEFAULT '[]',
  validation_rules JSONB DEFAULT '{}',
  is_default BOOLEAN NOT NULL DEFAULT false,
  created_by INT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ── IMPORT JOBS ───────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS import_jobs (
  id SERIAL PRIMARY KEY,
  company_id INT,
  template_id INT,
  module TEXT NOT NULL,
  file_url TEXT,
  file_name TEXT,
  original_headers JSONB DEFAULT '[]',
  total_rows INT DEFAULT 0,
  processed_rows INT DEFAULT 0,
  success_count INT DEFAULT 0,
  failed_count INT DEFAULT 0,
  skipped_count INT DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending',
  error_report_url TEXT,
  field_mappings JSONB DEFAULT '[]',
  started_at TIMESTAMP,
  completed_at TIMESTAMP,
  created_by INT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ── IMPORT ROW ERRORS ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS import_row_errors (
  id SERIAL PRIMARY KEY,
  import_job_id INT NOT NULL,
  row_number INT NOT NULL,
  raw_data JSONB DEFAULT '{}',
  errors JSONB DEFAULT '[]',
  resolution_status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ── EMAIL TEMPLATES ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS email_templates (
  id SERIAL PRIMARY KEY,
  company_id INT,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  subject TEXT NOT NULL,
  body_html TEXT NOT NULL,
  body_text TEXT,
  variables JSONB DEFAULT '[]',
  category TEXT DEFAULT 'general',
  trigger_event TEXT,
  cc_roles JSONB DEFAULT '[]',
  attachments JSONB DEFAULT '[]',
  is_active BOOLEAN NOT NULL DEFAULT true,
  is_system_template BOOLEAN NOT NULL DEFAULT false,
  language TEXT DEFAULT 'en',
  created_by INT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ── EMAIL LOGS ────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS email_logs (
  id SERIAL PRIMARY KEY,
  company_id INT,
  template_id INT,
  to_email TEXT NOT NULL,
  cc_emails JSONB DEFAULT '[]',
  subject TEXT NOT NULL,
  body_html TEXT,
  status TEXT NOT NULL DEFAULT 'queued',
  provider_message_id TEXT,
  error_message TEXT,
  opened_at TIMESTAMP,
  related_to_type TEXT,
  related_to_id INT,
  sent_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ── NOTIFICATIONS (add columns) ───────────────────────────────────────────────
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS company_id INT;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS action_url TEXT;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS related_to_type TEXT;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS related_to_id INT;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS read_at TIMESTAMP;

-- ── AUDIT LOGS (add columns) ──────────────────────────────────────────────────
ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS company_id INT;
ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS old_values JSONB;
ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS new_values JSONB;
ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS changed_fields JSONB;
ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS is_sensitive BOOLEAN NOT NULL DEFAULT false;

-- ── SYSTEM SETTINGS ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS system_settings (
  id SERIAL PRIMARY KEY,
  company_id INT,
  key TEXT NOT NULL,
  value JSONB,
  description TEXT,
  updated_by INT,
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ── EXIT RECORDS (add columns) ────────────────────────────────────────────────
ALTER TABLE exit_records ADD COLUMN IF NOT EXISTS notice_waived BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE exit_records ADD COLUMN IF NOT EXISTS reason_category TEXT;
ALTER TABLE exit_records ADD COLUMN IF NOT EXISTS exit_interview JSONB DEFAULT '{}';
ALTER TABLE exit_records ADD COLUMN IF NOT EXISTS assets_returned JSONB DEFAULT '[]';
ALTER TABLE exit_records ADD COLUMN IF NOT EXISTS accounts_revoked JSONB DEFAULT '[]';
ALTER TABLE exit_records ADD COLUMN IF NOT EXISTS handover_employee_id INT;
ALTER TABLE exit_records ADD COLUMN IF NOT EXISTS settlement_gross DECIMAL(12,2);
ALTER TABLE exit_records ADD COLUMN IF NOT EXISTS settlement_deductions DECIMAL(12,2);
ALTER TABLE exit_records ADD COLUMN IF NOT EXISTS settlement_net DECIMAL(12,2);
ALTER TABLE exit_records ADD COLUMN IF NOT EXISTS settlement_paid_on DATE;
ALTER TABLE exit_records ADD COLUMN IF NOT EXISTS experience_letter_url TEXT;
ALTER TABLE exit_records ADD COLUMN IF NOT EXISTS relieving_letter_url TEXT;
ALTER TABLE exit_records ADD COLUMN IF NOT EXISTS noc_letter_url TEXT;
ALTER TABLE exit_records ADD COLUMN IF NOT EXISTS fnf_status TEXT DEFAULT 'pending';
ALTER TABLE exit_records ADD COLUMN IF NOT EXISTS initiated_by INT;
ALTER TABLE exit_records ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP NOT NULL DEFAULT NOW();

SELECT 'Migration completed successfully' AS status;
