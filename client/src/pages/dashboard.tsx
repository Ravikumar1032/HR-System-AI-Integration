import { useQuery } from "@tanstack/react-query";
import {
  Users,
  Clock,
  Calendar,
  DollarSign,
  TrendingUp,
  UserPlus,
  AlertCircle,
  CheckCircle,
  Building2,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  Area,
  AreaChart,
} from "recharts";
import { format } from "date-fns";
import { useAuth } from "@/hooks/use-auth";
import { Link } from "wouter";

interface DashboardStats {
  totalEmployees: number;
  activeEmployees: number;
  onLeaveToday: number;
  exitedThisMonth: number;
  departmentHeadcount: { name: string; count: number }[];
  attendanceRate: number;
  pendingLeaveRequests: number;
  openJobs: number;
  pendingReviews: number;
  payrollThisMonth: number;
  recentEmployees: Array<{
    id: number;
    firstName: string;
    lastName: string;
    designation: string;
    department: string;
    joiningDate: string;
    status: string;
  }>;
  monthlyPayroll: { month: string; amount: number }[];
  leaveUtilization: { type: string; used: number; total: number }[];
  recruitmentFunnel: { stage: string; count: number }[];
}

/* Blue accent monochromatic — consistent, trustworthy, premium */
const CHART_BLUE = "#0A6EFA";
const CHART_BLUE_LIGHT = "rgba(10,110,250,0.12)";

const statusColors: Record<string, string> = {
  active: "default",
  probation: "secondary",
  notice_period: "outline",
  exited: "destructive",
};

/* Tooltip style — matches new design system */
const tooltipStyle = {
  fontSize: 12,
  borderRadius: 10,
  border: "1px solid rgba(0,0,0,0.06)",
  background: "rgba(255,255,255,0.95)",
  backdropFilter: "blur(8px)",
  color: "#0D1117",
  boxShadow: "0 4px 16px rgba(0,0,0,0.08)",
  padding: "8px 12px",
};

/* ── Stat Card (inline for full control) ──────────────────────────────────── */
interface StatItemProps {
  title: string;
  value: string | number;
  icon: React.ElementType;
  description?: string;
  isLoading?: boolean;
}

