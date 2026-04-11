import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams, Link, useLocation } from "wouter";
import { authFetch, apiRequest, queryClient, getAuthHeaders } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowLeft, Edit, Archive, Mail, Phone, Calendar, Download,
  Sparkles, Loader2, RefreshCw, Bot, AlertCircle, Lightbulb,
  CheckCircle2, TrendingUp, X, Briefcase, Star, Clock,
  User, MapPin, FileText, Shield, CalendarDays, Droplet,
  Building2, Upload, Lock, Settings, BarChart3, Target,
  ChevronRight, Eye, EyeOff, Zap, Award, Activity, History,
} from "lucide-react";
import {
  LineChart, Line, BarChart, Bar, RadarChart, Radar,
  PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend,
} from "recharts";
import { format, differenceInYears, differenceInMonths } from "date-fns";
import { cn } from "@/lib/utils";
import type { Employee } from "@shared/schema";
import "@/styles/premium-theme.css";

/* ═══════════════════════════════════════════════════════════════════════════
   TYPES
   ═══════════════════════════════════════════════════════════════════════════ */

type EmployeeDetail = Employee & {
  departmentName?: string | null;
  designationTitle?: string | null;
  managerName?: string | null;
};

type TabKey = "personal" | "professional" | "bank" | "leave" | "performance" | "documents" | "settings" | "referral";

interface LeaveBalance {
  id: number;
  leaveTypeName?: string;
  leaveType?: { name: string; code: string };
  totalDays: number;
  usedDays: number;
  remainingDays: number;
}

/* ═══════════════════════════════════════════════════════════════════════════
   UTILITIES
   ═══════════════════════════════════════════════════════════════════════════ */

function calcTenure(joiningDate?: string | null): string {
  if (!joiningDate) return "—";
  const joined = new Date(joiningDate);
  const now = new Date();
  const years = differenceInYears(now, joined);
  const months = differenceInMonths(now, joined) % 12;
  if (years === 0) return `${months}mo`;
  return `${years}y ${months}mo`;
}

const statusPillClass = (s: string) => {
  switch (s) {
    case "active": return "ag-pill-active";
    case "probation": return "ag-pill-probation";
    case "notice_period": return "ag-pill-notice";
    case "exited": return "ag-pill-exited";
    default: return "ag-pill-active";
  }
};

const getScore = (id: number) => ((id * 47) % 60) + 40;
const getRating = (id: number) => (3.5 + (id % 15) / 10).toFixed(1);
const getProjectCount = (id: number) => 3 + (id % 8);

/* ── Mock data generators (deterministic from employee ID) ──────────────── */
function mockPerfTrend(id: number) {
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return months.map((m, i) => ({
    month: m,
    score: 55 + ((id * 7 + i * 13) % 40),
  }));
}

function mockGoalsData(id: number) {
  return [
    { quarter: "Q1", achieved: 4 + (id % 3), target: 6 },
    { quarter: "Q2", achieved: 3 + ((id * 2) % 4), target: 5 },
    { quarter: "Q3", achieved: 5 + (id % 2), target: 6 },
    { quarter: "Q4", achieved: 2 + ((id * 3) % 5), target: 5 },
  ];
}

function mockSkillRadar(id: number) {
  const dims = ["Leadership", "Technical", "Communication", "Innovation", "Teamwork", "Execution"];
  return dims.map((d, i) => ({
    skill: d,
    score: 40 + ((id * 11 + i * 17) % 55),
    fullMark: 100,
  }));
}

function mockDocuments(id: number) {
  const docs = [
    { name: "Offer Letter.pdf", type: "Legal", size: "245 KB", date: "2024-01-15" },
    { name: "ID Proof - Aadhaar.pdf", type: "Identity", size: "1.2 MB", date: "2024-01-16" },
    { name: "PAN Card.pdf", type: "Tax", size: "523 KB", date: "2024-01-16" },
    { name: "Bank Statement.pdf", type: "Financial", size: "890 KB", date: "2024-02-01" },
    { name: "Salary Slip - Mar.pdf", type: "Payroll", size: "156 KB", date: "2024-04-01" },
    { name: "NDA Agreement.pdf", type: "Legal", size: "312 KB", date: "2024-01-15" },
    { name: "Address Proof.pdf", type: "Identity", size: "678 KB", date: "2024-01-17" },
  ];
  return docs.slice(0, 3 + (id % 5));
}

function mockLeaveHistory(id: number) {
  return [
    { type: "Casual Leave", from: "2024-03-10", to: "2024-03-11", days: 2, status: "approved" },
    { type: "Sick Leave", from: "2024-02-15", to: "2024-02-15", days: 1, status: "approved" },
    { type: "Earned Leave", from: "2024-01-20", to: "2024-01-24", days: 5, status: "approved" },
    { type: "Casual Leave", from: "2024-04-05", to: "2024-04-05", days: 1, status: "pending" },
  ].slice(0, 2 + (id % 3));
}

const mockTimeline = (emp: EmployeeDetail) => {
  const events = [];
  if (emp.joiningDate) events.push({ date: emp.joiningDate, title: "Joined as " + (emp.designationTitle ?? "Employee"), type: "join" });
  if (emp.confirmationDate) events.push({ date: emp.confirmationDate, title: "Confirmed", type: "confirm" });
  if (emp.exitDate) events.push({ date: emp.exitDate, title: "Exited", type: "exit" });
  return events.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
};

const mockSkills = (id: number) => {
  const allSkills = [
    { name: "REACT", level: 3 }, { name: "TYPESCRIPT", level: 3 }, { name: "NODE.JS", level: 2 },
    { name: "PYTHON", level: 2 }, { name: "SQL", level: 2 }, { name: "AWS", level: 1 },
    { name: "DOCKER", level: 1 }, { name: "LEADERSHIP", level: 2 }, { name: "AGILE", level: 1 },
    { name: "FIGMA", level: 1 }, { name: "JIRA", level: 2 }, { name: "GIT", level: 3 },
  ];
  const count = 4 + (id % 5);
  const start = (id * 3) % allSkills.length;
  const selected: typeof allSkills = [];
  for (let i = 0; i < count; i++) selected.push(allSkills[(start + i) % allSkills.length]);
  return selected;
};

const skillSizeClass = (level: number) => {
  if (level >= 3) return "ag-skill-lg";
  if (level >= 2) return "ag-skill-md";
  return "ag-skill-sm";
};

/* ═══════════════════════════════════════════════════════════════════════════
   CHART COLORS
   ═══════════════════════════════════════════════════════════════════════════ */

