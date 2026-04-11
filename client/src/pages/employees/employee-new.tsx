import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useState, useEffect, useRef } from "react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";
import { ArrowLeft, Loader2, Upload, X, User, Briefcase, Shield } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Department, Designation, Employee } from "@shared/schema";
import "@/styles/premium-theme.css";

/* ── Form Schema ────────────────────────────────────────────────────────── */
const formSchema = z.object({
  firstName: z.string().min(1, "First name required"),
  lastName: z.string().min(1, "Last name required"),
  dob: z.string().optional(),
  gender: z.string().optional(),
  bloodGroup: z.string().optional(),
  maritalStatus: z.string().optional(),
  nationality: z.string().default("Indian"),

  personalEmail: z.string().email("Valid email required").optional().or(z.literal("")),
  workEmail: z.string().email("Work email required").min(1, "Work email required"),
  phone: z.string().optional(),
  altPhone: z.string().optional(),

  currentStreet: z.string().optional(),
  currentCity: z.string().optional(),
  currentState: z.string().optional(),
  currentPin: z.string().optional(),
  currentCountry: z.string().optional(),

  permanentSameAsCurrent: z.boolean().default(true),
  permStreet: z.string().optional(),
  permCity: z.string().optional(),
  permState: z.string().optional(),
  permPin: z.string().optional(),
  permCountry: z.string().optional(),

  emergencyContactName: z.string().optional(),
  emergencyContactRelation: z.string().optional(),
  emergencyContactPhone: z.string().optional(),

  departmentId: z.string().optional(),
  designationId: z.string().optional(),
  managerId: z.string().optional(),
  employmentType: z.string().default("full_time"),
  workLocation: z.string().default("office"),
  joiningDate: z.string().optional(),
  probationDays: z.coerce.number().default(0),
  confirmationDate: z.string().optional(),
  noticePeriodDays: z.coerce.number().default(30),
  status: z.string().default("active"),

  ctc: z.coerce.number().optional(),
  panNumber: z.string().optional(),
  aadhaarNumber: z.string().optional(),
  uanNumber: z.string().optional(),
  esicNumber: z.string().optional(),

  bankName: z.string().optional(),
  accountNumber: z.string().optional(),
  ifscCode: z.string().optional(),
  accountType: z.string().optional(),
  branchName: z.string().optional(),
  accountHolderName: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

/* ── Antg Form Field ────────────────────────────────────────────────────── */
function Field({
  label,
  error,
  required,
  children,
}: {
  label: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="ag-form-label">
        {label}{required && <span style={{ color: "var(--ag-danger)" }}> *</span>}
      </label>
      {children}
      {error && <span className="ag-form-error">{error}</span>}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════ */
export default function EmployeeNew() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [activeSection, setActiveSection] = useState<"personal" | "job" | "access">("personal");
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: departments = [] } = useQuery<Department[]>({ queryKey: ["/api/departments"] });
  const { data: designations = [] } = useQuery<Designation[]>({ queryKey: ["/api/designations"] });
  const { data: employees = [] } = useQuery<Employee[]>({ queryKey: ["/api/employees"] });

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      status: "active",
      joiningDate: new Date().toISOString().split("T")[0],
      nationality: "Indian",
      employmentType: "full_time",
      workLocation: "office",
      permanentSameAsCurrent: true,
      probationDays: 0,
      noticePeriodDays: 30,
    },
  });

  const joiningDate = watch("joiningDate");
  const probationDays = watch("probationDays");
  const permanentSameAsCurrent = watch("permanentSameAsCurrent");
  const deptId = watch("departmentId");
  const status = watch("status");

  useEffect(() => {
    if (joiningDate && probationDays !== undefined) {
      const date = new Date(joiningDate);
      date.setDate(date.getDate() + probationDays);
      setValue("confirmationDate", date.toISOString().split("T")[0]);
    }
  }, [joiningDate, probationDays, setValue]);

  const filteredDesignations = deptId
    ? designations.filter((d) => d.departmentId?.toString() === deptId)
    : designations;

  /* ── Avatar upload ────────────────────────────────────────────────────── */
  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => setAvatarPreview(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  /* ── Submit ───────────────────────────────────────────────────────────── */
  const createMutation = useMutation({
    mutationFn: async (data: FormValues) => {
      const payload = {
        ...data,
        email: data.workEmail,
        departmentId: data.departmentId ? parseInt(data.departmentId) : undefined,
        designationId: data.designationId ? parseInt(data.designationId) : undefined,
        managerId: data.managerId ? parseInt(data.managerId) : undefined,
        currentAddress: {
          street: data.currentStreet,
          city: data.currentCity,
          state: data.currentState,
          pin: data.currentPin,
          country: data.currentCountry,
        },
        permanentAddress: data.permanentSameAsCurrent
          ? {
              street: data.currentStreet,
              city: data.currentCity,
              state: data.currentState,
              pin: data.currentPin,
              country: data.currentCountry,
            }
          : {
              street: data.permStreet,
              city: data.permCity,
              state: data.permState,
              pin: data.permPin,
              country: data.permCountry,
            },
        emergencyContact: {
          name: data.emergencyContactName,
          relation: data.emergencyContactRelation,
          phone: data.emergencyContactPhone,
        },
        metadata: {
          personalEmail: data.personalEmail,
          altPhone: data.altPhone,
          nationality: data.nationality,
          maritalStatus: data.maritalStatus,
          bloodGroup: data.bloodGroup,
          employmentType: data.employmentType,
          workLocation: data.workLocation,
          probationDays: data.probationDays,
          bankDetails: {
            bankName: data.bankName,
            accountNumber: data.accountNumber,
            ifscCode: data.ifscCode,
            accountType: data.accountType,
            branchName: data.branchName,
            accountHolderName: data.accountHolderName,
          },
        },
      };
      const res = await apiRequest("POST", "/api/employees", payload);
      return res.json();
    },
    onSuccess: (emp) => {
      queryClient.invalidateQueries({ queryKey: ["/api/employees"] });
      toast({ title: "Employee created successfully" });
      navigate(`/employees/${emp.id}`);
    },
    onError: (err: Error) => {
      toast({ title: "Failed to create employee", description: err.message, variant: "destructive" });
    },
  });

  const sectionIcons = {
    personal: <User size={14} />,
    job: <Briefcase size={14} />,
    access: <Shield size={14} />,
  };

  return (
    <div className="ag-module" style={{ position: "relative", zIndex: 1 }}>
      <div className="p-4 md:p-6 lg:p-8 max-w-5xl mx-auto ag-fadeUp">

        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Link href="/employees">
              <button className="ag-btn ag-btn-ghost ag-btn-icon">
                <ArrowLeft size={16} />
              </button>
            </Link>
            <h1 className="ag-heading ag-heading-xl">Add Employee</h1>
          </div>
        </div>

        <form onSubmit={handleSubmit((d) => createMutation.mutate(d))}>

          {/* Section tabs */}
          <div className="ag-tabs mb-6">
            {(["personal", "job", "access"] as const).map((section) => (
              <button
                key={section}
                type="button"
                className={cn("ag-tab flex items-center gap-1.5", activeSection === section && "active")}
                onClick={() => setActiveSection(section)}
              >
                {sectionIcons[section]}
                {section.charAt(0).toUpperCase() + section.slice(1)}
              </button>
            ))}
          </div>

          {/* ═══ PERSONAL SECTION ═════════════════════════════════════════ */}
          {activeSection === "personal" && (
            <div className="ag-form-section ag-fadeUp">
              <div className="ag-form-section-title">Personal Information</div>

              {/* Avatar Upload */}
              <div className="flex items-center gap-4 mb-6">
                <div
                  className="ag-avatar-upload"
                  onClick={() => fileInputRef.current?.click()}
                >
                  {avatarPreview ? (
                    <img src={avatarPreview} alt="Preview" />
                  ) : (
                    <Upload size={20} style={{ color: "var(--ag-muted)" }} />
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarChange}
                    className="hidden"
                  />
                </div>
                <div>
                  <p style={{ fontSize: "var(--ag-fs-12)", color: "var(--ag-text)", fontWeight: 600 }}>Profile Photo</p>
                  <p style={{ fontSize: "var(--ag-fs-10)", color: "var(--ag-muted)" }}>Click to upload (optional)</p>
                </div>
                {avatarPreview && (
                  <button
                    type="button"
                    className="ag-btn ag-btn-ghost ag-btn-icon"
                    onClick={() => setAvatarPreview(null)}
                  >
                    <X size={12} />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="First Name" required error={errors.firstName?.message}>
                  <input className={cn("ag-input", errors.firstName && "ag-input-error")} {...register("firstName")} data-testid="input-first-name" />
                </Field>
                <Field label="Last Name" required error={errors.lastName?.message}>
                  <input className={cn("ag-input", errors.lastName && "ag-input-error")} {...register("lastName")} data-testid="input-last-name" />
                </Field>
                <Field label="Work Email" required error={errors.workEmail?.message}>
                  <input className={cn("ag-input", errors.workEmail && "ag-input-error")} type="email" {...register("workEmail")} data-testid="input-email" />
                </Field>
                <Field label="Personal Email" error={errors.personalEmail?.message}>
                  <input className="ag-input" type="email" {...register("personalEmail")} />
                </Field>
                <Field label="Phone">
                  <input className="ag-input" {...register("phone")} data-testid="input-phone" />
                </Field>
                <Field label="Date of Birth">
                  <input className="ag-input" type="date" {...register("dob")} data-testid="input-dob" />
                </Field>
                <Field label="Gender">
                  <select className="ag-select w-full" {...register("gender")}>
                    <option value="">Select</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </Field>
                <Field label="Blood Group">
                  <select className="ag-select w-full" {...register("bloodGroup")}>
                    <option value="">Select</option>
                    {["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"].map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Marital Status">
                  <select className="ag-select w-full" {...register("maritalStatus")}>
                    <option value="">Select</option>
                    <option value="single">Single</option>
                    <option value="married">Married</option>
                    <option value="divorced">Divorced</option>
                    <option value="widowed">Widowed</option>
                  </select>
                </Field>
                <Field label="Nationality">
                  <input className="ag-input" {...register("nationality")} />
                </Field>
              </div>

              {/* Address */}
              <div className="mt-6">
                <div className="ag-form-section-title" style={{ fontSize: "var(--ag-fs-13)" }}>Current Address</div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <Field label="Street">
                      <input className="ag-input" {...register("currentStreet")} />
                    </Field>
                  </div>
                  <Field label="City">
                    <input className="ag-input" {...register("currentCity")} />
                  </Field>
                  <Field label="State">
                    <input className="ag-input" {...register("currentState")} />
                  </Field>
                  <Field label="PIN Code">
                    <input className="ag-input" {...register("currentPin")} />
                  </Field>
                  <Field label="Country">
                    <input className="ag-input" {...register("currentCountry")} />
                  </Field>
                </div>
              </div>

              {/* Permanent same as current */}
              <div className="mt-4">
                <label className="flex items-center gap-2 cursor-pointer" style={{ fontSize: "var(--ag-fs-12)" }}>
                  <input
                    type="checkbox"
                    checked={permanentSameAsCurrent}
                    onChange={(e) => setValue("permanentSameAsCurrent", e.target.checked)}
                    style={{ accentColor: "var(--ag-accent)" }}
                  />
                  <span style={{ color: "var(--ag-muted)" }}>Permanent address same as current</span>
                </label>
              </div>

              {!permanentSameAsCurrent && (
                <div className="mt-4">
                  <div className="ag-form-section-title" style={{ fontSize: "var(--ag-fs-13)" }}>Permanent Address</div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="md:col-span-2">
                      <Field label="Street"><input className="ag-input" {...register("permStreet")} /></Field>
                    </div>
                    <Field label="City"><input className="ag-input" {...register("permCity")} /></Field>
                    <Field label="State"><input className="ag-input" {...register("permState")} /></Field>
                    <Field label="PIN Code"><input className="ag-input" {...register("permPin")} /></Field>
                    <Field label="Country"><input className="ag-input" {...register("permCountry")} /></Field>
                  </div>
                </div>
              )}

              {/* Emergency Contact */}
              <div className="mt-6">
                <div className="ag-form-section-title" style={{ fontSize: "var(--ag-fs-13)" }}>Emergency Contact</div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Field label="Name"><input className="ag-input" {...register("emergencyContactName")} /></Field>
                  <Field label="Relation">
                    <select className="ag-select w-full" {...register("emergencyContactRelation")}>
                      <option value="">Select</option>
                      <option value="spouse">Spouse</option>
                      <option value="parent">Parent</option>
                      <option value="sibling">Sibling</option>
                      <option value="friend">Friend</option>
                      <option value="other">Other</option>
                    </select>
                  </Field>
                  <Field label="Phone"><input className="ag-input" {...register("emergencyContactPhone")} /></Field>
                </div>
              </div>

              <div className="flex justify-end mt-6">
                <button type="button" className="ag-btn ag-btn-primary" onClick={() => setActiveSection("job")}>
                  Next: Job Details
                </button>
              </div>
            </div>
          )}

          {/* ═══ JOB SECTION ══════════════════════════════════════════════ */}
          {activeSection === "job" && (
            <div className="ag-form-section ag-fadeUp">
              <div className="ag-form-section-title">Job Information</div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Department">
                  <select className="ag-select w-full" {...register("departmentId")}>
                    <option value="">Select Department</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id.toString()}>{d.name}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Designation">
                  <select className="ag-select w-full" {...register("designationId")}>
                    <option value="">Select Designation</option>
                    {filteredDesignations.map((d) => (
                      <option key={d.id} value={d.id.toString()}>{d.title}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Manager">
                  <select className="ag-select w-full" {...register("managerId")}>
                    <option value="">Select Manager</option>
                    {employees.map((e) => (
                      <option key={e.id} value={e.id.toString()}>{e.firstName} {e.lastName}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Employment Type">
                  <select className="ag-select w-full" {...register("employmentType")}>
                    <option value="full_time">Full Time</option>
                    <option value="part_time">Part Time</option>
                    <option value="contract">Contract</option>
                    <option value="intern">Intern</option>
                  </select>
                </Field>
                <Field label="Work Location">
                  <select className="ag-select w-full" {...register("workLocation")}>
                    <option value="office">Office</option>
                    <option value="remote">Remote</option>
                    <option value="hybrid">Hybrid</option>
                  </select>
                </Field>
                <Field label="Status">
                  <select className="ag-select w-full" {...register("status")}>
                    <option value="active">Active</option>
                    <option value="probation">Probation</option>
                    <option value="notice_period">Notice Period</option>
                  </select>
                </Field>
                <Field label="Joining Date">
                  <input className="ag-input" type="date" {...register("joiningDate")} />
                </Field>
                <Field label="Probation Period (Days)">
                  <input className="ag-input" type="number" {...register("probationDays")} />
                </Field>
                <Field label="Confirmation Date">
                  <input className="ag-input" type="date" {...register("confirmationDate")} readOnly style={{ opacity: 0.5 }} />
                </Field>
                <Field label="Notice Period (Days)">
                  <input className="ag-input" type="number" {...register("noticePeriodDays")} />
                </Field>
              </div>

              {/* Salary */}
              <div className="mt-6">
                <div className="ag-form-section-title" style={{ fontSize: "var(--ag-fs-13)" }}>Salary & Compliance</div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Field label="CTC Annual">
                    <input className="ag-input" type="number" placeholder="e.g. 800000" {...register("ctc")} />
                  </Field>
                  <Field label="PAN Number">
                    <input className="ag-input" placeholder="ABCDE1234F" {...register("panNumber")} />
                  </Field>
                  <Field label="Aadhaar Number">
                    <input className="ag-input" {...register("aadhaarNumber")} />
                  </Field>
                  <Field label="UAN Number">
                    <input className="ag-input" {...register("uanNumber")} />
                  </Field>
                  <Field label="ESIC Number">
                    <input className="ag-input" {...register("esicNumber")} />
                  </Field>
                </div>
              </div>

              <div className="flex justify-between mt-6">
                <button type="button" className="ag-btn" onClick={() => setActiveSection("personal")}>
                  Back
                </button>
                <button type="button" className="ag-btn ag-btn-primary" onClick={() => setActiveSection("access")}>
                  Next: Bank & Access
                </button>
              </div>
            </div>
          )}

          {/* ═══ ACCESS / BANK SECTION ════════════════════════════════════ */}
          {activeSection === "access" && (
            <div className="ag-form-section ag-fadeUp">
              <div className="ag-form-section-title">Bank & Access Details</div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Bank Name">
                  <input className="ag-input" {...register("bankName")} />
                </Field>
                <Field label="Account Number">
                  <input className="ag-input" {...register("accountNumber")} />
                </Field>
                <Field label="Account Type">
                  <select className="ag-select w-full" {...register("accountType")}>
                    <option value="">Select</option>
                    <option value="savings">Savings</option>
                    <option value="current">Current</option>
                  </select>
                </Field>
                <Field label="IFSC Code">
                  <input className="ag-input" {...register("ifscCode")} />
                </Field>
                <Field label="Branch Name">
                  <input className="ag-input" {...register("branchName")} />
                </Field>
                <Field label="Account Holder Name">
                  <input className="ag-input" {...register("accountHolderName")} />
                </Field>
              </div>

              <div className="flex items-center justify-between mt-8 pt-6" style={{ borderTop: "1px solid var(--ag-border)" }}>
                <button type="button" className="ag-btn" onClick={() => setActiveSection("job")}>
                  Back
                </button>
                <div className="flex items-center gap-3">
                  <Link href="/employees">
                    <button type="button" className="ag-btn">Cancel</button>
                  </Link>
                  <button
                    type="submit"
                    className="ag-btn ag-btn-primary"
                    disabled={createMutation.isPending}
                  >
                    {createMutation.isPending ? (
                      <>
                        <Loader2 size={12} className="animate-spin" />
                        Saving...
                      </>
                    ) : (
                      "Save Employee"
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
