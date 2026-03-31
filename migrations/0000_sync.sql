CREATE TABLE "attendance_records" (
	"id" serial PRIMARY KEY NOT NULL,
	"employee_id" integer NOT NULL,
	"date" date NOT NULL,
	"check_in" timestamp,
	"check_out" timestamp,
	"working_hours" numeric(4, 2),
	"overtime_hours" numeric(4, 2),
	"status" text DEFAULT 'present' NOT NULL,
	"is_manual" boolean DEFAULT false NOT NULL,
	"is_regularized" boolean DEFAULT false NOT NULL,
	"regularization_reason" text,
	"regularization_approved_by" integer,
	"source" text DEFAULT 'manual',
	"location" jsonb,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer,
	"user_id" integer,
	"module" text NOT NULL,
	"action" text NOT NULL,
	"record_id" integer,
	"description" text,
	"old_values" jsonb,
	"new_values" jsonb,
	"changed_fields" jsonb,
	"ip_address" text,
	"user_agent" text,
	"is_sensitive" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "candidate_stage_history" (
	"id" serial PRIMARY KEY NOT NULL,
	"candidate_id" integer NOT NULL,
	"job_id" integer,
	"from_stage" text,
	"to_stage" text NOT NULL,
	"moved_by" integer,
	"moved_at" timestamp DEFAULT now() NOT NULL,
	"notes" text,
	"rejection_reason" text
);
--> statement-breakpoint
CREATE TABLE "candidates" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer,
	"job_id" integer,
	"first_name" text NOT NULL,
	"last_name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text,
	"current_company" text,
	"current_designation" text,
	"current_ctc" numeric(12, 2),
	"expected_ctc" numeric(12, 2),
	"notice_period_days" integer DEFAULT 30,
	"total_experience_months" integer,
	"resume_url" text,
	"parsed_data" jsonb DEFAULT '{}'::jsonb,
	"cover_letter" text,
	"portfolio_url" text,
	"linkedin_url" text,
	"source" text DEFAULT 'direct',
	"referred_by" integer,
	"current_stage" text DEFAULT 'applied',
	"ai_score" numeric(5, 2),
	"ai_score_breakdown" jsonb DEFAULT '{}'::jsonb,
	"is_duplicate" boolean DEFAULT false NOT NULL,
	"duplicate_of" integer,
	"status" text DEFAULT 'active' NOT NULL,
	"blacklist_reason" text,
	"converted_to_employee_id" integer,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "career_page_settings" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer NOT NULL,
	"headline" text DEFAULT 'Join Our Team',
	"sub_headline" text,
	"about_text" text,
	"culture_text" text,
	"perks" jsonb DEFAULT '[]'::jsonb,
	"hero_image_url" text,
	"logo_url" text,
	"brand_color" text DEFAULT '#3b82f6',
	"custom_domain" text,
	"is_published" boolean DEFAULT false NOT NULL,
	"seo_title" text,
	"seo_description" text,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "companies" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"logo_url" text,
	"primary_color" text DEFAULT '#3b82f6',
	"address" text,
	"cin" text,
	"gstin" text,
	"pan" text,
	"financial_year_start" integer DEFAULT 4,
	"payroll_cycle_start" integer DEFAULT 1,
	"working_days" jsonb DEFAULT '["Monday","Tuesday","Wednesday","Thursday","Friday"]'::jsonb,
	"timezone" text DEFAULT 'Asia/Kolkata',
	"phone" text,
	"email" text,
	"website" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "companies_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "company_settings" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text DEFAULT 'My Company' NOT NULL,
	"logo" text,
	"address" text,
	"city" text,
	"state" text,
	"country" text DEFAULT 'India',
	"cin" text,
	"gstin" text,
	"pan" text,
	"email" text,
	"phone" text,
	"website" text,
	"financial_year_start" integer DEFAULT 4,
	"working_days" integer DEFAULT 5,
	"payroll_cycle_day" integer DEFAULT 1,
	"probation_period_days" integer DEFAULT 90,
	"notice_period_days" integer DEFAULT 30,
	"primary_color" text DEFAULT '#3b82f6',
	"timezone" text DEFAULT 'Asia/Kolkata',
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "departments" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer,
	"name" text NOT NULL,
	"code" text,
	"head_id" integer,
	"parent_dept_id" integer,
	"cost_center" text,
	"description" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "designations" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer,
	"title" text NOT NULL,
	"code" text,
	"department_id" integer,
	"level" integer DEFAULT 1,
	"description" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "documents" (
	"id" serial PRIMARY KEY NOT NULL,
	"employee_id" integer NOT NULL,
	"doc_type" text DEFAULT 'other' NOT NULL,
	"file_url" text,
	"file_name" text,
	"file_size" integer,
	"mime_type" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"rejection_reason" text,
	"expiry_date" date,
	"verified_by" integer,
	"verified_at" timestamp,
	"uploaded_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "email_logs" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer,
	"template_id" integer,
	"to_email" text NOT NULL,
	"cc_emails" jsonb DEFAULT '[]'::jsonb,
	"subject" text NOT NULL,
	"body_html" text,
	"status" text DEFAULT 'queued' NOT NULL,
	"provider_message_id" text,
	"error_message" text,
	"opened_at" timestamp,
	"related_to_type" text,
	"related_to_id" integer,
	"sent_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "email_templates" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"subject" text NOT NULL,
	"body_html" text NOT NULL,
	"body_text" text,
	"variables" jsonb DEFAULT '[]'::jsonb,
	"category" text DEFAULT 'general',
	"trigger_event" text,
	"cc_roles" jsonb DEFAULT '[]'::jsonb,
	"attachments" jsonb DEFAULT '[]'::jsonb,
	"is_active" boolean DEFAULT true NOT NULL,
	"is_system_template" boolean DEFAULT false NOT NULL,
	"language" text DEFAULT 'en',
	"created_by" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "employee_onboarding" (
	"id" serial PRIMARY KEY NOT NULL,
	"employee_id" integer NOT NULL,
	"task_id" integer NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"completed_at" timestamp,
	"completed_by" integer,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "employee_salary" (
	"id" serial PRIMARY KEY NOT NULL,
	"employee_id" integer NOT NULL,
	"structure_id" integer,
	"ctc_annual" numeric(12, 2) NOT NULL,
	"basic" numeric(12, 2) NOT NULL,
	"effective_from" date NOT NULL,
	"effective_to" date,
	"increment_reason" text,
	"approved_by" integer,
	"revision_history" jsonb DEFAULT '[]'::jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "employee_shifts" (
	"id" serial PRIMARY KEY NOT NULL,
	"employee_id" integer NOT NULL,
	"shift_id" integer NOT NULL,
	"effective_from" date NOT NULL,
	"effective_to" date,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "employees" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer,
	"emp_id" text NOT NULL,
	"user_id" integer,
	"first_name" text NOT NULL,
	"last_name" text NOT NULL,
	"email" text NOT NULL,
	"personal_email" text,
	"phone" text,
	"alt_phone" text,
	"dob" date,
	"gender" text,
	"blood_group" text,
	"marital_status" text,
	"nationality" text DEFAULT 'Indian',
	"current_address" jsonb,
	"permanent_address" jsonb,
	"emergency_contact" jsonb,
	"department_id" integer,
	"designation_id" integer,
	"manager_id" integer,
	"employment_type" text DEFAULT 'full_time',
	"work_location" text DEFAULT 'office',
	"status" text DEFAULT 'active' NOT NULL,
	"joining_date" date,
	"confirmation_date" date,
	"notice_period_days" integer DEFAULT 30,
	"exit_date" date,
	"exit_reason" text,
	"pan_number" text,
	"aadhaar_number" text,
	"uan_number" text,
	"esic_number" text,
	"bank_name" text,
	"bank_account" text,
	"bank_ifsc" text,
	"profile_photo_url" text,
	"onboarding_completed_at" timestamp,
	"metadata" jsonb DEFAULT '{}'::jsonb,
	"ctc" numeric(12, 2),
	"city" text,
	"state" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"deleted_at" timestamp,
	CONSTRAINT "employees_emp_id_unique" UNIQUE("emp_id"),
	CONSTRAINT "employees_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "exit_records" (
	"id" serial PRIMARY KEY NOT NULL,
	"employee_id" integer NOT NULL,
	"resignation_date" date,
	"last_working_date" date,
	"notice_period_days" integer DEFAULT 30,
	"notice_waived" boolean DEFAULT false NOT NULL,
	"exit_type" text DEFAULT 'resignation' NOT NULL,
	"reason_category" text,
	"reason" text,
	"exit_interview" jsonb DEFAULT '{}'::jsonb,
	"assets_returned" jsonb DEFAULT '[]'::jsonb,
	"accounts_revoked" jsonb DEFAULT '[]'::jsonb,
	"handover_employee_id" integer,
	"settlement_gross" numeric(12, 2),
	"settlement_deductions" numeric(12, 2),
	"settlement_net" numeric(12, 2),
	"settlement_paid_on" date,
	"experience_letter_url" text,
	"relieving_letter_url" text,
	"noc_letter_url" text,
	"fnf_status" text DEFAULT 'pending',
	"status" text DEFAULT 'initiated' NOT NULL,
	"initiated_by" integer,
	"approved_by" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "goals" (
	"id" serial PRIMARY KEY NOT NULL,
	"employee_id" integer NOT NULL,
	"review_cycle_id" integer,
	"title" text NOT NULL,
	"description" text,
	"type" text DEFAULT 'individual',
	"key_results" jsonb DEFAULT '[]'::jsonb,
	"weightage" numeric(5, 2) DEFAULT '25',
	"due_date" date,
	"status" text DEFAULT 'not_started' NOT NULL,
	"progress" numeric(5, 2) DEFAULT '0',
	"visibility" text DEFAULT 'manager',
	"category" text,
	"created_by" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "holidays" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer,
	"name" text NOT NULL,
	"date" date NOT NULL,
	"type" text DEFAULT 'national' NOT NULL,
	"is_optional" boolean DEFAULT false NOT NULL,
	"applicable_locations" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "import_jobs" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer,
	"template_id" integer,
	"module" text NOT NULL,
	"file_url" text,
	"file_name" text,
	"original_headers" jsonb DEFAULT '[]'::jsonb,
	"total_rows" integer DEFAULT 0,
	"processed_rows" integer DEFAULT 0,
	"success_count" integer DEFAULT 0,
	"failed_count" integer DEFAULT 0,
	"skipped_count" integer DEFAULT 0,
	"status" text DEFAULT 'pending' NOT NULL,
	"error_report_url" text,
	"field_mappings" jsonb DEFAULT '[]'::jsonb,
	"started_at" timestamp,
	"completed_at" timestamp,
	"created_by" integer,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "import_row_errors" (
	"id" serial PRIMARY KEY NOT NULL,
	"import_job_id" integer NOT NULL,
	"row_number" integer NOT NULL,
	"raw_data" jsonb DEFAULT '{}'::jsonb,
	"errors" jsonb DEFAULT '[]'::jsonb,
	"resolution_status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "import_templates" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer,
	"module" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"field_mappings" jsonb DEFAULT '[]'::jsonb,
	"validation_rules" jsonb DEFAULT '{}'::jsonb,
	"is_default" boolean DEFAULT false NOT NULL,
	"created_by" integer,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "interviews" (
	"id" serial PRIMARY KEY NOT NULL,
	"candidate_id" integer NOT NULL,
	"job_id" integer NOT NULL,
	"round_number" integer DEFAULT 1,
	"round_name" text,
	"interview_type" text DEFAULT 'hr',
	"scheduled_at" timestamp NOT NULL,
	"duration_minutes" integer DEFAULT 60,
	"mode" text DEFAULT 'video',
	"meet_link" text,
	"interviewers" jsonb DEFAULT '[]'::jsonb,
	"feedback" jsonb DEFAULT '{}'::jsonb,
	"overall_rating" numeric(3, 1),
	"recommendation" text,
	"status" text DEFAULT 'scheduled' NOT NULL,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "jobs" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer,
	"title" text NOT NULL,
	"slug" text,
	"department_id" integer,
	"designation_id" integer,
	"description" text,
	"requirements" text,
	"responsibilities" text,
	"employment_type" text DEFAULT 'full_time',
	"work_location" text,
	"location" text,
	"min_experience" integer,
	"max_experience" integer,
	"min_salary" numeric(12, 2),
	"max_salary" numeric(12, 2),
	"currency" text DEFAULT 'INR',
	"skills_required" jsonb DEFAULT '[]'::jsonb,
	"job_type" text DEFAULT 'full_time',
	"openings" integer DEFAULT 1,
	"filled" integer DEFAULT 0,
	"visibility" text DEFAULT 'external',
	"status" text DEFAULT 'draft' NOT NULL,
	"posted_by" integer,
	"posted_at" timestamp,
	"closing_date" date,
	"source_links" jsonb DEFAULT '{}'::jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "leave_balances" (
	"id" serial PRIMARY KEY NOT NULL,
	"employee_id" integer NOT NULL,
	"leave_type_id" integer NOT NULL,
	"year" integer NOT NULL,
	"opening_balance" numeric(5, 2) DEFAULT '0',
	"accrued" numeric(5, 2) DEFAULT '0',
	"used" numeric(5, 2) DEFAULT '0',
	"pending_approval" numeric(5, 2) DEFAULT '0',
	"carried_forward" numeric(5, 2) DEFAULT '0',
	"lapsed" numeric(5, 2) DEFAULT '0',
	"total" numeric(5, 2) DEFAULT '0',
	"pending" numeric(5, 2) DEFAULT '0',
	"carry_forward" numeric(5, 2) DEFAULT '0',
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "leave_requests" (
	"id" serial PRIMARY KEY NOT NULL,
	"employee_id" integer NOT NULL,
	"leave_type_id" integer NOT NULL,
	"from_date" date NOT NULL,
	"to_date" date NOT NULL,
	"total_days" numeric(4, 1) DEFAULT '1',
	"reason" text,
	"supporting_doc_url" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"level1_approver_id" integer,
	"level1_status" text,
	"level1_at" timestamp,
	"level1_remarks" text,
	"level2_approver_id" integer,
	"level2_status" text,
	"level2_at" timestamp,
	"level2_remarks" text,
	"cancelled_at" timestamp,
	"cancellation_reason" text,
	"approved_at" timestamp,
	"rejected_at" timestamp,
	"rejection_reason" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "leave_types" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer,
	"name" text NOT NULL,
	"code" text NOT NULL,
	"color" text DEFAULT '#3b82f6',
	"days_allowed_per_year" numeric(5, 2) DEFAULT '0',
	"carry_forward_limit" integer DEFAULT 0,
	"encashable" boolean DEFAULT false NOT NULL,
	"encash_limit" integer DEFAULT 0,
	"requires_approval" boolean DEFAULT true NOT NULL,
	"min_days" numeric(3, 1) DEFAULT '0.5',
	"max_days" integer DEFAULT 365,
	"requires_document" boolean DEFAULT false NOT NULL,
	"applicable_gender" text DEFAULT 'all',
	"accrual_type" text DEFAULT 'upfront',
	"notice_days_required" integer DEFAULT 0,
	"is_paid" boolean DEFAULT true NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"company_id" integer,
	"type" text DEFAULT 'info' NOT NULL,
	"title" text NOT NULL,
	"message" text NOT NULL,
	"action_url" text,
	"related_to_type" text,
	"related_to_id" integer,
	"is_read" boolean DEFAULT false NOT NULL,
	"read_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "offers" (
	"id" serial PRIMARY KEY NOT NULL,
	"candidate_id" integer NOT NULL,
	"job_id" integer NOT NULL,
	"ctc" numeric(12, 2) NOT NULL,
	"joining_date" date,
	"offer_letter_url" text,
	"status" text DEFAULT 'draft' NOT NULL,
	"valid_till" date,
	"sent_at" timestamp,
	"responded_at" timestamp,
	"rejection_reason" text,
	"created_by" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "onboarding_tasks" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer,
	"title" text NOT NULL,
	"description" text,
	"responsible" text DEFAULT 'hr',
	"order_index" integer DEFAULT 0 NOT NULL,
	"is_mandatory" boolean DEFAULT true NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payroll_runs" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer,
	"month" smallint NOT NULL,
	"year" smallint NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"total_employees" integer DEFAULT 0,
	"total_gross" numeric(14, 2) DEFAULT '0',
	"total_deductions" numeric(14, 2) DEFAULT '0',
	"total_net" numeric(14, 2) DEFAULT '0',
	"total_employer_contributions" numeric(14, 2) DEFAULT '0',
	"processed_at" timestamp,
	"processed_by" integer,
	"approved_by" integer,
	"approved_at" timestamp,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payslips" (
	"id" serial PRIMARY KEY NOT NULL,
	"payroll_run_id" integer NOT NULL,
	"employee_id" integer NOT NULL,
	"working_days" integer DEFAULT 26,
	"present_days" numeric(4, 1) DEFAULT '0',
	"lop_days" numeric(4, 1) DEFAULT '0',
	"paid_days" numeric(4, 1) DEFAULT '0',
	"earnings" jsonb DEFAULT '{}'::jsonb,
	"deductions" jsonb DEFAULT '{}'::jsonb,
	"employer_contributions" jsonb DEFAULT '{}'::jsonb,
	"gross_salary" numeric(12, 2) DEFAULT '0',
	"total_deductions" numeric(12, 2) DEFAULT '0',
	"net_salary" numeric(12, 2) DEFAULT '0',
	"ytd_earnings" numeric(14, 2) DEFAULT '0',
	"ytd_deductions" numeric(14, 2) DEFAULT '0',
	"tds_amount" numeric(12, 2) DEFAULT '0',
	"pdf_url" text,
	"is_emailed" boolean DEFAULT false NOT NULL,
	"emailed_at" timestamp,
	"status" text DEFAULT 'draft' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "peer_feedback" (
	"id" serial PRIMARY KEY NOT NULL,
	"from_id" integer NOT NULL,
	"to_id" integer NOT NULL,
	"review_cycle_id" integer,
	"relationship" text DEFAULT 'peer',
	"ratings" jsonb DEFAULT '{}'::jsonb,
	"comments" text,
	"is_anonymous" boolean DEFAULT false NOT NULL,
	"submitted_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "permissions" (
	"id" serial PRIMARY KEY NOT NULL,
	"role_id" integer NOT NULL,
	"module" text NOT NULL,
	"sub_module" text,
	"can_read" boolean DEFAULT false NOT NULL,
	"can_write" boolean DEFAULT false NOT NULL,
	"can_update" boolean DEFAULT false NOT NULL,
	"can_delete" boolean DEFAULT false NOT NULL,
	"can_export" boolean DEFAULT false NOT NULL,
	"can_import" boolean DEFAULT false NOT NULL,
	"field_restrictions" jsonb DEFAULT '{}'::jsonb
);
--> statement-breakpoint
CREATE TABLE "pipeline_stages" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" integer NOT NULL,
	"name" text NOT NULL,
	"order_index" integer DEFAULT 0 NOT NULL,
	"stage_type" text DEFAULT 'applied' NOT NULL,
	"sla_days" integer DEFAULT 7,
	"email_template_id" integer,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "review_cycles" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer,
	"name" text NOT NULL,
	"year" integer NOT NULL,
	"frequency" text DEFAULT 'annual' NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"self_review_deadline" date,
	"manager_review_deadline" date,
	"status" text DEFAULT 'upcoming' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reviews" (
	"id" serial PRIMARY KEY NOT NULL,
	"employee_id" integer NOT NULL,
	"reviewer_id" integer,
	"review_cycle_id" integer,
	"self_rating" numeric(3, 1),
	"self_comments" text,
	"manager_rating" numeric(3, 1),
	"manager_comments" text,
	"final_rating" numeric(3, 1),
	"potential_rating" numeric(3, 1),
	"strengths" text,
	"improvements" text,
	"pip_required" boolean DEFAULT false NOT NULL,
	"pip_details" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"submitted_at" timestamp,
	"finalized_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "role_child_route_permissions" (
	"id" serial PRIMARY KEY NOT NULL,
	"role_id" integer NOT NULL,
	"route_child_id" integer NOT NULL,
	"can_access" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "role_route_permissions" (
	"id" serial PRIMARY KEY NOT NULL,
	"role_id" integer NOT NULL,
	"route_table_id" integer NOT NULL,
	"can_access" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "roles" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer,
	"name" text NOT NULL,
	"description" text,
	"is_system_role" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "route_children" (
	"id" serial PRIMARY KEY NOT NULL,
	"route_table_id" integer NOT NULL,
	"label" text NOT NULL,
	"path" text NOT NULL,
	"path_pattern" text,
	"icon" text,
	"description" text,
	"is_visible_in_sidebar" boolean DEFAULT true NOT NULL,
	"order_index" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "route_tables" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer,
	"key" text NOT NULL,
	"label" text NOT NULL,
	"description" text,
	"icon" text,
	"path" text NOT NULL,
	"module" text,
	"parent_id" integer,
	"order_index" integer DEFAULT 0 NOT NULL,
	"is_visible_in_sidebar" boolean DEFAULT true NOT NULL,
	"is_public" boolean DEFAULT false NOT NULL,
	"badge_type" text,
	"badge_source" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "route_tables_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "salary_components" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer,
	"name" text NOT NULL,
	"code" text NOT NULL,
	"type" text DEFAULT 'earning' NOT NULL,
	"calc_type" text DEFAULT 'flat' NOT NULL,
	"formula" text,
	"is_taxable" boolean DEFAULT true NOT NULL,
	"is_pf_applicable" boolean DEFAULT false NOT NULL,
	"is_mandatory" boolean DEFAULT false NOT NULL,
	"display_order" integer DEFAULT 0,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "salary_structure_components" (
	"id" serial PRIMARY KEY NOT NULL,
	"structure_id" integer NOT NULL,
	"component_id" integer NOT NULL,
	"value" numeric(12, 2),
	"formula_override" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "salary_structures" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer,
	"employee_id" integer,
	"name" text,
	"description" text,
	"basic" numeric(12, 2) DEFAULT '0' NOT NULL,
	"hra" numeric(12, 2) DEFAULT '0' NOT NULL,
	"ta" numeric(12, 2) DEFAULT '0' NOT NULL,
	"special_allowance" numeric(12, 2) DEFAULT '0' NOT NULL,
	"medical_allowance" numeric(12, 2) DEFAULT '0',
	"pf_employee" numeric(12, 2) DEFAULT '0',
	"pf_employer" numeric(12, 2) DEFAULT '0',
	"esi_employee" numeric(12, 2) DEFAULT '0',
	"esi_employer" numeric(12, 2) DEFAULT '0',
	"professional_tax" numeric(12, 2) DEFAULT '0',
	"tds" numeric(12, 2) DEFAULT '0',
	"gross_salary" numeric(12, 2) DEFAULT '0' NOT NULL,
	"net_salary" numeric(12, 2) DEFAULT '0' NOT NULL,
	"effective_from" date DEFAULT '2024-01-01' NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shifts" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer,
	"name" text NOT NULL,
	"start_time" text NOT NULL,
	"end_time" text NOT NULL,
	"break_minutes" integer DEFAULT 60,
	"grace_minutes" integer DEFAULT 15,
	"overtime_after_minutes" integer DEFAULT 30,
	"is_default" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "system_settings" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer,
	"key" text NOT NULL,
	"value" jsonb,
	"description" text,
	"updated_by" integer,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_roles" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"role_id" integer NOT NULL,
	"assigned_at" timestamp DEFAULT now() NOT NULL,
	"assigned_by" integer
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"company_id" integer,
	"employee_id" integer,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"is_email_verified" boolean DEFAULT false NOT NULL,
	"last_login_at" timestamp,
	"refresh_token_hash" text,
	"password_reset_token" text,
	"password_reset_expires" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