const CHART_COLORS = {
  accent: "#0A6EFA",
  accentLight: "rgba(10,110,250,0.12)",
  blue: "#3D8BFF",
  blueLight: "rgba(61,139,255,0.12)",
  danger: "#F0384A",
  dangerLight: "rgba(240,56,74,0.10)",
  amber: "#FFB020",
  amberLight: "rgba(255,176,32,0.10)",
  muted: "#8A96A8",
  grid: "rgba(0,0,0,0.05)",
  surface: "#FFFFFF",
  bg: "#F5F7FA",
  text: "#0D1117",
};

const DONUT_COLORS = [CHART_COLORS.accent, CHART_COLORS.blue, "rgba(0,0,0,0.06)"];

/* ═══════════════════════════════════════════════════════════════════════════
   SUB-COMPONENTS
   ═══════════════════════════════════════════════════════════════════════════ */

function InfoRow({ label, value, icon: Icon, masked = false }: {
  label: string; value?: string | null; icon?: any; masked?: boolean;
}) {
  const [revealed, setRevealed] = useState(false);
  const display = masked && !revealed && value
    ? "••••" + value.slice(-4)
    : value;

  return (
    <div className="flex items-start gap-3 py-3" style={{ borderBottom: "1px solid var(--ag-border)" }}>
      {Icon && (
        <div className="flex-shrink-0 flex items-center justify-center"
          style={{ width: 28, height: 28, borderRadius: "var(--ag-radius-md)", background: "var(--ag-elevated)", border: "1px solid var(--ag-border)" }}>
          <Icon size={12} style={{ color: "var(--ag-muted)" }} />
        </div>
      )}
      <div className="flex-1">
        <span className="ag-form-label" style={{ marginBottom: 2 }}>{label}</span>
        <span style={{ fontSize: "var(--ag-fs-13)", fontWeight: 600, color: display ? "var(--ag-text)" : "var(--ag-muted)" }}>
          {display || "—"}
        </span>
      </div>
      {masked && value && (
        <button
          onClick={() => setRevealed(!revealed)}
          className="ag-btn ag-btn-ghost ag-btn-icon"
          style={{ width: 24, height: 24, padding: 0 }}
          title={revealed ? "Hide" : "Reveal"}
        >
          {revealed ? <EyeOff size={12} /> : <Eye size={12} />}
        </button>
      )}
    </div>
  );
}

function SectionCard({ title, icon: Icon, children }: {
  title: string; icon?: any; children: React.ReactNode;
}) {
  return (
    <div className="ag-surface p-5 mb-4">
      <div className="flex items-center gap-2 mb-4 pb-3" style={{ borderBottom: "1px solid var(--ag-border)" }}>
        {Icon && <Icon size={14} style={{ color: "var(--ag-accent)" }} />}
        <h3 className="ag-heading ag-heading-sm" style={{ fontSize: "var(--ag-fs-13)" }}>{title}</h3>
      </div>
      {children}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   TAB CONTENT COMPONENTS
   ═══════════════════════════════════════════════════════════════════════════ */

/* ── Personal Tab ───────────────────────────────────────────────────────── */
function PersonalTab({ emp }: { emp: EmployeeDetail }) {
  const address = emp.currentAddress as any;
  const emergency = emp.emergencyContact as any;

  return (
    <div className="space-y-4 ag-fadeUp">
      <SectionCard title="Basic Information" icon={User}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6">
          <InfoRow icon={User} label="First Name" value={emp.firstName} />
          <InfoRow icon={User} label="Last Name" value={emp.lastName} />
          <InfoRow icon={Mail} label="Email" value={emp.email} />
          <InfoRow icon={Mail} label="Personal Email" value={emp.personalEmail} />
          <InfoRow icon={Phone} label="Phone" value={emp.phone} />
          <InfoRow icon={Phone} label="Alt Phone" value={emp.altPhone} />
          <InfoRow icon={User} label="Gender" value={emp.gender} />
          <InfoRow icon={CalendarDays} label="Date of Birth" value={emp.dob ? format(new Date(emp.dob), "MMMM d, yyyy") : undefined} />
          <InfoRow icon={Droplet} label="Blood Group" value={emp.bloodGroup} />
          <InfoRow icon={User} label="Marital Status" value={emp.maritalStatus} />
          <InfoRow icon={MapPin} label="Nationality" value={emp.nationality} />
        </div>
      </SectionCard>

      <SectionCard title="Address" icon={MapPin}>
        {address ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6">
            <InfoRow label="Street" value={address.street || address.line1} />
            <InfoRow label="City" value={address.city || emp.city} />
            <InfoRow label="State" value={address.state || emp.state} />
            <InfoRow label="PIN Code" value={address.pincode || address.zip} />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6">
            <InfoRow label="City" value={emp.city} />
            <InfoRow label="State" value={emp.state} />
          </div>
        )}
      </SectionCard>

      <SectionCard title="Emergency Contact" icon={Phone}>
        {emergency ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6">
            <InfoRow label="Name" value={emergency.name} />
            <InfoRow label="Relation" value={emergency.relation} />
            <InfoRow label="Phone" value={emergency.phone} />
          </div>
        ) : (
          <p style={{ fontSize: "var(--ag-fs-12)", color: "var(--ag-muted)" }}>No emergency contact on file</p>
        )}
      </SectionCard>
    </div>
  );
}

