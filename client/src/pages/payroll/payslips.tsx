import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription,
} from "@/components/ui/sheet";
import { Download, FileText, Mail, Search, Printer, Calendar } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Payslip } from "@shared/schema";

type PayslipWithDetails = Payslip & { employeeName?: string; empId?: string; month?: number; year?: number; };

export default function PayslipsPage() {
  const [activePayslip, setActivePayslip] = useState<any>(null);

  const { data: payslips = [], isLoading } = useQuery<PayslipWithDetails[]>({
    queryKey: ["/api/payslips"],
  });

  return (
    <div className="p-6">
      <PageHeader title="Payslips" description="View and manage employee payslips">
         <div className="flex gap-2">
            <Button size="sm" variant="outline">
              <Download className="w-4 h-4 mr-2" /> Bulk Export
            </Button>
            <Button size="sm">
              <Mail className="w-4 h-4 mr-2" /> Email All
            </Button>
         </div>
      </PageHeader>

      <div className="flex gap-4 mb-6">
        <div className="flex-1 relative">
          <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
          <Input className="pl-9 h-10" placeholder="Search by name or employee ID..." />
        </div>
        <div className="w-48">
          <Select defaultValue="all">
            <SelectTrigger><SelectValue placeholder="All Months" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Months</SelectItem>
              <SelectItem value="02-2026">February 2026</SelectItem>
              <SelectItem value="01-2026">January 2026</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Period</TableHead>
                <TableHead>Gross</TableHead>
                <TableHead>Deductions</TableHead>
                <TableHead>Net Pay</TableHead>
                <TableHead>LOP Days</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                [...Array(5)].map((_, i) => <TableRow key={i}>{[...Array(8)].map((__, j) => <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>)}</TableRow>)
              ) : payslips.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-12">
                    <FileText className="w-10 h-10 mx-auto mb-2 opacity-30 text-muted-foreground" />
                    <p className="text-muted-foreground">No payslips generated</p>
                  </TableCell>
                </TableRow>
              ) : payslips.map((p) => (
                <TableRow key={p.id} className="cursor-pointer hover:bg-muted/50" onClick={() => setActivePayslip(p)}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Avatar className="w-8 h-8">
                        <AvatarFallback className="text-xs bg-primary/10 text-primary">
                          {(p.employeeName ?? "?").slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="text-sm font-medium">{p.employeeName ?? `Employee #${p.employeeId}`}</p>
                        <p className="text-[10px] text-muted-foreground">{p.empId}</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-xs">
                    {p.month && p.year ? format(new Date(p.year, p.month - 1, 1), "MMMM yyyy") : "—"}
                  </TableCell>
                  <TableCell className="text-sm">₹{Number(p.grossSalary).toLocaleString()}</TableCell>
                  <TableCell className="text-sm text-red-500">₹{Number(p.totalDeductions).toLocaleString()}</TableCell>
                  <TableCell className="font-bold text-green-600">₹{Number(p.netSalary).toLocaleString()}</TableCell>
                  <TableCell className="text-xs">{Number(p.lopDays) > 0 ? <Badge variant="destructive">{p.lopDays}</Badge> : "0"}</TableCell>
                  <TableCell><Badge variant={p.isEmailed ? "default" : "outline"} className="text-[10px]">{p.isEmailed ? "Emailed" : "Draft"}</Badge></TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm" onClick={(e) => {
                      e.stopPropagation();
                      setActivePayslip(p);
                    }}>View</Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Sheet open={!!activePayslip} onOpenChange={() => setActivePayslip(null)}>
        <SheetContent className="sm:max-w-2xl overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Payslip Breakdown</SheetTitle>
            <SheetDescription>
              {activePayslip?.employeeName} - {activePayslip?.month && activePayslip?.year ? format(new Date(activePayslip.year, activePayslip.month - 1, 1), "MMMM yyyy") : ""}
            </SheetDescription>
          </SheetHeader>

          <div className="mt-8 space-y-8">
             <div className="grid grid-cols-4 gap-4 bg-muted/30 p-4 rounded-xl border">
                <div className="text-center">
                   <p className="text-[10px] uppercase text-muted-foreground font-bold">Gross</p>
                   <p className="font-bold">₹{Number(activePayslip?.grossSalary || 0).toLocaleString()}</p>
                </div>
                <div className="text-center">
                   <p className="text-[10px] uppercase text-muted-foreground font-bold">Deductions</p>
                   <p className="font-bold text-red-500">₹{Number(activePayslip?.totalDeductions || 0).toLocaleString()}</p>
                </div>
                <div className="text-center col-span-2 bg-green-50 rounded-lg p-2 border border-green-100">
                   <p className="text-[10px] uppercase text-green-600 font-bold">Net Payout</p>
                   <p className="text-xl font-bold text-green-700">₹{Number(activePayslip?.netSalary || 0).toLocaleString()}</p>
                </div>
             </div>

             <div className="grid grid-cols-2 gap-8">
                <div className="space-y-4">
                   <h4 className="font-bold text-sm border-b pb-1">Earnings</h4>
                   <div className="space-y-2">
                      <div className="flex justify-between text-xs"><span>Basic</span><span>₹{Number(activePayslip?.basicAmount || 0).toLocaleString()}</span></div>
                      <div className="flex justify-between text-xs"><span>HRA</span><span>₹{Number(activePayslip?.hraAmount || 0).toLocaleString()}</span></div>
                      <div className="flex justify-between text-xs"><span>Special Allowance</span><span>₹{Number(activePayslip?.specialAllowanceAmount || 0).toLocaleString()}</span></div>
                   </div>
                </div>
                <div className="space-y-4">
                   <h4 className="font-bold text-sm border-b pb-1 text-red-500">Deductions</h4>
                   <div className="space-y-2">
                      <div className="flex justify-between text-xs"><span>PF (Employee)</span><span>₹{Number(activePayslip?.pfEmployeeAmount || 0).toLocaleString()}</span></div>
                      <div className="flex justify-between text-xs"><span>Professional Tax</span><span>₹{Number(activePayslip?.ptAmount || 0).toLocaleString()}</span></div>
                      <div className="flex justify-between text-xs"><span>TDS</span><span>₹{Number(activePayslip?.tdsThisMonth || 0).toLocaleString()}</span></div>
                   </div>
                </div>
             </div>

             <div className="space-y-4">
                <h4 className="font-bold text-sm border-b pb-1 text-muted-foreground">Employer Contributions</h4>
                <div className="grid grid-cols-2 gap-8">
                   <div className="flex justify-between text-xs"><span>Employer PF</span><span>₹{Number(activePayslip?.pfEmployerAmount || 0).toLocaleString()}</span></div>
                   <div className="flex justify-between text-xs font-bold border-t pt-1"><span>Total Employer Cost</span><span>₹{Number(activePayslip?.totalEmployerCost || 0).toLocaleString()}</span></div>
                </div>
             </div>

             <div className="grid grid-cols-3 gap-4 border-t pt-6">
                <Button variant="outline" className="w-full">
                   <Download className="w-4 h-4 mr-2" /> Download
                </Button>
                <Button variant="outline" className="w-full">
                   <Printer className="w-4 h-4 mr-2" /> Print
                </Button>
                <Button className="w-full">
                   <Mail className="w-4 h-4 mr-2" /> Send Email
                </Button>
             </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
