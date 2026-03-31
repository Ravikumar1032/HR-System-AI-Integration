import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line,
  PieChart, Pie, Cell, Legend,
} from "recharts";
import { Users, TrendingDown, UserPlus, Target, ArrowRight } from "lucide-react";

const COLORS = ["hsl(213, 94%, 55%)", "hsl(142, 71%, 45%)", "hsl(38, 92%, 50%)", "hsl(280, 65%, 60%)", "hsl(0, 84%, 60%)"];

interface AnalyticsData {
  headcountByMonth: { month: string; count: number }[];
  attritionByMonth: { month: string; attrition: number }[];
  genderDistribution: { name: string; value: number }[];
  departmentCost: { name: string; cost: number }[];
  leaveDistribution: { name: string; value: number }[];
  ageDistribution: { range: string; count: number }[];
}

export default function AnalyticsPage() {
  const [, setLocation] = useLocation();
  const { data, isLoading } = useQuery<AnalyticsData>({
    queryKey: ["/api/analytics"],
  });

  const avgAttrition = data?.attritionByMonth.reduce((sum, m) => sum + m.attrition, 0) ?? 0;
  const totalHC = data?.headcountByMonth[data.headcountByMonth.length - 1]?.count ?? 0;

  return (
    <div className="p-6 space-y-6 max-w-[1600px]">
      <PageHeader title="Analytics" description="Workforce insights and HR metrics" />
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="cursor-pointer hover:shadow-lg transition-shadow" onClick={() => setLocation("/analytics/headcount")}>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">Headcount <ArrowRight className="w-4 h-4" /></CardTitle>
          </CardHeader>
        </Card>
        <Card className="cursor-pointer hover:shadow-lg transition-shadow" onClick={() => setLocation("/analytics/attrition")}>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">Attrition <ArrowRight className="w-4 h-4" /></CardTitle>
          </CardHeader>
        </Card>
        <Card className="cursor-pointer hover:shadow-lg transition-shadow" onClick={() => setLocation("/analytics/payroll-trends")}>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">Payroll Trends <ArrowRight className="w-4 h-4" /></CardTitle>
          </CardHeader>
        </Card>
        <Card className="cursor-pointer hover:shadow-lg transition-shadow" onClick={() => setLocation("/analytics/recruitment-funnel")}>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">Recruitment <ArrowRight className="w-4 h-4" /></CardTitle>
          </CardHeader>
        </Card>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Current Headcount" value={totalHC} icon={Users} color="blue" isLoading={isLoading} />
        <StatCard title="Avg Attrition/Month" value={avgAttrition} icon={TrendingDown} color="red" isLoading={isLoading} />
        <StatCard
          title="Gender Ratio (F)"
          value={data ? `${Math.round((data.genderDistribution.find(g => g.name === "Female")?.value ?? 0) / totalHC * 100)}%` : "—"}
          icon={Users}
          color="purple"
          isLoading={isLoading}
        />
        <StatCard
          title="Departments"
          value={data?.departmentCost.length ?? 0}
          icon={Target}
          color="green"
          isLoading={isLoading}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Headcount Trend */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base font-semibold">Headcount Trend</CardTitle></CardHeader>
          <CardContent>
            {isLoading ? <Skeleton className="h-52" /> : (
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={data?.headcountByMonth ?? []}>
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid hsl(var(--border))", background: "hsl(var(--card))", color: "hsl(var(--foreground))" }} />
                  <Line type="monotone" dataKey="count" stroke={COLORS[0]} strokeWidth={2.5} dot={{ r: 4, fill: COLORS[0] }} name="Headcount" />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Attrition */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base font-semibold">Attrition Trend</CardTitle></CardHeader>
          <CardContent>
            {isLoading ? <Skeleton className="h-52" /> : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={data?.attritionByMonth ?? []}>
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid hsl(var(--border))", background: "hsl(var(--card))", color: "hsl(var(--foreground))" }} />
                  <Bar dataKey="attrition" fill={COLORS[4]} radius={[4, 4, 0, 0]} name="Exits" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Gender Distribution */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base font-semibold">Gender Distribution</CardTitle></CardHeader>
          <CardContent>
            {isLoading ? <Skeleton className="h-52" /> : (
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie data={data?.genderDistribution ?? []} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false}>
                    {(data?.genderDistribution ?? []).map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Legend />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid hsl(var(--border))", background: "hsl(var(--card))", color: "hsl(var(--foreground))" }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Department Cost */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base font-semibold">Department Payroll Cost</CardTitle></CardHeader>
          <CardContent>
            {isLoading ? <Skeleton className="h-52" /> : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={data?.departmentCost ?? []}>
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={v => `₹${(v/100000).toFixed(0)}L`} />
                  <Tooltip formatter={(v: number) => `₹${(v/100000).toFixed(2)}L`} contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid hsl(var(--border))", background: "hsl(var(--card))", color: "hsl(var(--foreground))" }} />
                  <Bar dataKey="cost" fill={COLORS[1]} radius={[4, 4, 0, 0]} name="Cost" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Leave Distribution */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base font-semibold">Leave Distribution by Type</CardTitle></CardHeader>
          <CardContent>
            {isLoading ? <Skeleton className="h-52" /> : (
              <div className="space-y-3 py-4">
                {(data?.leaveDistribution ?? []).map((item, i) => {
                  const total = data?.leaveDistribution.reduce((s, d) => s + d.value, 0) ?? 1;
                  const pct = Math.round((item.value / total) * 100);
                  return (
                    <div key={item.name} className="space-y-1">
                      <div className="flex justify-between text-sm">
                        <span>{item.name}</span>
                        <span className="text-muted-foreground">{item.value} ({pct}%)</span>
                      </div>
                      <div className="bg-muted h-2 rounded-full">
                        <div className="h-2 rounded-full" style={{ width: `${pct}%`, backgroundColor: COLORS[i % COLORS.length] }} />
                      </div>
                    </div>
                  );
                })}
                {(data?.leaveDistribution ?? []).length === 0 && <p className="text-sm text-muted-foreground text-center py-6">No leave data</p>}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Age Distribution */}
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base font-semibold">Age Distribution</CardTitle></CardHeader>
          <CardContent>
            {isLoading ? <Skeleton className="h-52" /> : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={data?.ageDistribution ?? []}>
                  <XAxis dataKey="range" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid hsl(var(--border))", background: "hsl(var(--card))", color: "hsl(var(--foreground))" }} />
                  <Bar dataKey="count" fill={COLORS[3]} radius={[4, 4, 0, 0]} name="Employees" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