function StatItem({ title, value, icon: Icon, description, isLoading }: StatItemProps) {
  if (isLoading) {
    return (
      <div
        className="p-5 rounded-xl"
        style={{
          background: 'linear-gradient(145deg, #FFFFFF, #F0F4F8)',
          border: '1px solid rgba(0,0,0,0.06)',
          boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
        }}
      >
        <div className="flex items-center justify-between">
          <div className="space-y-2 flex-1">
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="h-7 w-14" />
            <Skeleton className="h-3 w-28" />
          </div>
          <Skeleton className="w-10 h-10 rounded-xl" />
        </div>
      </div>
    );
  }

  return (
    <div
      className="p-5 rounded-xl transition-all duration-200 hover:shadow-md group cursor-default"
      style={{
        background: 'linear-gradient(145deg, #FFFFFF, #F0F4F8)',
        border: '1px solid rgba(0,0,0,0.06)',
        boxShadow: '0 1px 3px rgba(0,0,0,0.04), 0 1px 2px rgba(0,0,0,0.02)',
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-[12px] font-medium text-[#8A96A8] mb-1.5">{title}</p>
          <p
            className="text-[26px] font-bold text-[#0D1117] leading-none tracking-[-0.03em]"
            style={{ fontFamily: "-apple-system, 'SF Pro Display', 'Inter', sans-serif" }}
          >
            {value}
          </p>
          {description && (
            <p className="text-[11px] text-[#8A96A8] mt-1.5 font-medium">{description}</p>
          )}
        </div>
        <div
          className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 transition-all duration-200 group-hover:scale-105"
          style={{
            background: 'rgba(10,110,250,0.08)',
          }}
        >
          <Icon className="w-5 h-5 text-[#0A6EFA]" />
        </div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { data: stats, isLoading } = useQuery<DashboardStats>({
    queryKey: ["/api/dashboard/stats"],
  });

  const greeting = () => {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 17) return "Good afternoon";
    return "Good evening";
  };

  return (
    <div className="p-6 lg:p-8 space-y-7 max-w-[1600px]">
      {/* ═══ HEADER ═══════════════════════════════════════════════════════════ */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1
            className="text-[28px] font-bold text-[#0D1117] leading-tight"
            style={{
              fontFamily: "-apple-system, 'SF Pro Display', 'Inter', sans-serif",
              letterSpacing: '-0.025em',
            }}
          >
            {greeting()}, {user?.email?.split("@")[0] ?? "there"}
          </h1>
          <p className="text-[#8A96A8] text-[13px] mt-1 font-medium">
            {format(new Date(), "EEEE, MMMM d, yyyy")} — Here's your HR overview
          </p>
        </div>
        <Badge
          className="text-[11px] hidden sm:flex font-medium px-3 py-1 rounded-full"
          style={{
            background: 'rgba(10,110,250,0.08)',
            color: '#0A6EFA',
            border: '1px solid rgba(10,110,250,0.12)',
          }}
        >
          {format(new Date(), "MMMM yyyy")}
        </Badge>
      </div>

      {/* ═══ STAT CARDS — Row 1 ═══════════════════════════════════════════════ */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatItem
          title="Total Employees"
          value={stats?.totalEmployees ?? 0}
          icon={Users}
          description={`${stats?.activeEmployees ?? 0} active`}
          isLoading={isLoading}
        />
        <StatItem
          title="On Leave Today"
          value={stats?.onLeaveToday ?? 0}
          icon={Calendar}
          description={`${stats?.pendingLeaveRequests ?? 0} pending requests`}
          isLoading={isLoading}
        />
        <StatItem
          title="Attendance Rate"
          value={`${stats?.attendanceRate ?? 0}%`}
          icon={Clock}
          description="This month"
          isLoading={isLoading}
        />
        <StatItem
          title="Payroll (This Month)"
          value={
            stats
              ? `₹${(stats.payrollThisMonth / 100000).toFixed(1)}L`
              : "₹0"
          }
          icon={DollarSign}
          description="Total net payout"
          isLoading={isLoading}
        />
      </div>

      {/* ═══ STAT CARDS — Row 2 ═══════════════════════════════════════════════ */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatItem
          title="Open Positions"
          value={stats?.openJobs ?? 0}
          icon={UserPlus}
          description="Active job postings"
          isLoading={isLoading}
        />
        <StatItem
          title="Pending Reviews"
          value={stats?.pendingReviews ?? 0}
          icon={AlertCircle}
          description="Performance reviews due"
          isLoading={isLoading}
        />
        <StatItem
          title="Departments"
          value={stats?.departmentHeadcount?.length ?? 0}
          icon={Building2}
          description="Active departments"
          isLoading={isLoading}
        />
        <StatItem
          title="Exited This Month"
          value={stats?.exitedThisMonth ?? 0}
          icon={TrendingUp}
          description="Attrition this month"
          isLoading={isLoading}
        />
      </div>

      {/* ═══ CHARTS — Row 1 ═══════════════════════════════════════════════════ */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Department Headcount */}
        <div
          className="p-6 rounded-xl"
          style={{
            background: 'linear-gradient(145deg, #FFFFFF, #F0F4F8)',
            border: '1px solid rgba(0,0,0,0.06)',
            boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
          }}
        >
          <h3 className="text-[15px] font-semibold text-[#0D1117] mb-5 tracking-[-0.015em]">
            Department Headcount
          </h3>
          {isLoading ? (
            <Skeleton className="h-48 w-full rounded-lg" />
          ) : (
            <ResponsiveContainer width="100%" height={210}>
              <BarChart data={stats?.departmentHeadcount ?? []} barCategoryGap="20%">
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: '#8A96A8' }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#8A96A8' }}
                  tickLine={false}
                  axisLine={false}
                  width={30}
                />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(10,110,250,0.04)' }} />
                <Bar
                  dataKey="count"
                  fill={CHART_BLUE}
                  radius={[6, 6, 0, 0]}
                  name="Employees"
                  opacity={0.85}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Payroll Trend — Area chart with blue fill */}
        <div
          className="p-6 rounded-xl"
          style={{
            background: 'linear-gradient(145deg, #FFFFFF, #F0F4F8)',
            border: '1px solid rgba(0,0,0,0.06)',
            boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
          }}
        >
          <h3 className="text-[15px] font-semibold text-[#0D1117] mb-5 tracking-[-0.015em]">
            Payroll Trend (6 Months)
          </h3>
          {isLoading ? (
            <Skeleton className="h-48 w-full rounded-lg" />
          ) : (
            <ResponsiveContainer width="100%" height={210}>
              <AreaChart data={stats?.monthlyPayroll ?? []}>
                <defs>
                  <linearGradient id="payrollGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={CHART_BLUE} stopOpacity={0.15} />
                    <stop offset="100%" stopColor={CHART_BLUE} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 11, fill: '#8A96A8' }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#8A96A8' }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `₹${(v / 100000).toFixed(0)}L`}
                  width={45}
                />
                <Tooltip
                  formatter={(v: number) => [`₹${(v / 100000).toFixed(2)}L`, "Payroll"]}
                  contentStyle={tooltipStyle}
                />
                <Area
                  type="monotone"
                  dataKey="amount"
                  stroke={CHART_BLUE}
                  strokeWidth={2.5}
                  fill="url(#payrollGradient)"
                  dot={{ r: 3.5, fill: '#FFFFFF', stroke: CHART_BLUE, strokeWidth: 2 }}
                  activeDot={{ r: 5, fill: CHART_BLUE, stroke: '#FFFFFF', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* ═══ CHARTS — Row 2 ═══════════════════════════════════════════════════ */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Recruitment Funnel */}
        <div
          className="p-6 rounded-xl"
          style={{
            background: 'linear-gradient(145deg, #FFFFFF, #F0F4F8)',
            border: '1px solid rgba(0,0,0,0.06)',
            boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
          }}
        >
          <h3 className="text-[15px] font-semibold text-[#0D1117] mb-5 tracking-[-0.015em]">
            Recruitment Funnel
          </h3>
          {isLoading ? (
            <Skeleton className="h-48 w-full rounded-lg" />
          ) : (
            <div className="space-y-3">
              {(stats?.recruitmentFunnel ?? []).map((item, i) => {
                const max = stats?.recruitmentFunnel?.[0]?.count ?? 1;
                const pct = Math.min(100, (item.count / (max || 1)) * 100);
                /* Graduated opacity for consistent blue */
                const opacity = 1 - (i * 0.15);
                return (
                  <div key={item.stage} className="flex items-center gap-3">
                    <div className="w-[70px] text-[11px] text-[#8A96A8] capitalize flex-shrink-0 font-medium">
                      {item.stage}
                    </div>
                    <div className="flex-1 bg-[#F0F4F8] rounded-full h-[7px]">
                      <div
                        className="h-[7px] rounded-full transition-all duration-500"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: CHART_BLUE,
                          opacity,
                        }}
                      />
                    </div>
                    <div className="w-7 text-[12px] text-right font-semibold text-[#0D1117]">
                      {item.count}
                    </div>
                  </div>
                );
              })}
              {(stats?.recruitmentFunnel ?? []).length === 0 && (
                <p className="text-[13px] text-[#8A96A8] text-center py-8">No recruitment data</p>
              )}
            </div>
          )}
        </div>

        {/* Leave Utilization */}
        <div
          className="lg:col-span-2 p-6 rounded-xl"
          style={{
            background: 'linear-gradient(145deg, #FFFFFF, #F0F4F8)',
            border: '1px solid rgba(0,0,0,0.06)',
            boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
          }}
        >
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-[15px] font-semibold text-[#0D1117] tracking-[-0.015em]">
              Leave Utilization
            </h3>
            <Link href="/leave" className="text-[12px] text-[#0A6EFA] font-medium hover:underline">
              View all
            </Link>
          </div>
          {isLoading ? (
            <Skeleton className="h-48 w-full rounded-lg" />
          ) : (
            <div className="space-y-4">
              {(stats?.leaveUtilization ?? []).map((item) => {
                const pct = item.total > 0 ? Math.round((item.used / item.total) * 100) : 0;
                return (
                  <div key={item.type} className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[13px] font-medium text-[#0D1117]">{item.type}</span>
                      <span className="text-[11px] text-[#8A96A8] font-medium">
                        {item.used} / {item.total} days ({pct}%)
                      </span>
                    </div>
                    <div className="bg-[#F0F4F8] rounded-full h-[6px]">
                      <div
                        className="h-[6px] rounded-full transition-all duration-500"
                        style={{
                          width: `${pct}%`,
                          background: `linear-gradient(90deg, ${CHART_BLUE}, rgba(10,110,250,0.7))`,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
              {(stats?.leaveUtilization ?? []).length === 0 && (
                <p className="text-[13px] text-[#8A96A8] text-center py-8">No leave data</p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ═══ RECENT JOINERS ═══════════════════════════════════════════════════ */}
      <div
        className="p-6 rounded-xl"
        style={{
          background: 'linear-gradient(145deg, #FFFFFF, #F0F4F8)',
          border: '1px solid rgba(0,0,0,0.06)',
          boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
        }}
      >
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-[15px] font-semibold text-[#0D1117] tracking-[-0.015em]">
            Recent Joiners
          </h3>
          <Link href="/employees" className="text-[12px] text-[#0A6EFA] font-medium hover:underline">
            View all
          </Link>
        </div>
        {isLoading ? (
          <div className="space-y-3">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="w-9 h-9 rounded-full" />
                <div className="space-y-1.5 flex-1">
                  <Skeleton className="h-3.5 w-32" />
                  <Skeleton className="h-3 w-24" />
                </div>
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
            ))}
          </div>
        ) : (stats?.recentEmployees ?? []).length === 0 ? (
          <div className="text-center py-10">
            <Users className="w-10 h-10 mx-auto mb-3 text-[#C5CDD8]" />
            <p className="text-[13px] text-[#8A96A8]">No recent employees</p>
          </div>
        ) : (
          <div className="space-y-1">
            {(stats?.recentEmployees ?? []).map((emp) => (
              <Link
                key={emp.id}
                href={`/employees/${emp.id}`}
                className="flex items-center gap-3 py-3 px-3 rounded-lg transition-all duration-200 hover:bg-[rgba(10,110,250,0.04)] group"
                data-testid={`employee-row-${emp.id}`}
              >
                <div
                  className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0"
                  style={{
                    background: 'linear-gradient(135deg, #EEF2FF, #DBEAFE)',
                    border: '1.5px solid rgba(10,110,250,0.12)',
                  }}
                >
                  <span className="text-[11px] font-bold text-[#0A6EFA]">
                    {emp.firstName[0]}{emp.lastName[0]}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-semibold text-[#0D1117] truncate group-hover:text-[#0A6EFA] transition-colors">
                    {emp.firstName} {emp.lastName}
                  </p>
                  <p className="text-[11px] text-[#8A96A8] truncate">
                    {emp.designation} · {emp.department}
                  </p>
                </div>
                <div className="text-right flex-shrink-0">
                  <Badge
                    variant={statusColors[emp.status] as "default" | "secondary" | "outline" | "destructive"}
                    className="text-[10px] rounded-full"
                  >
                    {emp.status.replace("_", " ")}
                  </Badge>
                  <p className="text-[10px] text-[#8A96A8] mt-0.5 font-mono">
                    {emp.joiningDate
                      ? format(new Date(emp.joiningDate), "MMM d, yyyy")
                      : "—"}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
