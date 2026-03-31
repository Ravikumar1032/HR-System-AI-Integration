import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useParams, Link } from "wouter";
import { authFetch } from "@/lib/queryClient";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Edit, ArrowLeft, Mail, Phone, Calendar, Sparkles, Loader2, RefreshCw, Bot, AlertCircle, Lightbulb, CheckCircle2, TrendingUp, Download, Eye } from "lucide-react";
import { format } from "date-fns";
import type { Employee } from "@shared/schema";

type EmployeeDetail = Employee & {
  departmentName?: string | null;
  designationTitle?: string | null;
  managerName?: string | null;
  department?: { id: number; name: string } | null;
  designation?: { id: number; title: string } | null;
  manager?: Employee | null;
};

interface AiOverview {
  summary: string;
  strengths: string[];
  insights: string;
  recommendations: string;
}

const statusColors: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  active: "default",
  probation: "secondary",
  notice_period: "outline",
  exited: "destructive",
};

function InfoRow({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-sm font-medium">{value || "—"}</span>
    </div>
  );
}

function AiOverviewTab({ empId }: { empId: number }) {
  const [triggered, setTriggered] = useState(false);

  const { data, isLoading, error, refetch } = useQuery<{ success: boolean; data: AiOverview; error?: string }>({
    queryKey: ["/api/ai/employee-overview", empId],
    queryFn: () => authFetch(`/api/ai/employee-overview/${empId}`),
    enabled: triggered,
    retry: false,
  });

  const aiData = data?.data;
  const apiError = data?.error || (error as Error)?.message;
  const isNotConfigured = apiError?.includes("API key not configured");
  const isQuotaError = apiError?.includes("quota") || apiError?.includes("exceeded");

  if (!triggered) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
            <Bot className="w-7 h-7 text-primary" />
          </div>
          <h3 className="font-semibold text-base mb-1">Employee AI Overview</h3>
          <p className="text-sm text-muted-foreground mb-5 max-w-sm mx-auto">
            Generate an AI-powered professional summary, key strengths, and HR insights for this employee.
          </p>
          <Button onClick={() => setTriggered(true)} data-testid="button-generate-ai-overview">
            <Sparkles className="w-4 h-4 mr-2" />Generate AI Overview
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6 space-y-4">
          <div className="flex items-center gap-3 mb-4">
            <Loader2 className="w-5 h-5 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">Generating AI overview, please wait...</p>
          </div>
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-4 w-4/6" />
        </CardContent>
      </Card>
    );
  }

  if (apiError) {
    return (
      <Card>
        <CardContent className="p-6">
          <Alert variant={isNotConfigured || isQuotaError ? "default" : "destructive"}>
            <AlertCircle className="w-4 h-4" />
            <AlertDescription>
              {isNotConfigured ? (
                <>
                  {apiError}{" "}
                  <Link href="/ai-settings" className="underline font-medium text-primary">Go to AI Settings →</Link>
                </>
              ) : isQuotaError ? (
                <>
                  API quota exceeded. Please use a fresh Gemini API key with available quota.{" "}
                  <Link href="/ai-settings" className="underline font-medium text-primary">Update key in AI Settings →</Link>
                </>
              ) : apiError}
            </AlertDescription>
          </Alert>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => refetch()}>
            <RefreshCw className="w-4 h-4 mr-2" />Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (!aiData) return null;

  return (
    <div className="space-y-4">
      {/* Summary */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Bot className="w-4 h-4 text-primary" />
            AI Summary
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground leading-relaxed">{aiData.summary}</p>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Strengths */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-green-600" />
              Key Strengths
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {(aiData.strengths ?? []).map((s, i) => (
                <li key={i} className="flex items-start gap-2 text-sm">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-500 mt-1.5 shrink-0" />
                  {s}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        {/* Insights */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-blue-600" />
              HR Insights
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground leading-relaxed">{aiData.insights}</p>
          </CardContent>
        </Card>
      </div>

      {/* Recommendations */}
      <Card className="border-amber-200 bg-amber-50/50 dark:bg-amber-950/10">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Lightbulb className="w-4 h-4 text-amber-600" />
            Recommendations
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground leading-relaxed">{aiData.recommendations}</p>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button variant="ghost" size="sm" onClick={() => refetch()} data-testid="button-refresh-ai-overview">
          <RefreshCw className="w-3.5 h-3.5 mr-1" />Regenerate
        </Button>
      </div>
    </div>
  );
}

export default function EmployeeView() {
  const params = useParams<{ id: string }>();
  const { data: emp, isLoading } = useQuery<EmployeeDetail>({
    queryKey: ["/api/employees", parseInt(params.id)],
    queryFn: () => authFetch(`/api/employees/${params.id}`),
  });

  if (isLoading) {
    return (
      <div className="p-6 space-y-4">
        <Skeleton className="h-8 w-48" />
        <div className="flex items-center gap-4">
          <Skeleton className="w-20 h-20 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-4 w-24" />
          </div>
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!emp) return <div className="p-6">Employee not found</div>;

  const generatePayrollPDF = () => {
    const html = String.raw`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Payroll - ${emp.firstName} ${emp.lastName}</title>
        <style>
          body { font-family: Arial, sans-serif; margin: 20px; color: #333; }
          .header { border-bottom: 2px solid #3b82f6; padding-bottom: 10px; margin-bottom: 20px; }
          .employee-info { margin-bottom: 20px; }
          .info-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #eee; }
          .section { margin-bottom: 30px; }
          .section-title { font-weight: bold; font-size: 14px; background: #f5f5f5; padding: 8px; margin-bottom: 10px; }
          .amount { text-align: right; }
          .total { font-weight: bold; background: #f0f0f0; padding: 10px; margin-top: 10px; }
          .footer { margin-top: 40px; font-size: 12px; color: #666; }
        </style>
      </head>
      <body>
        <div class="header">
          <h2>PAYROLL STATEMENT</h2>
          <p style="margin: 5px 0;">HRNexus Payroll System</p>
        </div>
        
        <div class="employee-info">
          <div class="info-row">
            <span>Employee Name:</span>
            <span>${emp.firstName} ${emp.lastName}</span>
          </div>
          <div class="info-row">
            <span>Employee ID:</span>
            <span>${emp.empId}</span>
          </div>
          <div class="info-row">
            <span>Department:</span>
            <span>${emp.departmentName || "N/A"}</span>
          </div>
          <div class="info-row">
            <span>Designation:</span>
            <span>${emp.designationTitle || "N/A"}</span>
          </div>
          <div class="info-row">
            <span>Annual CTC:</span>
            <span className="amount">₹${emp.ctc ? parseFloat(emp.ctc).toLocaleString("en-IN") : "0"}</span>
          </div>
        </div>

        <div class="section">
          <div class="section-title">EARNINGS</div>
          <div class="info-row">
            <span>Basic Salary</span>
            <span class="amount">₹${emp.ctc ? (parseInt(emp.ctc) * 0.6).toLocaleString("en-IN") : "0"}</span>
          </div>
          <div class="info-row">
            <span>House Rent Allowance (40%)</span>
            <span class="amount">₹${emp.ctc ? (parseInt(emp.ctc) * 0.24).toLocaleString("en-IN") : "0"}</span>
          </div>
          <div class="info-row">
            <span>Other Allowances</span>
            <span class="amount">₹${emp.ctc ? (parseInt(emp.ctc) * 0.16).toLocaleString("en-IN") : "0"}</span>
          </div>
        </div>

        <div class="section">
          <div class="section-title">DEDUCTIONS</div>
          <div class="info-row">
            <span>PF Contribution (12%)</span>
            <span class="amount">-₹${emp.ctc ? (parseInt(emp.ctc) * 0.12).toLocaleString("en-IN") : "0"}</span>
          </div>
          <div class="info-row">
            <span>Professional Tax</span>
            <span class="amount">-₹2,500</span>
          </div>
        </div>

        <div class="total">
          <div class="info-row">
            <span>Net Salary (Monthly Avg)</span>
            <span class="amount">₹${emp.ctc ? (parseInt(emp.ctc) / 12).toLocaleString("en-IN") : "0"}</span>
          </div>
        </div>

        <div class="footer">
          <p>Generated on: ${new Date().toLocaleDateString()}</p>
          <p>This is a system-generated document. For official records, please contact HR.</p>
        </div>
      </body>
      </html>
    `;
    
    const blob = new Blob([html], { type: "text/html" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `payroll_${emp.empId}_${new Date().toISOString().split('T')[0]}.html`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div className="p-6 max-w-5xl">
      <PageHeader title="Employee Profile" description={emp.empId}>
        <Button variant="outline" size="sm" asChild>
          <Link href="/employees"><ArrowLeft className="w-4 h-4 mr-2" />Back</Link>
        </Button>
        <Button variant="outline" size="sm" onClick={generatePayrollPDF}>
          <Download className="w-4 h-4 mr-2" />Payroll
        </Button>
        <Button size="sm" asChild>
          <Link href={`/employees/${emp.id}/edit`}>
            <Edit className="w-4 h-4 mr-2" />Edit
          </Link>
        </Button>
      </PageHeader>

      {/* Profile Header */}
      <Card className="mb-6">
        <CardContent className="p-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
            <Avatar className="w-20 h-20">
              <AvatarFallback className="text-2xl font-bold bg-primary/10 text-primary">
                {emp?.firstName?.[0]}{emp?.lastName?.[0]}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <h2 className="text-xl font-bold">{emp?.firstName} {emp?.lastName}</h2>
                <Badge variant={statusColors[emp?.status || "active"]} className="capitalize">
                  {emp?.status?.replace("_", " ") || "Active"}
                </Badge>
              </div>
              <p className="text-muted-foreground text-sm">
                {emp.designationTitle ?? "No designation"} &middot; {emp.departmentName ?? "No department"}
              </p>
              <div className="flex flex-wrap gap-4 mt-3 text-sm text-muted-foreground">
                <span className="flex items-center gap-1.5"><Mail className="w-3.5 h-3.5" />{emp.email}</span>
                {emp.phone && <span className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5" />{emp.phone}</span>}
                {emp.joiningDate && (
                  <span className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    Joined {format(new Date(emp.joiningDate), "MMMM d, yyyy")}
                  </span>
                )}
              </div>
            </div>
            <div className="text-right flex-shrink-0">
              <code className="text-sm bg-muted px-2 py-1 rounded font-mono block mb-2">{emp.empId}</code>
              {emp.ctc && (
                <p className="text-sm font-semibold">₹{Number(emp.ctc).toLocaleString()}/yr</p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="personal">
        <TabsList className="mb-4">
          <TabsTrigger value="personal">Personal</TabsTrigger>
          <TabsTrigger value="professional">Professional</TabsTrigger>
          <TabsTrigger value="financial">Financial</TabsTrigger>
          <TabsTrigger value="emergency">Emergency</TabsTrigger>
          <TabsTrigger value="ai-overview" data-testid="tab-ai-overview" className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />AI Overview
          </TabsTrigger>
        </TabsList>

        <TabsContent value="personal">
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base">Personal Details</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-2 md:grid-cols-3 gap-6">
              <InfoRow label="First Name" value={emp.firstName} />
              <InfoRow label="Last Name" value={emp.lastName} />
              <InfoRow label="Email" value={emp.email} />
              <InfoRow label="Phone" value={emp.phone} />
              <InfoRow label="Gender" value={emp.gender} />
              <InfoRow label="Date of Birth" value={emp.dob ? format(new Date(emp.dob), "MMM d, yyyy") : undefined} />
              <InfoRow label="Blood Group" value={emp.bloodGroup} />
              <InfoRow label="PAN Number" value={emp.panNumber} />
              <InfoRow label="Aadhaar" value={emp.aadhaarNumber ? "••••••••••••" : undefined} />
              <div className="col-span-2 md:col-span-3">
                <InfoRow label="Address" value={[emp.city, emp.state, emp.nationality].filter(Boolean).join(", ")} />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="professional">
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base">Professional Details</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-2 md:grid-cols-3 gap-6">
              <InfoRow label="Employee ID" value={emp.empId} />
              <InfoRow label="Department" value={emp.departmentName} />
              <InfoRow label="Designation" value={emp.designationTitle} />
              <InfoRow label="Reporting Manager" value={emp.managerName} />
              <InfoRow label="Joining Date" value={emp.joiningDate ? format(new Date(emp.joiningDate), "MMM d, yyyy") : undefined} />
              <InfoRow label="Status" value={emp.status?.replace("_", " ")} />
              {emp.confirmationDate && (
                <InfoRow label="Confirmation Date" value={format(new Date(emp.confirmationDate), "MMM d, yyyy")} />
              )}
              {emp.exitDate && (
                <InfoRow label="Exit Date" value={format(new Date(emp.exitDate), "MMM d, yyyy")} />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="financial">
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base">Financial Details</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-2 md:grid-cols-3 gap-6">
              <InfoRow label="CTC (Annual)" value={emp.ctc ? `₹${Number(emp.ctc).toLocaleString()}` : undefined} />
              <InfoRow label="Bank Account" value={emp.bankAccount ? "••••••••" + emp.bankAccount.slice(-4) : undefined} />
              <InfoRow label="IFSC Code" value={emp.bankIfsc} />
              <InfoRow label="PAN Number" value={emp.panNumber} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="emergency">
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base">Emergency Contact</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-2 gap-6">
              <InfoRow label="Emergency Contact Name" value={(emp.emergencyContact as any)?.name} />
              <InfoRow label="Emergency Contact Phone" value={(emp.emergencyContact as any)?.phone} />
              <InfoRow label="Relationship" value={(emp.emergencyContact as any)?.relationship} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="ai-overview">
          <AiOverviewTab empId={emp.id} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
