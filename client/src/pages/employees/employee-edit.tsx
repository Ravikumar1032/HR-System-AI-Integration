import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useLocation, useParams, Link } from "wouter";
import { useEffect, useState, useRef } from "react";
import { apiRequest, authFetch, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Loader2, ArrowLeft, Upload, X, User, Briefcase, Shield } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Department, Designation, Employee } from "@shared/schema";
import "@/styles/premium-theme.css";

/* ── Form Schema ────────────────────────────────────────────────────────── */
const formSchema = z.object({
  firstName: z.string().min(1, "Required"),
  lastName: z.string().min(1, "Required"),
  email: z.string().email("Valid email required"),
  phone: z.string().optional(),
  gender: z.string().optional(),
  dateOfBirth: z.string().optional(),
  departmentId: z.string().optional(),
  designationId: z.string().optional(),
  joiningDate: z.string().optional(),
  ctc: z.string().optional(),
  status: z.string().default("active"),
  city: z.string().optional(),
  state: z.string().optional(),
  bloodGroup: z.string().optional(),
  panNumber: z.string().optional(),
  emergencyContact: z.string().optional(),
  emergencyPhone: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

/* ── Field ──────────────────────────────────────────────────────────────── */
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
export default function EmployeeEdit() {
  const params = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [activeSection, setActiveSection] = useState<"personal" | "job" | "access">("personal");

  const { data: emp, isLoading: empLoading } = useQuery<Employee>({
    queryKey: ["/api/employees", parseInt(params.id)],
    queryFn: () => authFetch(`/api/employees/${params.id}`),
  });

  const { data: departments = [] } = useQuery<Department[]>({ queryKey: ["/api/departments"] });
  const { data: designations = [] } = useQuery<Designation[]>({ queryKey: ["/api/designations"] });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { status: "active" },
  });

  useEffect(() => {
    if (emp) {
      const ec = emp.emergencyContact as any;
      reset({
        firstName: emp.firstName,
        lastName: emp.lastName,
        email: emp.email,
        phone: emp.phone ?? "",
        gender: emp.gender ?? "",
        dateOfBirth: emp.dob ?? "",
        departmentId: emp.departmentId?.toString() ?? "",
        designationId: emp.designationId?.toString() ?? "",
        joiningDate: emp.joiningDate ?? "",
        ctc: emp.ctc?.toString() ?? "",
        status: emp.status,
        city: emp.city ?? "",
        state: emp.state ?? "",
        emergencyContact: ec?.name ?? "",
        emergencyPhone: ec?.phone ?? "",
        bloodGroup: emp.bloodGroup ?? "",
        panNumber: emp.panNumber ?? "",
      });
    }
  }, [emp, reset]);

  const updateMutation = useMutation({
    mutationFn: async (data: FormValues) => {
      const { dateOfBirth, emergencyContact, emergencyPhone, ...rest } = data;
      const payload = {
        ...rest,
        dob: dateOfBirth || null,
        departmentId: data.departmentId ? parseInt(data.departmentId) : null,
        designationId: data.designationId ? parseInt(data.designationId) : null,
        emergencyContact: { name: emergencyContact, phone: emergencyPhone },
      };
      const res = await apiRequest("PUT", `/api/employees/${params.id}`, payload);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/employees"] });
      queryClient.invalidateQueries({ queryKey: ["/api/employees", parseInt(params.id)] });
      toast({ title: "Employee updated successfully" });
      navigate(`/employees/${params.id}`);
    },
    onError: () => {
      toast({ title: "Failed to update", variant: "destructive" });
    },
  });

  if (empLoading) {
    return (
      <div className="ag-module" style={{ position: "relative", zIndex: 1 }}>
        <div className="p-6 md:p-8">
          <div className="ag-skeleton" style={{ height: 300, width: "100%" }} />
        </div>
      </div>
    );
  }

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
            <Link href={`/employees/${params.id}`}>
              <button className="ag-btn ag-btn-ghost ag-btn-icon">
                <ArrowLeft size={16} />
              </button>
            </Link>
            <h1 className="ag-heading ag-heading-xl">Edit Employee</h1>
            {emp && <span className="ag-code">{emp.empId}</span>}
          </div>
        </div>

        <form onSubmit={handleSubmit((d) => updateMutation.mutate(d))}>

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

          {/* ═══ PERSONAL ════════════════════════════════════════════════ */}
          {activeSection === "personal" && (
            <div className="ag-form-section ag-fadeUp">
              <div className="ag-form-section-title">Personal Information</div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="First Name" required error={errors.firstName?.message}>
                  <input className={cn("ag-input", errors.firstName && "ag-input-error")} {...register("firstName")} />
                </Field>
                <Field label="Last Name" required error={errors.lastName?.message}>
                  <input className={cn("ag-input", errors.lastName && "ag-input-error")} {...register("lastName")} />
                </Field>
                <Field label="Email" required error={errors.email?.message}>
                  <input className={cn("ag-input", errors.email && "ag-input-error")} type="email" {...register("email")} />
                </Field>
                <Field label="Phone">
                  <input className="ag-input" {...register("phone")} />
                </Field>
                <Field label="Gender">
                  <select className="ag-select w-full" {...register("gender")}>
                    <option value="">Select</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </Field>
                <Field label="Date of Birth">
                  <input className="ag-input" type="date" {...register("dateOfBirth")} />
                </Field>
                <Field label="Blood Group">
                  <select className="ag-select w-full" {...register("bloodGroup")}>
                    <option value="">Select</option>
                    {["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"].map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </Field>
                <Field label="PAN Number">
                  <input className="ag-input" {...register("panNumber")} />
                </Field>
                <Field label="City">
                  <input className="ag-input" {...register("city")} />
                </Field>
                <Field label="State">
                  <input className="ag-input" {...register("state")} />
                </Field>
              </div>

              {/* Emergency */}
              <div className="mt-6">
                <div className="ag-form-section-title" style={{ fontSize: "var(--ag-fs-13)" }}>Emergency Contact</div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Field label="Contact Name">
                    <input className="ag-input" {...register("emergencyContact")} />
                  </Field>
                  <Field label="Contact Phone">
                    <input className="ag-input" {...register("emergencyPhone")} />
                  </Field>
                </div>
              </div>

              <div className="flex justify-end mt-6">
                <button type="button" className="ag-btn ag-btn-primary" onClick={() => setActiveSection("job")}>
                  Next: Job Details
                </button>
              </div>
            </div>
          )}

          {/* ═══ JOB ═════════════════════════════════════════════════════ */}
          {activeSection === "job" && (
            <div className="ag-form-section ag-fadeUp">
              <div className="ag-form-section-title">Professional Information</div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Department">
                  <select className="ag-select w-full" {...register("departmentId")}>
                    <option value="">Select</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id.toString()}>{d.name}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Designation">
                  <select className="ag-select w-full" {...register("designationId")}>
                    <option value="">Select</option>
                    {designations.map((d) => (
                      <option key={d.id} value={d.id.toString()}>{d.title}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Joining Date">
                  <input className="ag-input" type="date" {...register("joiningDate")} />
                </Field>
                <Field label="CTC (Annual)">
                  <input className="ag-input" type="number" {...register("ctc")} />
                </Field>
                <Field label="Status">
                  <select className="ag-select w-full" {...register("status")}>
                    <option value="active">Active</option>
                    <option value="probation">Probation</option>
                    <option value="notice_period">Notice Period</option>
                    <option value="exited">Exited</option>
                  </select>
                </Field>
              </div>

              <div className="flex justify-between mt-6">
                <button type="button" className="ag-btn" onClick={() => setActiveSection("personal")}>Back</button>
                <button type="button" className="ag-btn ag-btn-primary" onClick={() => setActiveSection("access")}>Next</button>
              </div>
            </div>
          )}

          {/* ═══ ACCESS (Save) ════════════════════════════════════════════ */}
          {activeSection === "access" && (
            <div className="ag-form-section ag-fadeUp">
              <div className="ag-form-section-title">Review & Save</div>
              <p style={{ fontSize: "var(--ag-fs-12)", color: "var(--ag-muted)", marginBottom: 24 }}>
                Review all the information above, then save changes.
              </p>

              <div className="flex items-center justify-between pt-6" style={{ borderTop: "1px solid var(--ag-border)" }}>
                <button type="button" className="ag-btn" onClick={() => setActiveSection("job")}>Back</button>
                <div className="flex items-center gap-3">
                  <Link href={`/employees/${params.id}`}>
                    <button type="button" className="ag-btn">Cancel</button>
                  </Link>
                  <button
                    type="submit"
                    className="ag-btn ag-btn-primary"
                    disabled={updateMutation.isPending}
                  >
                    {updateMutation.isPending ? (
                      <>
                        <Loader2 size={12} className="animate-spin" />
                        Saving...
                      </>
                    ) : (
                      "Save Changes"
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
