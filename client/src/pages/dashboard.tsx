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
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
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
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { format, subMonths } from "date-fns";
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

const CHART_COLORS = [
  "hsl(213, 94%, 55%)",
  "hsl(142, 71%, 45%)",
  "hsl(38, 92%, 50%)",
  "hsl(280, 65%, 60%)",
  "hsl(0, 84%, 60%)",
];

const statusColors: Record<string, string> = {
  active: "default",
  probation: "secondary",
  notice_period: "outline",
  exited: "destructive",
};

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
    <div className="p-6 space-y-6 max-w-[1600px]">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">
            {greeting()}, {user?.email?.split("@")[0] ?? "there"}
          </h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            {format(new Date(), "EEEE, MMMM d, yyyy")} — Here's your HR overview
          </p>
        </div>
        <Badge variant="outline" className="text-xs hidden sm:flex">
          {format(new Date(), "MMMM yyyy")}
        </Badge>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Employees"
          value={stats?.totalEmployees ?? 0}
          icon={Users}
          description={`${stats?.activeEmployees ?? 0} active`}
          color="blue"
          isLoading={isLoading}
        />
        <StatCard
          title="On Leave Today"
          value={stats?.onLeaveToday ?? 0}
          icon={Calendar}
          description={`${stats?.pendingLeaveRequests ?? 0} pending requests`}
          color="orange"
          isLoading={isLoading}
        />
        <StatCard
          title="Attendance Rate"
          value={`${stats?.attendanceRate ?? 0}%`}
          icon={Clock}
          description="This month"
          color="green"
          isLoading={isLoading}
        />
        <StatCard
          title="Payroll (This Month)"
          value={
            stats
              ? `₹${(stats.payrollThisMonth / 100000).toFixed(1)}L`
              : "₹0"
          }
          icon={DollarSign}
          description="Total net payout"
          color="purple"
          isLoading={isLoading}
        />
      </div>

      {/* Second Row Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Open Positions"
          value={stats?.openJobs ?? 0}
          icon={UserPlus}
          description="Active job postings"
          color="blue"
          isLoading={isLoading}
        />
        <StatCard
          title="Pending Reviews"
          value={stats?.pendingReviews ?? 0}
          icon={AlertCircle}
          description="Performance reviews due"
          color="orange"
          isLoading={isLoading}
        />
        <StatCard
          title="Departments"
          value={stats?.departmentHeadcount?.length ?? 0}
          icon={Building2}
          description="Active departments"
          color="green"
          isLoading={isLoading}
        />
        <StatCard
          title="Exited This Month"
          value={stats?.exitedThisMonth ?? 0}
          icon={TrendingUp}
          description="Attrition this month"
          color="red"
          isLoading={isLoading}
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Department Headcount */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">Department Headcount</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-48 w-full" />
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={stats?.departmentHeadcount ?? []}>
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{
                      fontSize: 12,
                      borderRadius: 8,
                      border: "1px solid hsl(var(--border))",
                      background: "hsl(var(--card))",
                      color: "hsl(var(--foreground))",
                    }}
                  />
                  <Bar
                    dataKey="count"
                    fill={CHART_COLORS[0]}
                    radius={[4, 4, 0, 0]}
                    name="Employees"
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Monthly Payroll Trend */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">Payroll Trend (6 Months)</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-48 w-full" />
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={stats?.monthlyPayroll ?? []}>
                  <XAxis
                    dataKey="month"
                    tick={{ fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v) => `₹${(v / 100000).toFixed(0)}L`}
                  />
                  <Tooltip
                    formatter={(v: number) => [`₹${(v / 100000).toFixed(2)}L`, "Payroll"]}
                    contentStyle={{
                      fontSize: 12,
                      borderRadius: 8,
                      border: "1px solid hsl(var(--border))",
                      background: "hsl(var(--card))",
                      color: "hsl(var(--foreground))",
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="amount"
                    stroke={CHART_COLORS[1]}
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: CHART_COLORS[1] }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Recruitment Funnel */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">Recruitment Funnel</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-48 w-full" />
            ) : (
              <div className="space-y-2">
                {(stats?.recruitmentFunnel ?? []).map((item, i) => (
                  <div key={item.stage} className="flex items-center gap-3">
                    <div className="w-20 text-xs text-muted-foreground capitalize flex-shrink-0">
                      {item.stage}
                    </div>
                    <div className="flex-1 bg-muted rounded-full h-2">
                      <div
                        className="h-2 rounded-full"
                        style={{
                          width: `${Math.min(100, (item.count / ((stats?.recruitmentFunnel?.[0]?.count ?? 1) || 1)) * 100)}%`,
                          backgroundColor: CHART_COLORS[i % CHART_COLORS.length],
                        }}
                      />
                    </div>
                    <div className="w-6 text-xs text-right font-medium">{item.count}</div>
                  </div>
                ))}
                {(stats?.recruitmentFunnel ?? []).length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-6">No recruitment data</p>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Leave Utilization */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between gap-1 pb-2">
            <CardTitle className="text-base font-semibold">Leave Utilization</CardTitle>
            <Link href="/leave" className="text-xs text-primary">View all</Link>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-48 w-full" />
            ) : (
              <div className="space-y-3">
                {(stats?.leaveUtilization ?? []).map((item) => {
                  const pct = item.total > 0 ? Math.round((item.used / item.total) * 100) : 0;
                  return (
                    <div key={item.type} className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium">{item.type}</span>
                        <span className="text-xs text-muted-foreground">
                          {item.used} / {item.total} days ({pct}%)
                        </span>
                      </div>
                      <div className="bg-muted rounded-full h-2">
                        <div
                          className="h-2 rounded-full bg-primary transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
                {(stats?.leaveUtilization ?? []).length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-6">No leave data</p>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Employees */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-1 pb-2">
          <CardTitle className="text-base font-semibold">Recent Joiners</CardTitle>
          <Link href="/employees" className="text-xs text-primary">View all</Link>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="flex items-center gap-3">
                  <Skeleton className="w-9 h-9 rounded-full" />
                  <div className="space-y-1.5 flex-1">
                    <Skeleton className="h-3.5 w-32" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                  <Skeleton className="h-5 w-16" />
                </div>
              ))}
            </div>
          ) : (stats?.recentEmployees ?? []).length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Users className="w-10 h-10 mx-auto mb-2 opacity-30" />
              <p className="text-sm">No recent employees</p>
            </div>
          ) : (
            <div className="divide-y">
              {(stats?.recentEmployees ?? []).map((emp) => (
                <Link
                  key={emp.id}
                  href={`/employees/${emp.id}`}
                  className="flex items-center gap-3 py-3 hover-elevate rounded-md -mx-1 px-1"
                  data-testid={`employee-row-${emp.id}`}
                >
                  <Avatar className="w-9 h-9 flex-shrink-0">
                    <AvatarFallback className="text-xs font-semibold bg-primary/10 text-primary">
                      {emp.firstName[0]}{emp.lastName[0]}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">
                      {emp.firstName} {emp.lastName}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      {emp.designation} &middot; {emp.department}
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <Badge variant={statusColors[emp.status] as "default" | "secondary" | "outline" | "destructive"} className="text-[11px]">
                      {emp.status.replace("_", " ")}
                    </Badge>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      {emp.joiningDate
                        ? format(new Date(emp.joiningDate), "MMM d, yyyy")
                        : "—"}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
