import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, ResponsiveContainer, PieChart, Pie, Cell,
} from "recharts";
import { ArrowLeft, Users, TrendingDown, DollarSign, Briefcase, UserCheck, UserX, BarChart2 } from "lucide-react";

const COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899"];
const STAGE_COLORS: Record<string, string> = {
  applied: "#3b82f6",
  screening: "#f59e0b",
  interview: "#8b5cf6",
  offer: "#10b981",
  hired: "#22c55e",
  rejected: "#ef4444",
};

function StatCard({ title, value, sub, icon: Icon, color = "blue" }: { title: string; value: string | number; sub?: string; icon: any; color?: string }) {
  const colorMap: Record<string, string> = {
    blue: "text-blue-600 bg-blue-50",
    green: "text-green-600 bg-green-50",
    red: "text-red-600 bg-red-50",
    amber: "text-amber-600 bg-amber-50",
    purple: "text-purple-600 bg-purple-50",
  };
  return (
    <Card>
      <CardContent className="p-5 flex items-center gap-4">
        <div className={`p-3 rounded-xl ${colorMap[color] || colorMap.blue}`}>
          <Icon className="w-5 h-5" />
        </div>
        <div>
          <p className="text-sm text-muted-foreground">{title}</p>
          <p className="text-2xl font-bold">{value}</p>
          {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
        </div>
      </CardContent>
    </Card>
  );
}

function LoadingSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-8 w-48" />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24" />)}
      </div>
      <Skeleton className="h-80" />
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <Card>
      <CardContent className="p-12 flex flex-col items-center gap-3 text-center">
        <BarChart2 className="w-10 h-10 text-muted-foreground/50" />
        <p className="text-muted-foreground">{message}</p>
      </CardContent>
    </Card>
  );
}