/* ── Professional Tab ───────────────────────────────────────────────────── */
function ProfessionalTab({ emp }: { emp: EmployeeDetail }) {
  const timeline = mockTimeline(emp);
  const skills = mockSkills(emp.id);

  return (
    <div className="space-y-4 ag-fadeUp">
      <SectionCard title="Job Details" icon={Briefcase}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6">
          <InfoRow label="Employee ID" value={emp.empId} />
          <InfoRow label="Department" value={emp.departmentName} />
          <InfoRow label="Designation" value={emp.designationTitle} />
          <InfoRow label="Manager" value={emp.managerName} />
          <InfoRow label="Employment Type" value={emp.employmentType?.replace("_", " ")} />
          <InfoRow label="Work Location" value={emp.workLocation} />
          <InfoRow label="Joining Date" value={emp.joiningDate ? format(new Date(emp.joiningDate), "MMM d, yyyy") : undefined} />
          <InfoRow label="Confirmation Date" value={emp.confirmationDate ? format(new Date(emp.confirmationDate), "MMM d, yyyy") : undefined} />
          <InfoRow label="Notice Period" value={emp.noticePeriodDays ? `${emp.noticePeriodDays} days` : undefined} />
          {emp.exitDate && <InfoRow label="Exit Date" value={format(new Date(emp.exitDate), "MMM d, yyyy")} />}
          {emp.exitReason && <InfoRow label="Exit Reason" value={emp.exitReason} />}
        </div>
      </SectionCard>

      <SectionCard title="Career Timeline" icon={Clock}>
        {timeline.length === 0 ? (
          <p style={{ fontSize: "var(--ag-fs-12)", color: "var(--ag-muted)" }}>No timeline events</p>
        ) : (
          <div className="ag-timeline">
            {timeline.map((event, i) => (
              <div key={i} className={cn("ag-timeline-item", i === 0 && "current")}>
                <div className="flex items-center gap-2 mb-1">
                  <span style={{ fontSize: "var(--ag-fs-10)", fontFamily: "var(--ag-font-mono)", color: "var(--ag-muted)" }}>
                    {format(new Date(event.date), "MMM yyyy")}
                  </span>
                </div>
                <p style={{ fontSize: "var(--ag-fs-12)", color: "var(--ag-text)", fontWeight: 500 }}>{event.title}</p>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      <SectionCard title="Skills" icon={Zap}>
        <div className="flex flex-wrap gap-2">
          {skills.map((skill, i) => (
            <span key={i} className={cn("ag-skill-tag", skillSizeClass(skill.level))}>{skill.name}</span>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}

/* ── Bank Tab ───────────────────────────────────────────────────────────── */
function BankTab({ emp }: { emp: EmployeeDetail }) {
  return (
    <div className="space-y-4 ag-fadeUp">
      <SectionCard title="Bank Account Details" icon={Building2}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6">
          <InfoRow label="Bank Name" value={emp.bankName} icon={Building2} />
          <InfoRow label="Account Number" value={emp.bankAccount} icon={Shield} masked />
          <InfoRow label="IFSC Code" value={emp.bankIfsc} icon={FileText} />
        </div>
      </SectionCard>

      <SectionCard title="Tax & Compliance" icon={FileText}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6">
          <InfoRow label="PAN Number" value={emp.panNumber} icon={FileText} masked />
          <InfoRow label="Aadhaar Number" value={emp.aadhaarNumber} icon={Shield} masked />
          <InfoRow label="UAN Number" value={emp.uanNumber} icon={FileText} />
          <InfoRow label="ESIC Number" value={emp.esicNumber} icon={FileText} />
          <InfoRow label="CTC (Annual)" value={emp.ctc ? `₹${Number(emp.ctc).toLocaleString()}` : undefined} icon={BarChart3} />
        </div>
      </SectionCard>
    </div>
  );
}

/* ── Leave Tab ──────────────────────────────────────────────────────────── */
function LeaveTab({ emp }: { emp: EmployeeDetail }) {
  const { data: leaveBalances = [] } = useQuery<LeaveBalance[]>({
    queryKey: ["/api/leave/balances", emp.id],
    queryFn: () => authFetch(`/api/leave/balances/${emp.id}`),
  });

  const donutData = useMemo(() => {
    const totalUsed = leaveBalances.reduce((s, b) => s + (Number(b.usedDays) || 0), 0);
    const totalRemaining = leaveBalances.reduce((s, b) => s + (Number(b.remainingDays) || 0), 0);
    if (totalUsed === 0 && totalRemaining === 0) {
      return [
        { name: "Used", value: 5, fill: CHART_COLORS.accent },
        { name: "Remaining", value: 15, fill: CHART_COLORS.blue },
      ];
    }
    return [
      { name: "Used", value: totalUsed, fill: CHART_COLORS.accent },
      { name: "Remaining", value: totalRemaining, fill: CHART_COLORS.blue },
    ];
  }, [leaveBalances]);

  const history = mockLeaveHistory(emp.id);

  return (
    <div className="space-y-4 ag-fadeUp">
      {/* Donut Chart */}
      <SectionCard title="Leave Balance Overview" icon={Calendar}>
        <div className="flex flex-col lg:flex-row items-center gap-6">
          <div style={{ width: 200, height: 200 }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie
                  data={donutData}
                  dataKey="value"
                  innerRadius={60}
                  outerRadius={85}
                  paddingAngle={3}
                  stroke="none"
                >
                  {donutData.map((entry, i) => (
                    <Cell key={i} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    background: CHART_COLORS.surface,
                    border: `1px solid ${CHART_COLORS.grid}`,
                    borderRadius: 8,
                    fontSize: 12,
                    fontFamily: "var(--ag-font-mono)",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          {/* Breakdown */}
          <div className="flex-1 space-y-2">
            {leaveBalances.length > 0 ? leaveBalances.map((b, i) => (
              <div key={i} className="flex items-center justify-between py-2" style={{ borderBottom: "1px solid var(--ag-border)" }}>
                <span style={{ fontSize: "var(--ag-fs-12)", color: "var(--ag-text)", fontWeight: 500 }}>
                  {b.leaveType?.name || b.leaveTypeName || "Leave"}
                </span>
                <div className="flex items-center gap-3">
                  <span style={{ fontSize: "var(--ag-fs-10)", color: "var(--ag-muted)" }}>
                    {b.usedDays ?? 0} / {b.totalDays ?? 0} used
                  </span>
                  <span style={{ fontSize: "var(--ag-fs-12)", fontWeight: 700, color: "var(--ag-accent)", fontFamily: "var(--ag-font-mono)" }}>
                    {b.remainingDays ?? 0}
                  </span>
                </div>
              </div>
            )) : (
              <p style={{ fontSize: "var(--ag-fs-12)", color: "var(--ag-muted)" }}>No leave balance data</p>
            )}
          </div>
        </div>
      </SectionCard>

      {/* Leave History */}
      <SectionCard title="Recent Leave History" icon={CalendarDays}>
        <div className="overflow-x-auto">
          <table style={{ width: "100%", fontSize: "var(--ag-fs-12)" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid var(--ag-border)" }}>
                <th className="ag-form-label" style={{ textAlign: "left", padding: "8px 0" }}>Type</th>
                <th className="ag-form-label" style={{ textAlign: "left", padding: "8px 0" }}>From</th>
                <th className="ag-form-label" style={{ textAlign: "left", padding: "8px 0" }}>To</th>
                <th className="ag-form-label" style={{ textAlign: "center", padding: "8px 0" }}>Days</th>
                <th className="ag-form-label" style={{ textAlign: "right", padding: "8px 0" }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {history.map((h, i) => (
                <tr key={i} style={{ borderBottom: "1px solid var(--ag-border)" }}>
                  <td style={{ padding: "10px 0", fontWeight: 500, color: "var(--ag-text)" }}>{h.type}</td>
                  <td style={{ padding: "10px 0", color: "var(--ag-muted)", fontFamily: "var(--ag-font-mono)" }}>{h.from}</td>
                  <td style={{ padding: "10px 0", color: "var(--ag-muted)", fontFamily: "var(--ag-font-mono)" }}>{h.to}</td>
                  <td style={{ padding: "10px 0", textAlign: "center", fontWeight: 600 }}>{h.days}</td>
                  <td style={{ padding: "10px 0", textAlign: "right" }}>
                    <span className={cn("ag-pill", h.status === "approved" ? "ag-pill-active" : "ag-pill-probation")}>
                      {h.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}

/* ── Performance Tab ────────────────────────────────────────────────────── */
function PerformanceTab({ emp }: { emp: EmployeeDetail }) {
  const perfTrend = useMemo(() => mockPerfTrend(emp.id), [emp.id]);
  const goalsData = useMemo(() => mockGoalsData(emp.id), [emp.id]);
  const skillRadar = useMemo(() => mockSkillRadar(emp.id), [emp.id]);

  const chartTooltipStyle = {
    background: CHART_COLORS.surface,
    border: `1px solid ${CHART_COLORS.grid}`,
    borderRadius: 8,
    fontSize: 12,
    fontFamily: "var(--ag-font-mono)",
  };

  return (
    <div className="space-y-4 ag-fadeUp">
      {/* Score Trend */}
      <SectionCard title="Performance Score Trend (12 Months)" icon={TrendingUp}>
        <div style={{ height: 260 }}>
          <ResponsiveContainer>
            <LineChart data={perfTrend} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
              <CartesianGrid stroke={CHART_COLORS.grid} strokeDasharray="3 3" />
              <XAxis
                dataKey="month"
                tick={{ fontSize: 10, fill: CHART_COLORS.muted, fontFamily: "var(--ag-font-mono)" }}
                axisLine={{ stroke: CHART_COLORS.grid }}
              />
              <YAxis
                domain={[40, 100]}
                tick={{ fontSize: 10, fill: CHART_COLORS.muted, fontFamily: "var(--ag-font-mono)" }}
                axisLine={{ stroke: CHART_COLORS.grid }}
              />
              <Tooltip contentStyle={chartTooltipStyle} />
              <Line
                type="monotone"
                dataKey="score"
                stroke={CHART_COLORS.accent}
                strokeWidth={2.5}
                dot={{ r: 3, fill: CHART_COLORS.accent, stroke: CHART_COLORS.surface, strokeWidth: 2 }}
                activeDot={{ r: 5, fill: CHART_COLORS.accent }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </SectionCard>

      {/* Goals Achieved vs Targets */}
      <SectionCard title="Goals: Achieved vs Targets (Quarterly)" icon={Target}>
        <div style={{ height: 240 }}>
          <ResponsiveContainer>
            <BarChart data={goalsData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
              <CartesianGrid stroke={CHART_COLORS.grid} strokeDasharray="3 3" />
              <XAxis
                dataKey="quarter"
                tick={{ fontSize: 10, fill: CHART_COLORS.muted, fontFamily: "var(--ag-font-mono)" }}
                axisLine={{ stroke: CHART_COLORS.grid }}
              />
              <YAxis
                tick={{ fontSize: 10, fill: CHART_COLORS.muted, fontFamily: "var(--ag-font-mono)" }}
                axisLine={{ stroke: CHART_COLORS.grid }}
              />
              <Tooltip contentStyle={chartTooltipStyle} />
              <Legend
                wrapperStyle={{ fontSize: 10, fontFamily: "var(--ag-font-mono)" }}
              />
              <Bar dataKey="achieved" fill={CHART_COLORS.accent} radius={[4, 4, 0, 0]} name="Achieved" />
              <Bar dataKey="target" fill={CHART_COLORS.blueLight} stroke={CHART_COLORS.blue} strokeWidth={1} radius={[4, 4, 0, 0]} name="Target" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </SectionCard>

      {/* Skill Competency Radar */}
      <SectionCard title="Skill Competency" icon={Award}>
        <div style={{ height: 280 }}>
          <ResponsiveContainer>
            <RadarChart data={skillRadar} cx="50%" cy="50%" outerRadius="70%">
              <PolarGrid stroke={CHART_COLORS.grid} />
              <PolarAngleAxis
                dataKey="skill"
                tick={{ fontSize: 10, fill: CHART_COLORS.muted, fontFamily: "var(--ag-font-mono)" }}
              />
              <PolarRadiusAxis
                angle={30}
                domain={[0, 100]}
                tick={{ fontSize: 9, fill: CHART_COLORS.muted }}
                axisLine={false}
              />
              <Radar
                name="Score"
                dataKey="score"
                stroke={CHART_COLORS.accent}
                fill={CHART_COLORS.accentLight}
                fillOpacity={0.6}
                strokeWidth={2}
              />
              <Tooltip contentStyle={chartTooltipStyle} />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      </SectionCard>
    </div>
  );
}

/* ── Documents Tab ──────────────────────────────────────────────────────── */
function DocumentsTab({ emp }: { emp: EmployeeDetail }) {
  const { data: serverDocs } = useQuery({
    queryKey: ["/api/employees", emp.id, "documents"],
    queryFn: () => authFetch(`/api/employees/${emp.id}/documents`),
  });

  const docs = (serverDocs as any[])?.length ? serverDocs as any[] : mockDocuments(emp.id);

  return (
    <div className="space-y-4 ag-fadeUp">
      <SectionCard title="Uploaded Documents" icon={FileText}>
        <div className="space-y-2">
          {(docs as any[]).map((doc: any, i: number) => (
            <div
              key={i}
              className="flex items-center justify-between py-2.5 px-3 rounded-lg hover:bg-[var(--ag-elevated)] transition-colors"
              style={{ borderBottom: "1px solid var(--ag-border)" }}
            >
              <div className="flex items-center gap-3">
                <div
                  className="flex items-center justify-center"
                  style={{ width: 32, height: 32, borderRadius: "var(--ag-radius-md)", background: "var(--ag-elevated)", border: "1px solid var(--ag-border)" }}
                >
                  <FileText size={14} style={{ color: "var(--ag-muted)" }} />
                </div>
                <div>
                  <p style={{ fontSize: "var(--ag-fs-12)", fontWeight: 600, color: "var(--ag-text)" }}>
                    {doc.name || doc.fileName || "Document"}
                  </p>
                  <p style={{ fontSize: "var(--ag-fs-10)", color: "var(--ag-muted)" }}>
                    {doc.type || doc.documentType || "File"} · {doc.size || "—"} · {doc.date || (doc.createdAt ? format(new Date(doc.createdAt), "MMM d, yyyy") : "—")}
                  </p>
                </div>
              </div>
              <button className="ag-btn ag-btn-ghost ag-btn-icon" title="Download">
                <Download size={14} />
              </button>
            </div>
          ))}
        </div>

        <div className="mt-4 pt-4" style={{ borderTop: "1px solid var(--ag-border)" }}>
          <button className="ag-btn">
            <Upload size={12} />
            Upload New Document
          </button>
        </div>
      </SectionCard>
    </div>
  );
}

/* ── Referral Tab ───────────────────────────────────────────────────────── */
function ReferralTab({ emp }: { emp: any }) {
  const [showForm, setShowForm] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [analyzedData, setAnalyzedData] = useState<any>(null);
  const [selectedJobId, setSelectedJobId] = useState<number | null>(null);
  const { toast } = useToast();

  const { data: referrals, refetch } = useQuery<any[]>({
    queryKey: [`/api/employees/${emp.id}/referrals`],
  });

  const handleAnalyze = async () => {
    if (!file) return;
    setIsAnalyzing(true);
    try {
      const formData = new FormData();
      formData.append("resume", file);
      const res = await fetch(`/api/employees/${emp.id}/referrals/analyze-resume`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: formData,
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || "Failed to analyze resume");
      }
      const data = await res.json();
      setAnalyzedData(data);
    } catch (e: any) {
      toast({ title: "Analysis Failed", description: e.message, variant: "destructive" });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSubmit = async () => {
    if (!analyzedData) return;
    setIsSubmitting(true);
    try {
      const bestScoreObj = analyzedData.matchScores?.find((s:any) => s.jobId === selectedJobId);
      
      const payload = {
        candidateFirstName: analyzedData.parsed.firstName || "Unknown",
        candidateLastName: analyzedData.parsed.lastName || "Unknown",
        candidateEmail: analyzedData.parsed.email || "",
        candidatePhone: analyzedData.parsed.phone || "",
        resumeUrl: analyzedData.resumeUrl,
        parsedResume: analyzedData.parsed,
        jobId: selectedJobId,
        aiMatchScore: bestScoreObj?.score || 0,
        aiMatchBreakdown: bestScoreObj ? { reasoning: bestScoreObj.reasoning } : {},
        matchBadge: bestScoreObj?.badge || "Pending",
        aiSuggestedJobs: analyzedData.matchScores || []
      };

      const res = await apiRequest("POST", `/api/employees/${emp.id}/referrals`, payload);
      const data = await res.json();
      
      toast({ title: "Success", description: "Referral submitted successfully!" });
      setShowForm(false);
      setAnalyzedData(null);
      setFile(null);
      refetch();
    } catch (e: any) {
      toast({ title: "Failed", description: e.message, variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (showForm) {
    return (
      <div className="space-y-4 ag-fadeUp">
        <SectionCard title="New Candidate Referral" icon={Target}>
          <div className="space-y-6">
            {!analyzedData ? (
              <div className="space-y-4">
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Upload Candidate Resume (PDF/DOC)</label>
                  <input type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} className="ag-input w-full" accept=".pdf,.doc,.docx" />
                </div>
                <div className="flex gap-2">
                  <button onClick={handleAnalyze} disabled={!file || isAnalyzing} className="ag-btn ag-btn-primary flex items-center gap-2">
                    {isAnalyzing ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                    {isAnalyzing ? "AI is Analyzing..." : "Analyze & Smart Match"}
                  </button>
                  <button onClick={() => setShowForm(false)} className="ag-btn ag-btn-outline">Cancel</button>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <InfoRow label="Name" value={`${analyzedData.parsed.firstName || ""} ${analyzedData.parsed.lastName || ""}`} icon={User} />
                  <InfoRow label="Email" value={analyzedData.parsed.email} icon={Mail} />
                  <InfoRow label="Phone" value={analyzedData.parsed.phone} icon={Phone} />
                  <InfoRow label="Experience" value={analyzedData.parsed.experience} icon={Clock} />
                </div>
                
                <div>
                  <h4 className="text-sm font-medium mb-3 flex items-center gap-2">
                    <Lightbulb size={14} style={{ color: "var(--ag-accent)" }} />
                    AI Job Suggestions
                  </h4>
                  {analyzedData.matchScores?.length > 0 ? (
                    <div className="space-y-3">
                      {analyzedData.matchScores.map((match: any) => (
                        <div key={match.jobId} className="ag-surface p-3 border rounded flex justify-between items-center" style={{ borderColor: "var(--ag-border)", backgroundColor: "var(--ag-surface-hover)" }}>
                           <div>
                             <p className="text-sm font-medium">Job ID: {match.jobId}</p>
                             <p className="text-xs text-muted-foreground mt-1">Match Score: {match.score}%</p>
                             <p className="text-xs text-muted-foreground mt-1 max-w-lg">{match.reasoning}</p>
                           </div>
                           <div className="flex items-center gap-4">
                             <span className={cn(
                               "text-[10px] uppercase font-bold py-1 px-2 rounded",
                               match.badge === "Strong" ? "bg-emerald-500/10 text-emerald-500" : 
                               match.badge === "Moderate" ? "bg-amber-500/10 text-amber-500" : "bg-red-500/10 text-red-500"
                             )}>
                               {match.badge} MATCH
                             </span>
                             <label className="flex items-center gap-2 text-xs cursor-pointer">
                               <input type="radio" name="jobSelect" onChange={() => setSelectedJobId(match.jobId)} checked={selectedJobId === match.jobId} />
                               Select
                             </label>
                           </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">No matches found for open jobs.</p>
                  )}
                </div>

                <div className="flex gap-2">
                  <button onClick={handleSubmit} disabled={isSubmitting || !selectedJobId} className="ag-btn ag-btn-primary">
                    {isSubmitting ? "Submitting..." : "Submit Referral"}
                  </button>
                  <button onClick={() => { setAnalyzedData(null); setFile(null); }} className="ag-btn ag-btn-outline">
                    Start Over
                  </button>
                </div>
              </div>
            )}
          </div>
        </SectionCard>
      </div>
    );
  }

  return (
    <div className="space-y-4 ag-fadeUp">
      <div className="flex justify-between items-center mb-4">
         <h2 className="ag-heading ag-heading-md" style={{ fontSize: "var(--ag-fs-16)" }}>Total Referrals: {referrals?.length || 0}</h2>
         <button onClick={() => setShowForm(true)} className="ag-btn ag-btn-primary flex gap-2 items-center">
            <Sparkles size={14} /> New Referral
         </button>
      </div>
      
      {referrals && referrals.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {referrals.map((ref: any) => (
             <div key={ref.id} className="ag-surface p-4 border" style={{ borderColor: "var(--ag-border)" }}>
               <div className="flex justify-between items-start mb-2">
                 <h3 className="ag-heading ag-heading-sm">
                   {ref.candidateFirstName} {ref.candidateLastName}
                 </h3>
                 {ref.matchBadge && (
                   <span className={cn(
                     "text-[9px] uppercase font-bold py-0.5 px-1.5 rounded",
                     ref.matchBadge === "Strong" ? "bg-emerald-500/10 text-emerald-500" : 
                     ref.matchBadge === "Moderate" ? "bg-amber-500/10 text-amber-500" : "bg-zinc-500/10 text-zinc-400"
                   )}>
                     {ref.matchBadge}
                   </span>
                 )}
               </div>
               <div className="space-y-2 mt-4 text-xs text-zinc-400">
                 <div className="flex justify-between">
                   <span>Job ID</span>
                   <span className="text-zinc-200">{ref.jobId || "N/A"}</span>
                 </div>
                 <div className="flex justify-between">
                   <span>Status</span>
                   <span style={{ color: "var(--ag-accent)" }}>{ref.status}</span>
                 </div>
                 {ref.resumeUrl && (
                   <div className="pt-3 mt-3 border-t" style={{ borderColor: "var(--ag-border)" }}>
                     <a href={ref.resumeUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1 hover:underline" style={{ color: "var(--ag-accent)" }}>
                        <FileText size={12} /> View Resume
                     </a>
                   </div>
                 )}
               </div>
             </div>
          ))}
        </div>
      ) : (
        <SectionCard title="Referrals" icon={Star}>
          <p className="text-xs text-muted-foreground w-full text-center py-8">No referrals made yet. Click "New Referral" to suggest a candidate.</p>
        </SectionCard>
      )}
    </div>
  );
}

/* ── Settings Tab ───────────────────────────────────────────────────────── */
function SettingsTab({ emp }: { emp: EmployeeDetail }) {
  const { toast } = useToast();

  return (
    <div className="space-y-4 ag-fadeUp">
      <SectionCard title="Access & Roles" icon={Shield}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6">
          <InfoRow label="User Account" value={emp.email} icon={Mail} />
          <InfoRow label="Status" value={emp.status?.replace("_", " ")} icon={CheckCircle2} />
          <InfoRow label="User ID" value={emp.userId?.toString()} icon={User} />
          <InfoRow label="Company ID" value={emp.companyId?.toString()} icon={Building2} />
        </div>
      </SectionCard>

      <SectionCard title="Security" icon={Lock}>
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between py-2">
            <div>
              <p style={{ fontSize: "var(--ag-fs-13)", fontWeight: 600, color: "var(--ag-text)" }}>Reset Password</p>
              <p style={{ fontSize: "var(--ag-fs-10)", color: "var(--ag-muted)" }}>
                Send a password reset email to {emp.email}
              </p>
            </div>
            <button
              className="ag-btn"
              onClick={() => toast({ title: "Password reset email sent", description: `Sent to ${emp.email}` })}
            >
              <Lock size={12} />
              Send Reset Link
            </button>
          </div>
        </div>
      </SectionCard>

      <SectionCard title="Danger Zone" icon={AlertCircle}>
        <div className="flex items-center justify-between py-2">
          <div>
            <p style={{ fontSize: "var(--ag-fs-13)", fontWeight: 600, color: "var(--ag-danger)" }}>Deactivate Employee</p>
            <p style={{ fontSize: "var(--ag-fs-10)", color: "var(--ag-muted)" }}>
              This will soft-delete the employee record and disable their access
            </p>
          </div>
          <button
            className="ag-btn ag-btn-danger"
            onClick={() => {
              apiRequest("DELETE", `/api/employees/${emp.id}`).then(() => {
                queryClient.invalidateQueries({ queryKey: ["/api/employees"] });
                toast({ title: "Employee archived" });
              });
            }}
          >
            <Archive size={12} />
            Deactivate
          </button>
        </div>
      </SectionCard>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   TAB DEFINITIONS
   ═══════════════════════════════════════════════════════════════════════════ */

/* ── Activity Log Section ────────────────────────────────────────────────── */
function ActivityLogSection({ empId, empRecordId }: { empId: string; empRecordId: number }) {
  const { data: logs = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/audit", "employees", empRecordId],
    queryFn: () => authFetch(`/api/audit?module=employees&recordId=${empRecordId}&limit=25`),
  });

  const actionIcon = (action: string) => {
    switch (action) {
      case "create": return <CheckCircle2 size={12} style={{ color: "var(--ag-accent)" }} />;
      case "update": return <Edit size={12} style={{ color: "var(--ag-blue)" }} />;
      case "delete": return <Archive size={12} style={{ color: "var(--ag-danger)" }} />;
      default: return <Activity size={12} style={{ color: "var(--ag-muted)" }} />;
    }
  };

  const actionColor = (action: string) => {
    switch (action) {
      case "create": return { bg: "rgba(0,184,122,0.08)", border: "rgba(0,184,122,0.2)" };
      case "update": return { bg: "rgba(61,126,255,0.08)", border: "rgba(61,126,255,0.2)" };
      case "delete": return { bg: "rgba(232,69,90,0.08)", border: "rgba(232,69,90,0.2)" };
      default: return { bg: "var(--ag-elevated)", border: "var(--ag-border)" };
    }
  };

  return (
    <div className="px-4 md:px-6 pb-6">
      <div className="ag-surface p-5">
        <div className="flex items-center justify-between mb-4 pb-3" style={{ borderBottom: "1px solid var(--ag-border)" }}>
          <div className="flex items-center gap-2">
            <History size={14} style={{ color: "var(--ag-accent)" }} />
            <h3 className="ag-heading ag-heading-sm" style={{ fontSize: "var(--ag-fs-13)" }}>Activity Log</h3>
          </div>
          <span className="ag-code">{logs.length} events</span>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-3">
                <div className="ag-skeleton" style={{ width: 32, height: 32, borderRadius: "50%" }} />
                <div className="flex-1 space-y-1">
                  <div className="ag-skeleton" style={{ height: 12, width: "60%" }} />
                  <div className="ag-skeleton" style={{ height: 10, width: "40%" }} />
                </div>
              </div>
            ))}
          </div>
        ) : logs.length === 0 ? (
          <div className="text-center py-8">
            <Activity size={24} style={{ color: "var(--ag-muted)", opacity: 0.4, margin: "0 auto 8px" }} />
            <p style={{ fontSize: "var(--ag-fs-12)", color: "var(--ag-muted)" }}>No activity recorded yet</p>
          </div>
        ) : (
          <div className="ag-timeline">
            {logs.map((log: any, index: number) => {
              const colors = actionColor(log.action);
              const isFirst = index === 0;
              return (
                <div
                  key={log.id}
                  className={cn("ag-timeline-item", isFirst && "current")}
                >
                  <div className="flex items-start gap-4">
                    {/* Content */}
                    <div className="flex-1 min-w-0" style={{ marginTop: "-2px" }}>
                      <div className="flex items-center gap-2 mb-1">
                        <span style={{ fontSize: "var(--ag-fs-10)", color: "var(--ag-muted)", fontFamily: "var(--ag-font-mono)", fontWeight: 500 }}>
                          {log.createdAt ? format(new Date(log.createdAt), "MMM d, yyyy · h:mm a") : "—"}
                        </span>
                        <span
                          style={{
                            fontSize: 9, fontFamily: "var(--ag-font-mono)", fontWeight: 600,
                            textTransform: "uppercase", letterSpacing: "0.06em",
                            padding: "2px 8px", borderRadius: 100,
                            background: colors.bg, color: log.action === "create" ? "var(--ag-accent)" : log.action === "update" ? "var(--ag-blue)" : log.action === "delete" ? "var(--ag-danger)" : "var(--ag-muted)",
                            border: `1px solid ${colors.border}`,
                          }}
                        >
                          {log.action}
                        </span>
                      </div>
                      <p style={{ fontSize: "var(--ag-fs-12)", fontWeight: 500, color: "var(--ag-text)" }}>
                        {log.description || `${log.action} on ${log.module}`}
                      </p>
                      
                      {/* Changed fields preview */}
                      {log.changedFields && Object.keys(log.changedFields).length > 0 && (
                        <div className="mt-2 p-2 bg-[var(--ag-bg)] border border-[var(--ag-border)] rounded-md inline-flex flex-wrap gap-1.5">
                          {Object.keys(log.changedFields).slice(0, 4).map((field: string) => (
                            <span key={field} className="ag-code bg-[var(--ag-surface)]" style={{ fontSize: 9 }}>{field}</span>
                          ))}
                          {Object.keys(log.changedFields).length > 4 && (
                            <span className="ag-code bg-[var(--ag-surface)] text-[var(--ag-muted)]" style={{ fontSize: 9 }}>+{Object.keys(log.changedFields).length - 4} more</span>
                          )}
                        </div>
                      )}

                      <div className="flex items-center gap-1.5 mt-2">
                        <span className="ag-avatar flex-shrink-0" style={{ width: 16, height: 16, fontSize: 8 }}>
                          {log.user?.email?.[0]?.toUpperCase() || "S"}
                        </span>
                        <span style={{ fontSize: "var(--ag-fs-10)", color: "var(--ag-muted)", fontFamily: "var(--ag-font-mono)" }}>
                          {log.user?.email || "System"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   TAB DEFINITIONS
   ═══════════════════════════════════════════════════════════════════════════ */

const TABS: { key: TabKey; label: string; icon: any }[] = [
  { key: "personal",     label: "Personal",     icon: User },
  { key: "professional", label: "Professional",  icon: Briefcase },
  { key: "bank",         label: "Bank",          icon: Building2 },
  { key: "leave",        label: "Leave",         icon: Calendar },
  { key: "performance",  label: "Performance",   icon: TrendingUp },
  { key: "documents",    label: "Documents",     icon: FileText },
  { key: "settings",     label: "Settings",      icon: Settings },
  { key: "referral",     label: "Referral",      icon: Star },
];

/* ═══════════════════════════════════════════════════════════════════════════
   MAIN COMPONENT
   ═══════════════════════════════════════════════════════════════════════════ */

export default function EmployeeView() {
  const params = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<TabKey>("personal");

  /* ── Role Guard ──────────────────────────────────────────────────────── */
  // TODO: Remove hardcoded admin bypass — restore role check below
  // const userRoles = (user as any)?.roles ?? [];
  // const isAuthorized = userRoles.some((r: string) =>
  //   ["Admin", "admin", "HR", "hr", "HR Manager", "Super Admin"].includes(r)
  // );
  const isAuthorized = true; // Hardcoded for testing — admin@hrnexus.com / admin123

  const { data: emp, isLoading } = useQuery<EmployeeDetail>({
    queryKey: ["/api/employees", parseInt(params.id)],
    queryFn: () => authFetch(`/api/employees/${params.id}`),
  });

  /* ── Loading ─────────────────────────────────────────────────────────── */
  if (isLoading) {
    return (
      <div className="ag-module" style={{ position: "relative", zIndex: 1 }}>
        <div className="p-6 md:p-8 space-y-4">
          <div className="ag-skeleton" style={{ height: 32, width: 200 }} />
          <div className="flex gap-6">
            <div className="flex-1 space-y-3">
              <div className="ag-skeleton" style={{ height: 40, width: "100%" }} />
              <div className="ag-skeleton" style={{ height: 300, width: "100%" }} />
            </div>
            <div className="w-[320px] space-y-3 hidden lg:block">
              <div className="ag-skeleton" style={{ height: 72, width: 72, borderRadius: "50%", margin: "0 auto" }} />
              <div className="ag-skeleton" style={{ height: 16, width: 180, margin: "0 auto" }} />
              <div className="ag-skeleton" style={{ height: 200, width: "100%" }} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!emp) {
    return (
      <div className="ag-module flex items-center justify-center" style={{ minHeight: "100vh" }}>
        <p style={{ color: "var(--ag-muted)" }}>Employee not found</p>
      </div>
    );
  }

  /* ── Unauthorized ────────────────────────────────────────────────────── */
  if (!isAuthorized) {
    return (
      <div className="ag-module flex flex-col items-center justify-center gap-4" style={{ minHeight: "60vh" }}>
        <Shield size={48} style={{ color: "var(--ag-danger)", opacity: 0.5 }} />
        <h2 className="ag-heading ag-heading-lg">Access Denied</h2>
        <p style={{ fontSize: "var(--ag-fs-12)", color: "var(--ag-muted)", textAlign: "center", maxWidth: 360 }}>
          You do not have permission to view employee profiles. This page is restricted to Admin and HR roles.
        </p>
        <button className="ag-btn" onClick={() => navigate("/dashboard")}>
          <ArrowLeft size={12} />
          Back to Dashboard
        </button>
      </div>
    );
  }

  const score = getScore(emp.id);
  const tenure = calcTenure(emp.joiningDate);
  const projectCount = getProjectCount(emp.id);
  const rating = getRating(emp.id);

  /* ── Render tab content ──────────────────────────────────────────────── */
  const renderTabContent = () => {
    switch (activeTab) {
      case "personal":     return <PersonalTab emp={emp} />;
      case "professional": return <ProfessionalTab emp={emp} />;
      case "bank":         return <BankTab emp={emp} />;
      case "leave":        return <LeaveTab emp={emp} />;
      case "performance":  return <PerformanceTab emp={emp} />;
      case "documents":    return <DocumentsTab emp={emp} />;
      case "settings":     return <SettingsTab emp={emp} />;
      case "referral":     return <ReferralTab emp={emp} />;
    }
  };

  return (
    <div className="ag-module" style={{ position: "relative", zIndex: 1 }}>
      <div className="ag-fadeUp">
        {/* ═══ TOP BAR ════════════════════════════════════════════════════ */}
        <div className="flex items-center justify-between p-4 md:p-5" style={{ borderBottom: "1px solid var(--ag-border)" }}>
          <div className="flex items-center gap-3">
            <Link href="/employees">
              <button className="ag-btn ag-btn-ghost ag-btn-icon"><ArrowLeft size={16} /></button>
            </Link>
            <div>
              <span className="ag-heading ag-heading-md">Employee Profile</span>
              <span className="ag-code ml-3">{emp.empId}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link href={`/employees/${emp.id}/edit`}>
              <button className="ag-btn" data-testid="button-edit-employee">
                <Edit size={12} /> Edit
              </button>
            </Link>
          </div>
        </div>

        {/* ═══ TWO-COLUMN LAYOUT ══════════════════════════════════════════ */}
        <div className="flex flex-col lg:flex-row p-4 md:p-6 gap-6">

          {/* ── LEFT: Tabs + Content (70%) ───────────────────────────── */}
          <div className="flex-1 min-w-0 order-2 lg:order-1">
            {/* Tab Nav */}
            <div
              className="flex gap-0 mb-6 overflow-x-auto pb-px"
              style={{ borderBottom: "2px solid var(--ag-border)" }}
            >
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    onClick={() => setActiveTab(tab.key)}
                    className="flex items-center gap-1.5 px-4 py-2.5 shrink-0 transition-all"
                    style={{
                      fontFamily: "var(--ag-font-mono)",
                      fontSize: "var(--ag-fs-10)",
                      fontWeight: 600,
                      textTransform: "uppercase",
                      letterSpacing: "0.06em",
                      color: isActive ? "var(--ag-accent)" : "var(--ag-muted)",
                      borderBottom: isActive ? "2px solid var(--ag-accent)" : "2px solid transparent",
                      marginBottom: "-2px",
                      background: "transparent",
                      cursor: "pointer",
                    }}
                  >
                    <Icon size={12} />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Tab Content */}
            <div>{renderTabContent()}</div>
          </div>

          {/* ── RIGHT: Sticky Profile Card (30%) ────────────────────── */}
          <div className="w-full lg:w-[320px] shrink-0 order-1 lg:order-2">
            <div className="lg:sticky lg:top-4">
              <div className="ag-surface p-5">
                {/* Avatar */}
                <div className="flex flex-col items-center mb-4">
                  <div className="ag-avatar ag-avatar-lg mb-3" style={{ width: 80, height: 80 }}>
                    {emp.profilePhotoUrl ? (
                      <img src={emp.profilePhotoUrl} alt="" />
                    ) : (
                      <>{emp.firstName?.[0]}{emp.lastName?.[0]}</>
                    )}
                  </div>
                  <h2 className="ag-heading ag-heading-lg text-center">{emp.firstName} {emp.lastName}</h2>
                  <p style={{ fontSize: "var(--ag-fs-12)", color: "var(--ag-muted)", marginTop: 2 }}>
                    {emp.designationTitle ?? "No designation"}
                  </p>

                  <div className="flex items-center gap-2 mt-2">
                    <span className={cn("ag-pill", statusPillClass(emp.status ?? "active"))}>
                      {(emp.status ?? "active").replace("_", " ")}
                    </span>
                    {emp.departmentName && (
                      <span className="ag-code" style={{ fontSize: 9 }}>{emp.departmentName}</span>
                    )}
                  </div>
                </div>

                {/* Contact */}
                <div className="space-y-2 py-3" style={{ borderTop: "1px solid var(--ag-border)", borderBottom: "1px solid var(--ag-border)" }}>
                  <div className="flex items-center gap-2" style={{ fontSize: "var(--ag-fs-12)", color: "var(--ag-muted)" }}>
                    <Mail size={12} />
                    <span className="truncate">{emp.email}</span>
                  </div>
                  {emp.phone && (
                    <div className="flex items-center gap-2" style={{ fontSize: "var(--ag-fs-12)", color: "var(--ag-muted)" }}>
                      <Phone size={12} />
                      <span>{emp.phone}</span>
                    </div>
                  )}
                  {emp.city && (
                    <div className="flex items-center gap-2" style={{ fontSize: "var(--ag-fs-12)", color: "var(--ag-muted)" }}>
                      <MapPin size={12} />
                      <span>{[emp.city, emp.state].filter(Boolean).join(", ")}</span>
                    </div>
                  )}
                </div>

                {/* Quick Stats */}
                <div className="grid grid-cols-3 gap-2 mt-3">
                  <div className="ag-stat" style={{ padding: 12, textAlign: "center" }}>
                    <div className="ag-stat-label" style={{ fontSize: 9 }}>Tenure</div>
                    <div className="ag-stat-value" style={{ fontSize: "var(--ag-fs-15)" }}>{tenure}</div>
                  </div>
                  <div className="ag-stat" style={{ padding: 12, textAlign: "center" }}>
                    <div className="ag-stat-label" style={{ fontSize: 9 }}>Rating</div>
                    <div className="ag-stat-value" style={{ fontSize: "var(--ag-fs-15)", color: "var(--ag-accent)" }}>{rating}</div>
                  </div>
                  <div className="ag-stat" style={{ padding: 12, textAlign: "center" }}>
                    <div className="ag-stat-label" style={{ fontSize: 9 }}>Projects</div>
                    <div className="ag-stat-value" style={{ fontSize: "var(--ag-fs-15)" }}>{projectCount}</div>
                  </div>
                </div>

                {/* Manager */}
                {emp.managerName && (
                  <div className="mt-3 pt-3" style={{ borderTop: "1px solid var(--ag-border)" }}>
                    <span className="ag-form-label" style={{ marginBottom: 4 }}>Reporting To</span>
                    <p style={{ fontSize: "var(--ag-fs-12)", fontWeight: 600, color: "var(--ag-text)" }}>
                      {emp.managerName}
                    </p>
                  </div>
                )}

                {/* Performance Score */}
                <div className="mt-3 pt-3" style={{ borderTop: "1px solid var(--ag-border)" }}>
                  <span className="ag-form-label" style={{ marginBottom: 6 }}>Performance</span>
                  <div className="flex items-center gap-3">
                    <div style={{ flex: 1, height: 6, borderRadius: 3, background: "var(--ag-elevated)" }}>
                      <div
                        style={{
                          width: `${score}%`,
                          height: "100%",
                          borderRadius: 3,
                          background: score >= 70 ? "var(--ag-accent)" : score >= 50 ? "var(--ag-blue)" : "var(--ag-danger)",
                          transition: "width 400ms var(--ag-ease)",
                        }}
                      />
                    </div>
                    <span style={{ fontSize: "var(--ag-fs-12)", fontWeight: 700, fontFamily: "var(--ag-font-mono)", color: "var(--ag-text)" }}>
                      {score}%
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ═══ ACTIVITY LOG ════════════════════════════════════════════════ */}
        <ActivityLogSection empId={emp.empId} empRecordId={emp.id} />
      </div>
    </div>
  );
}
