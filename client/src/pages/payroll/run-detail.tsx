import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Tabs, TabsList, TabsTrigger, TabsContent,
} from "@/components/ui/tabs";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription,
} from "@/components/ui/sheet";
import { Progress } from "@/components/ui/progress";
import { DollarSign, Download, Mail, Loader2, CheckCircle, Clock, AlertTriangle, FileText, BarChart } from "lucide-react";
import { format } from "date-fns";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { useParams } from "wouter";

export default function RunDetailPage() {
  const { id } = useParams();
  const { toast } = useToast();
  const [activePayslip, setActivePayslip] = useState<any>(null);
  const [progress, setProgress] = useState<number | null>(null);

  const { data: run, isLoading: runLoading } = useQuery<any>({
    queryKey: [`/api/payroll/runs/${id}`],
  });

  const { data: payslips = [], isLoading: payslipsLoading } = useQuery<any[]>({
    queryKey: [`/api/payroll/runs/${id}/payslips`],
  });

  const lockMutation = useMutation({
    mutationFn: () => apiRequest("POST", `/api/payroll/runs/${id}/lock`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/payroll/runs/${id}`] });
      toast({ title: "Run locked and ready for processing" });
    },
  });

  const processMutation = useMutation({
    mutationFn: () => apiRequest("POST", `/api/payroll/runs/${id}/process`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/payroll/runs/${id}`] });
      toast({ title: "Payroll processing started" });
      setProgress(0);
      // Simulating progress for now
      const interval = setInterval(() => {
        setProgress(p => {
          if (p === null || p >= 100) {
            clearInterval(interval);
            return 100;
          }
          return p + 10;
        });
      }, 500);
    },
  });

  if (runLoading) return <div className="p-6"><Skeleton className="h-10 w-48 mb-6" /><Skeleton className="h-64 w-full" /></div>;
  if (!run) return <div className="p-6 text-center mt-20"><h2 className="text-2xl font-bold">Payroll Run Not Found</h2></div>;

  return (
    <div className="p-6">
      <PageHeader
        title={`${format(new Date(run.year, run.month - 1, 1), "MMMM yyyy")} Run`}
        description={`Status: ${run.status}`}
      >
        <div className="flex gap-2">
          {run.status === 'draft' && (
            <Button onClick={() => lockMutation.mutate()} disabled={lockMutation.isPending}>
              {lockMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Lock Attendance
            </Button>
          )}
          {run.status === 'locked' && (
            <Button onClick={() => processMutation.mutate()} disabled={processMutation.isPending}>
              {processMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Process Payroll
            </Button>
          )}
          {run.status === 'processed' && (
            <Button variant="outline" className="text-green-600 border-green-600 hover:bg-green-50">
              <CheckCircle className="w-4 h-4 mr-2" /> Approve Run
            </Button>
          )}
        </div>
      </PageHeader>

      {progress !== null && progress < 100 && (
        <Card className="mb-6 border-blue-200 bg-blue-50">
          <CardContent className="pt-6">
            <div className="flex justify-between mb-2">
              <span className="text-sm font-medium">Processing Payroll...</span>
              <span className="text-sm font-medium">{progress}%</span>
            </div>
            <Progress value={progress} className="h-2" />
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="summary" className="space-y-4">
        <TabsList>
          <TabsTrigger value="summary">Summary</TabsTrigger>
          <TabsTrigger value="payslips">Employee Payslips</TabsTrigger>
          <TabsTrigger value="actions">Actions</TabsTrigger>
          <TabsTrigger value="compliance">Compliance</TabsTrigger>
        </TabsList>

        <TabsContent value="summary">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Total Employees</CardTitle></CardHeader>
              <CardContent><div className="text-2xl font-bold">{run.totalEmployees || 0}</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Total Gross</CardTitle></CardHeader>
              <CardContent><div className="text-2xl font-bold">₹{Number(run.totalGross || 0).toLocaleString()}</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Total Net Pay</CardTitle></CardHeader>
              <CardContent><div className="text-2xl font-bold">₹{Number(run.totalNet || 0).toLocaleString()}</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Total TDS</CardTitle></CardHeader>
              <CardContent><div className="text-2xl font-bold">₹{Number(run.totalTds || 0).toLocaleString()}</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Total Employer PF</CardTitle></CardHeader>
              <CardContent><div className="text-2xl font-bold">₹{Number(run.totalEmployerPf || 0).toLocaleString()}</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Total Cost to Company</CardTitle></CardHeader>
              <CardContent><div className="text-2xl font-bold">₹{Number(run.totalCostToCompany || 0).toLocaleString()}</div></CardContent>
            </Card>
          </div>
          <Card className="h-64 flex items-center justify-center">
            <BarChart className="w-10 h-10 text-muted-foreground opacity-20 mr-2" />
            <span className="text-muted-foreground">Earnings vs Deductions Breakdown (Chart)</span>
          </Card>
        </TabsContent>

        <TabsContent value="payslips">
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Paid Days</TableHead>
                  <TableHead>Gross</TableHead>
                  <TableHead>Deductions</TableHead>
                  <TableHead>Net</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payslipsLoading ? (
                  [...Array(5)].map((_, i) => (
                    <TableRow key={i}>
                      {[...Array(7)].map((__, j) => <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>)}
                    </TableRow>
                  ))
                ) : payslips.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                      No payslips generated for this run
                    </TableCell>
                  </TableRow>
                ) : payslips.map((p: any) => (
                  <TableRow key={p.id} className="cursor-pointer" onClick={() => setActivePayslip(p)}>
                    <TableCell className="font-medium">{p.employeeName || `Employee #${p.employeeId}`}</TableCell>
                    <TableCell>{p.paidDays || run.workingDays}</TableCell>
                    <TableCell>₹{Number(p.grossSalary || 0).toLocaleString()}</TableCell>
                    <TableCell className="text-red-500">₹{Number(p.totalDeductions || 0).toLocaleString()}</TableCell>
                    <TableCell className="text-green-600 font-bold">₹{Number(p.netSalary || 0).toLocaleString()}</TableCell>
                    <TableCell><Badge variant="outline" className="capitalize">{p.status || 'pending'}</Badge></TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm">View</Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        <TabsContent value="actions">
          <Card>
            <CardHeader><CardTitle>Admin Actions</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => toast({ title: "Recalculating..." })}>
                  <Loader2 className="w-4 h-4 mr-2" /> Recalculate All
                </Button>
                <Button variant="destructive" onClick={() => toast({ title: "Cancelled" })}>
                   Cancel Run
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="compliance">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="flex flex-col items-center justify-center p-6 text-center">
              <Download className="w-8 h-8 mb-4 text-blue-500" />
              <h3 className="font-bold">Bank Transfer</h3>
              <p className="text-xs text-muted-foreground mb-4">NEFT/IMPS Bulk CSV</p>
              <Button size="sm" variant="outline" className="w-full">Download</Button>
            </Card>
            <Card className="flex flex-col items-center justify-center p-6 text-center">
              <FileText className="w-8 h-8 mb-4 text-blue-500" />
              <h3 className="font-bold">PF ECR</h3>
              <p className="text-xs text-muted-foreground mb-4">Provident Fund File</p>
              <Button size="sm" variant="outline" className="w-full">Download</Button>
            </Card>
            <Card className="flex flex-col items-center justify-center p-6 text-center">
              <FileText className="w-8 h-8 mb-4 text-blue-500" />
              <h3 className="font-bold">ESI Challan</h3>
              <p className="text-xs text-muted-foreground mb-4">ESIC Contribution File</p>
              <Button size="sm" variant="outline" className="w-full">Download</Button>
            </Card>
            <Card className="flex flex-col items-center justify-center p-6 text-center">
              <FileText className="w-8 h-8 mb-4 text-blue-500" />
              <h3 className="font-bold">PT Challan</h3>
              <p className="text-xs text-muted-foreground mb-4">Professional Tax Report</p>
              <Button size="sm" variant="outline" className="w-full">Download</Button>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      <Sheet open={!!activePayslip} onOpenChange={() => setActivePayslip(null)}>
        <SheetContent className="sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>Payslip Detail</SheetTitle>
            <SheetDescription>
              {activePayslip?.employeeName} - {format(new Date(run.year, run.month - 1, 1), "MMMM yyyy")}
            </SheetDescription>
          </SheetHeader>
          <div className="mt-6 space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div><p className="text-sm text-muted-foreground">Paid Days</p><p className="font-medium">{activePayslip?.paidDays}</p></div>
              <div><p className="text-sm text-muted-foreground">LWP Days</p><p className="font-medium">{activePayslip?.lopDays || 0}</p></div>
            </div>
            <div className="border-t pt-4">
              <h4 className="font-bold mb-2">Earnings</h4>
              <div className="space-y-2">
                <div className="flex justify-between"><span className="text-sm">Basic</span><span>₹{Number(activePayslip?.basicAmount || 0).toLocaleString()}</span></div>
                <div className="flex justify-between font-bold border-t pt-2"><span>Total Earnings (Gross)</span><span>₹{Number(activePayslip?.grossSalary || 0).toLocaleString()}</span></div>
              </div>
            </div>
            <div className="border-t pt-4">
              <h4 className="font-bold mb-2 text-red-500">Deductions</h4>
              <div className="space-y-2">
                <div className="flex justify-between"><span className="text-sm">PF (Employee)</span><span>₹{Number(activePayslip?.pfEmployeeAmount || 0).toLocaleString()}</span></div>
                <div className="flex justify-between font-bold border-t pt-2 text-red-500"><span>Total Deductions</span><span>₹{Number(activePayslip?.totalDeductions || 0).toLocaleString()}</span></div>
              </div>
            </div>
            <div className="bg-green-50 p-4 rounded-lg flex justify-between items-center">
              <span className="font-bold text-green-700">NET PAYOUT</span>
              <span className="text-2xl font-bold text-green-700">₹{Number(activePayslip?.netSalary || 0).toLocaleString()}</span>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1"><Download className="w-4 h-4 mr-2" /> PDF</Button>
              <Button className="flex-1"><Mail className="w-4 h-4 mr-2" /> Email</Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