function PayrollTrendsView() {
  const { data, isLoading } = useQuery({
    queryKey: ["/api/analytics/payroll-trends"],
    queryFn: async () => {
      const res = await fetch("/api/analytics/payroll-trends");
      if (!res.ok) throw new Error("Failed to fetch payroll trends");
      return res.json();
    },
  });

  if (isLoading) return <LoadingSkeleton />;

  const monthly: any[] = Array.isArray(data?.monthly) ? data.monthly : [];
  const byDepartment: any[] = Array.isArray(data?.byDepartment) ? data.byDepartment : [];
  const summary = data?.summary || {};

  const fmt = (v: number) =>
    v >= 1_000_000
      ? `$${(v / 1_000_000).toFixed(1)}M`
      : v >= 1_000
      ? `$${(v / 1_000).toFixed(0)}K`
      : `$${v.toFixed(0)}`;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Payroll Trends</h2>
        <p className="text-muted-foreground">Monthly payroll expenses and department-wise cost breakdown</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard title="Latest Month" value={summary.latestMonth || "—"} icon={DollarSign} color="blue" />
        <StatCard title="Latest Net Pay" value={fmt(summary.latestNet || 0)} icon={DollarSign} color="green" sub="Most recent payroll run" />
        <StatCard title="Total Gross (All Runs)" value={fmt(summary.totalGross || 0)} icon={BarChart2} color="amber" sub={`${summary.runCount || 0} runs`} />
        <StatCard title="Total Deductions" value={fmt(summary.totalDeductions || 0)} icon={TrendingDown} color="red" />
      </div>

      {monthly.length > 0 ? (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Monthly Payroll — Gross vs Net vs Deductions</CardTitle>
              <CardDescription>Stacked view of gross pay, deductions, and net pay per payroll run</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={340}>
                <BarChart data={monthly} barCategoryGap="30%">
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis tickFormatter={fmt} tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(v: any) => fmt(Number(v))} />
                  <Legend />
                  <Bar dataKey="gross" name="Gross Pay" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="deductions" name="Deductions" fill="#ef4444" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="net" name="Net Pay" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Net Pay Trend</CardTitle>
              <CardDescription>Net payroll disbursement over time</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={monthly}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis tickFormatter={fmt} tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(v: any) => fmt(Number(v))} />
                  <Line type="monotone" dataKey="net" stroke="#10b981" strokeWidth={2.5} dot={{ r: 4, fill: "#10b981" }} name="Net Pay" />
                  <Line type="monotone" dataKey="gross" stroke="#3b82f6" strokeWidth={2} strokeDasharray="5 5" dot={false} name="Gross Pay" />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <div className="grid md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Employees per Run</CardTitle>
                <CardDescription>Headcount covered in each payroll run</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={monthly}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="employees" name="Employees" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Run Status</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 pt-2">
                {monthly.map((r: any, i: number) => (
                  <div key={i} className="flex items-center justify-between p-2.5 rounded-lg bg-muted/50 text-sm">
                    <span className="font-medium">{r.month}</span>
                    <div className="flex items-center gap-3">
                      <span className="text-muted-foreground">{fmt(r.net)} net</span>
                      <Badge variant={r.status === "approved" ? "default" : r.status === "processed" ? "secondary" : "outline"}>
                        {r.status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </>
      ) : (
        <EmptyState message="No payroll runs found. Process your first payroll run to see trends here." />
      )}

      {byDepartment.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Monthly Cost by Department</CardTitle>
            <CardDescription>Estimated monthly payroll cost based on employee CTC (annual ÷ 12)</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-2 gap-6">
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={byDepartment} layout="vertical" barCategoryGap="30%">
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" tickFormatter={fmt} tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 12 }} width={110} />
                  <Tooltip formatter={(v: any) => fmt(Number(v))} />
                  <Bar dataKey="cost" name="Monthly Cost" radius={[0, 4, 4, 0]}>
                    {byDepartment.map((_: any, i: number) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie data={byDepartment} dataKey="cost" nameKey="name" cx="50%" cy="50%" outerRadius={100} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false}>
                    {byDepartment.map((_: any, i: number) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v: any) => fmt(Number(v))} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function RecruitmentFunnelView() {
  const { data, isLoading } = useQuery({
    queryKey: ["/api/analytics/recruitment-funnel"],
    queryFn: async () => {
      const res = await fetch("/api/analytics/recruitment-funnel");
      if (!res.ok) throw new Error("Failed to fetch recruitment funnel");
      return res.json();
    },
  });

  if (isLoading) return <LoadingSkeleton />;

  const funnel: any[] = Array.isArray(data?.funnel) ? data.funnel : [];
  const activeFunnel = funnel.filter(f => f.stage !== "rejected");
  const totalCandidates = data?.totalCandidates || 0;
  const totalHired = data?.totalHired || 0;
  const totalRejected = data?.totalRejected || 0;
  const conversionRate = data?.conversionRate || "0";
  const openJobs = data?.openJobs || 0;

  const activeStages = funnel.filter(f => !["rejected"].includes(f.stage) && f.count > 0);
  const prevCounts: number[] = [];
  const funnelWithConversion = activeFunnel.map((f, i) => {
    const prev = i > 0 ? activeFunnel[i - 1].count : null;
    const rate = prev && prev > 0 ? ((f.count / prev) * 100).toFixed(0) : null;
    return { ...f, conversionFromPrev: rate };
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Recruitment Funnel</h2>
        <p className="text-muted-foreground">Hiring pipeline stages and candidate conversion insights</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard title="Total Candidates" value={totalCandidates} icon={Users} color="blue" />
        <StatCard title="Hired" value={totalHired} icon={UserCheck} color="green" sub={`${conversionRate}% conversion`} />
        <StatCard title="Rejected" value={totalRejected} icon={UserX} color="red" />
        <StatCard title="Open Positions" value={openJobs} icon={Briefcase} color="amber" />
      </div>

      {totalCandidates > 0 ? (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Pipeline Stage Distribution</CardTitle>
              <CardDescription>Number of candidates currently at each stage of hiring</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={320}>
                <BarChart data={funnel} barCategoryGap="40%">
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 13 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Candidates" radius={[6, 6, 0, 0]}>
                    {funnel.map((f: any) => (
                      <Cell key={f.stage} fill={STAGE_COLORS[f.stage] || "#94a3b8"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <div className="grid md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Active Hiring Funnel</CardTitle>
                <CardDescription>Drop-off rate between each active stage (excluding Rejected)</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 pt-1">
                {funnelWithConversion.map((stage: any, i: number) => {
                  const maxCount = Math.max(...activeFunnel.map(f => f.count), 1);
                  const pct = (stage.count / maxCount) * 100;
                  return (
                    <div key={stage.stage} className="space-y-1">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ background: STAGE_COLORS[stage.stage] || "#94a3b8" }} />
                          {stage.label}
                        </span>
                        <div className="flex items-center gap-3">
                          {stage.conversionFromPrev && (
                            <span className="text-muted-foreground text-xs">{stage.conversionFromPrev}% from prev</span>
                          )}
                          <Badge variant="outline">{stage.count}</Badge>
                        </div>
                      </div>
                      <div className="h-2 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${pct}%`, background: STAGE_COLORS[stage.stage] || "#94a3b8" }}
                        />
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Stage Overview</CardTitle>
                <CardDescription>All stages including rejections</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={260}>
                  <PieChart>
                    <Pie
                      data={funnel.filter(f => f.count > 0)}
                      dataKey="count"
                      nameKey="label"
                      cx="50%"
                      cy="50%"
                      outerRadius={95}
                      label={({ label, percent }) => `${label} ${(percent * 100).toFixed(0)}%`}
                      labelLine={false}
                    >
                      {funnel.filter(f => f.count > 0).map((f: any) => (
                        <Cell key={f.stage} fill={STAGE_COLORS[f.stage] || "#94a3b8"} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Key Recruitment Metrics</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <div className="p-4 bg-muted/50 rounded-xl">
                  <p className="text-sm text-muted-foreground">Overall Conversion Rate</p>
                  <p className="text-3xl font-bold text-green-600">{conversionRate}%</p>
                  <p className="text-xs text-muted-foreground mt-1">Applied → Hired</p>
                </div>
                <div className="p-4 bg-muted/50 rounded-xl">
                  <p className="text-sm text-muted-foreground">Rejection Rate</p>
                  <p className="text-3xl font-bold text-red-500">
                    {totalCandidates > 0 ? ((totalRejected / totalCandidates) * 100).toFixed(1) : 0}%
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">of all candidates</p>
                </div>
                <div className="p-4 bg-muted/50 rounded-xl">
                  <p className="text-sm text-muted-foreground">In Active Pipeline</p>
                  <p className="text-3xl font-bold text-blue-600">
                    {totalCandidates - totalHired - totalRejected}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">not yet hired or rejected</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </>
      ) : (
        <EmptyState message="No candidates found. Add candidates through the Recruitment module to see funnel data here." />
      )}
    </div>
  );
}

function HeadcountView() {
  const { data: analyticsData = {} as any, isLoading } = useQuery({
    queryKey: ["/api/analytics"],
    queryFn: async () => { const r = await fetch("/api/analytics"); return r.json(); },
  });
  const headcountData: any[] = analyticsData.headcountByMonth || [];

  if (isLoading) return <LoadingSkeleton />;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Headcount Trends</h2>
        <p className="text-muted-foreground">Employee count over the last 6 months</p>
      </div>
      {headcountData.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Total Headcount by Month</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={380}>
              <LineChart data={headcountData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="count" stroke="#3b82f6" strokeWidth={2.5} dot={{ r: 5, fill: "#3b82f6" }} name="Total Headcount" />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      ) : (
        <EmptyState message="No headcount data available." />
      )}
    </div>
  );
}

function AttritionView() {
  const { data: analyticsData = {} as any, isLoading } = useQuery({
    queryKey: ["/api/analytics"],
    queryFn: async () => { const r = await fetch("/api/analytics"); return r.json(); },
  });
  const attritionData: any[] = analyticsData.attritionByMonth || [];

  if (isLoading) return <LoadingSkeleton />;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Attrition Analysis</h2>
        <p className="text-muted-foreground">Employee turnover and exit trends</p>
      </div>
      {attritionData.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Attrition Rate Over Time</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={380}>
              <LineChart data={attritionData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="attrition" stroke="#ef4444" strokeWidth={2.5} dot={{ r: 5, fill: "#ef4444" }} name="Exits" />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      ) : (
        <EmptyState message="No attrition data available." />
      )}
    </div>
  );
}

export default function AnalyticsDetailedPage() {
  const [location, setLocation] = useLocation();
  const view = location.split("/").pop();

  return (
    <div className="p-6 max-w-[1400px] space-y-6">
      <Button variant="ghost" size="sm" onClick={() => setLocation("/analytics")} className="gap-2 -ml-2">
        <ArrowLeft className="w-4 h-4" /> Back to Analytics
      </Button>
      {view === "headcount" && <HeadcountView />}
      {view === "attrition" && <AttritionView />}
      {view === "payroll-trends" && <PayrollTrendsView />}
      {view === "recruitment-funnel" && <RecruitmentFunnelView />}
    </div>
  );
}
