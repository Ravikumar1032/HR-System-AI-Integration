import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatCard } from "@/components/stat-card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Form, FormControl, FormField, FormItem, FormLabel,
} from "@/components/ui/form";
import { useForm } from "react-hook-form";
import { Clock, CheckCircle, XCircle, AlertCircle, Plus, Loader2, Download, FileText, Check, X } from "lucide-react";
import { format, startOfMonth, endOfMonth, parseISO } from "date-fns";
import { apiRequest, authFetch, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/use-auth";
import type { AttendanceRecord } from "@shared/schema";

const statusColors: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  present: "default",
  absent: "destructive",
  half_day: "secondary",
  late: "secondary",
  holiday: "outline",
  weekend: "outline",
};

type AttendanceWithEmployee = AttendanceRecord & {
  employeeName?: string;
  employeeId_str?: string;
  departmentName?: string;
  departmentId?: number;
};

export default function AttendancePage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [location, navigate] = useLocation();
  const currentTab = location.includes("/report") ? "report" : location.includes("/regularize") ? "regularize" : "live";

  const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [selectedDept, setSelectedDept] = useState<string>("all");
  const [markOpen, setMarkOpen] = useState(false);

  // Report filters
  const [reportStartDate, setReportStartDate] = useState(format(startOfMonth(new Date()), "yyyy-MM-dd"));
  const [reportEndDate, setReportEndDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [reportEmployeeId, setReportEmployeeId] = useState<string>("all");
  const [reportDeptId, setReportDeptId] = useState<string>("all");
  const [reportStatus, setReportStatus] = useState<string>("all");
  const [reportData, setReportData] = useState<AttendanceWithEmployee[]>([]);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);

  // Regularization
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const { data: departments = [] } = useQuery<{ id: number; name: string }[]>({
    queryKey: ["/api/departments"],
    queryFn: () => authFetch("/api/departments"),
  });

  const { data: records = [], isLoading } = useQuery<AttendanceWithEmployee[]>({
    queryKey: ["/api/attendance", date],
    queryFn: () => authFetch(`/api/attendance?date=${date}`),
  });

  const filteredRecords = useMemo(() => {
    if (selectedDept === "all") return records;
    return records.filter(r => r.departmentId?.toString() === selectedDept);
  }, [records, selectedDept]);

  const { data: summary } = useQuery<{
    present: number; absent: number; halfDay: number; late: number; total: number;
  }>({
    queryKey: ["/api/attendance/summary", date],
    queryFn: () => authFetch(`/api/attendance/summary?date=${date}`),
  });

  const markForm = useForm({
    defaultValues: { employeeId: "", date, status: "present", checkIn: "09:00", checkOut: "18:00" },
  });

  const markMutation = useMutation({
    mutationFn: async (data: Record<string, string>) => {
      const res = await apiRequest("POST", "/api/attendance/mark", {
        employeeId: parseInt(data.employeeId),
        date: data.date,
        status: data.status,
        checkIn: data.checkIn ? new Date(`${data.date}T${data.checkIn}:00`) : null,
        checkOut: data.checkOut ? new Date(`${data.date}T${data.checkOut}:00`) : null,
        isManual: true,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/attendance"] });
      queryClient.invalidateQueries({ queryKey: ["/api/attendance/summary"] });
      toast({ title: "Attendance marked" });
      setMarkOpen(false);
      markForm.reset();
    },
    onError: () => toast({ title: "Failed to mark attendance", variant: "destructive" }),
  });

  const { data: employees = [] } = useQuery<{ id: number; firstName: string; lastName: string; empId: string }[]>({
    queryKey: ["/api/employees/active"],
    queryFn: () => authFetch("/api/employees?status=active"),
  });

  const handleGenerateReport = async () => {
    setIsGeneratingReport(true);
    try {
      let url = `/api/attendance?startDate=${reportStartDate}&endDate=${reportEndDate}`;
      if (reportEmployeeId !== "all") url += `&employeeId=${reportEmployeeId}`;
      if (reportDeptId !== "all") url += `&departmentId=${reportDeptId}`;
      const data = await authFetch(url) as AttendanceWithEmployee[];
      
      let filtered = data;
      if (reportStatus !== "all") {
        filtered = data.filter((r: AttendanceWithEmployee) => r.status === reportStatus);
      }
      setReportData(filtered);
    } catch (e) {
      console.error(e);
      setReportData([]);
    } finally {
      setIsGeneratingReport(false);
    }
  };

  const exportReportCSV = () => {
    if (reportData.length === 0) return;
    const headers = ["Employee", "Date", "Check-in", "Check-out", "Hours", "Status"];
    const rows = reportData.map(r => [
      r.employeeName || `Employee #${r.employeeId}`,
      r.date,
      r.checkIn ? format(new Date(r.checkIn), "hh:mm a") : "—",
      r.checkOut ? format(new Date(r.checkOut), "hh:mm a") : "—",
      r.workingHours || "0",
      r.status
    ]);
    const csvContent = [headers, ...rows].map(e => e.join(",")).join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `attendance_report_${reportStartDate}_to_${reportEndDate}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const reportSummary = useMemo(() => {
    return reportData.reduce((acc, curr) => {
      if (curr.status === "present") acc.present++;
      else if (curr.status === "absent") acc.absent++;
      else if (curr.status === "late") acc.late++;
      return acc;
    }, { present: 0, absent: 0, late: 0 });
  }, [reportData]);

  // Regularization logic
  const regForm = useForm({
    defaultValues: { date: format(new Date(), "yyyy-MM-dd"), checkIn: "09:00", checkOut: "18:00", reason: "" }
  });

  const regMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/attendance/regularize", {
        employeeId: user?.employeeId,
        date: data.date,
        checkIn: new Date(`${data.date}T${data.checkIn}:00`),
        checkOut: new Date(`${data.date}T${data.checkOut}:00`),
        reason: data.reason
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/attendance/my-regularization"] });
      toast({ title: "Regularization request submitted" });
      regForm.reset();
    },
    onError: () => toast({ title: "Failed to submit request", variant: "destructive" })
  });

  const { data: myRegularizations = [] } = useQuery<any[]>({
    queryKey: ["/api/attendance/my-regularization"],
    queryFn: async () => {
      try {
        return await authFetch(`/api/attendance?employeeId=${user?.employeeId}&isRegularized=true`);
      } catch (e) {
        return [];
      }
    },
    enabled: !!user?.employeeId
  });

  const { data: pendingRegularizations = [] } = useQuery<any[]>({
    queryKey: ["/api/attendance/pending-regularization"],
    queryFn: async () => {
      try {
        return await authFetch("/api/attendance/regularize?status=pending");
      } catch (e) {
        return [];
      }
    },
    enabled: !!user
  });

  const approveMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest("PATCH", `/api/attendance/regularize/${id}/approve`, {});
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/attendance/pending-regularization"] });
      toast({ title: "Request approved" });
    }
  });

  const rejectMutation = useMutation({
    mutationFn: async ({ id, reason }: { id: number, reason: string }) => {
      const res = await apiRequest("PATCH", `/api/attendance/regularize/${id}/reject`, { reason });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/attendance/pending-regularization"] });
      toast({ title: "Request rejected" });
      setRejectDialogOpen(false);
      setRejectReason("");
    }
  });

  return (
    <div className="p-6">
      <Tabs value={currentTab} onValueChange={(v) => navigate(v === "live" ? "/attendance" : `/attendance/${v}`)} className="mb-6">
        <TabsList>
          <TabsTrigger value="live">Live Attendance</TabsTrigger>
          <TabsTrigger value="report">Attendance Report</TabsTrigger>
          <TabsTrigger value="regularize">Regularization</TabsTrigger>
        </TabsList>

        <TabsContent value="live" className="mt-6">
          <PageHeader title="Attendance" description={`Daily attendance for ${format(parseISO(date), "MMMM d, yyyy")}`}>
            <Button variant="outline" size="sm" data-testid="button-export-attendance">
              <Download className="w-4 h-4 mr-2" />Export
            </Button>
            <Button size="sm" onClick={() => setMarkOpen(true)} data-testid="button-mark-attendance">
              <Plus className="w-4 h-4 mr-2" />Mark Attendance
            </Button>
          </PageHeader>

          <div className="flex items-center gap-3 mb-6">
            <Input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-44"
              data-testid="input-attendance-date"
            />
            <Select value={selectedDept} onValueChange={setSelectedDept}>
              <SelectTrigger className="w-44">
                <SelectValue placeholder="Department" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Departments</SelectItem>
                {departments.map(d => (
                  <SelectItem key={d.id} value={d.id.toString()}>{d.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <StatCard title="Present" value={summary?.present ?? 0} icon={CheckCircle} color="green" isLoading={!summary} />
            <StatCard title="Absent" value={summary?.absent ?? 0} icon={XCircle} color="red" isLoading={!summary} />
            <StatCard title="Half Day" value={summary?.halfDay ?? 0} icon={Clock} color="orange" isLoading={!summary} />
            <StatCard title="Late" value={summary?.late ?? 0} icon={AlertCircle} color="orange" isLoading={!summary} />
          </div>

          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead>Check In</TableHead>
                    <TableHead>Check Out</TableHead>
                    <TableHead>Working Hours</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Type</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    [...Array(5)].map((_, i) => (
                      <TableRow key={i}>{[...Array(6)].map((__, j) => <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>)}</TableRow>
                    ))
                  ) : filteredRecords.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-12">
                        <Clock className="w-10 h-10 mx-auto mb-2 opacity-30 text-muted-foreground" />
                        <p className="text-muted-foreground">No attendance records for this date</p>
                      </TableCell>
                    </TableRow>
                  ) : filteredRecords.map((rec) => (
                    <TableRow key={rec.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Avatar className="w-8 h-8">
                            <AvatarFallback className="text-xs bg-primary/10 text-primary">
                              {(rec.employeeName ?? "?").slice(0, 2).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="font-medium text-sm">{rec.employeeName ?? `Employee #${rec.employeeId}`}</p>
                            <p className="text-xs text-muted-foreground">{rec.employeeId_str}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm">
                        {rec.checkIn ? format(new Date(rec.checkIn), "hh:mm a") : "—"}
                      </TableCell>
                      <TableCell className="text-sm">
                        {rec.checkOut ? format(new Date(rec.checkOut), "hh:mm a") : "—"}
                      </TableCell>
                      <TableCell className="text-sm">
                        {rec.workingHours ? `${rec.workingHours}h` : "—"}
                      </TableCell>
                      <TableCell>
                        <Badge variant={statusColors[rec.status] ?? "outline"} className="capitalize text-xs">
                          {rec.status.replace("_", " ")}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {rec.isManual && <Badge variant="secondary" className="text-xs">Manual</Badge>}
                        {rec.isRegularized && <Badge variant="outline" className="text-xs">Regularized</Badge>}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="report" className="mt-6">
          <PageHeader title="Attendance Report" description="Generate and export detailed attendance reports">
            <Button variant="outline" size="sm" onClick={exportReportCSV} disabled={reportData.length === 0}>
              <Download className="w-4 h-4 mr-2" />Export CSV
            </Button>
          </PageHeader>

          <Card className="mb-6">
            <CardContent className="pt-6">
              <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">From Date</label>
                  <Input type="date" value={reportStartDate} onChange={(e) => setReportStartDate(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">To Date</label>
                  <Input type="date" value={reportEndDate} onChange={(e) => setReportEndDate(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Employee</label>
                  <Select value={reportEmployeeId} onValueChange={setReportEmployeeId}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Employees</SelectItem>
                      {employees.map(e => (
                        <SelectItem key={e.id} value={e.id.toString()}>{e.firstName} {e.lastName}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Department</label>
                  <Select value={reportDeptId} onValueChange={setReportDeptId}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Departments</SelectItem>
                      {departments.map(d => (
                        <SelectItem key={d.id} value={d.id.toString()}>{d.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Status</label>
                  <Select value={reportStatus} onValueChange={setReportStatus}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Status</SelectItem>
                      <SelectItem value="present">Present</SelectItem>
                      <SelectItem value="absent">Absent</SelectItem>
                      <SelectItem value="late">Late</SelectItem>
                      <SelectItem value="half_day">Half Day</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <Button className="mt-4 w-full md:w-auto" onClick={handleGenerateReport} disabled={isGeneratingReport}>
                {isGeneratingReport ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <FileText className="w-4 h-4 mr-2" />}
                Generate Report
              </Button>
            </CardContent>
          </Card>

          {reportData.length > 0 && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                <StatCard title="Total Present" value={reportSummary.present} icon={CheckCircle} color="green" />
                <StatCard title="Total Absent" value={reportSummary.absent} icon={XCircle} color="red" />
                <StatCard title="Total Late" value={reportSummary.late} icon={AlertCircle} color="orange" />
              </div>

              <Card>
                <CardContent className="p-0">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Employee</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead>Check In</TableHead>
                        <TableHead>Check Out</TableHead>
                        <TableHead>Hours</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {reportData.map((rec, i) => (
                        <TableRow key={i}>
                          <TableCell className="font-medium">{rec.employeeName ?? `Employee #${rec.employeeId}`}</TableCell>
                          <TableCell>{format(parseISO(rec.date), "MMM d, yyyy")}</TableCell>
                          <TableCell>{rec.checkIn ? format(new Date(rec.checkIn), "hh:mm a") : "—"}</TableCell>
                          <TableCell>{rec.checkOut ? format(new Date(rec.checkOut), "hh:mm a") : "—"}</TableCell>
                          <TableCell>{rec.workingHours ?? "—"}</TableCell>
                          <TableCell>
                            <Badge variant={statusColors[rec.status] ?? "outline"} className="capitalize">
                              {rec.status.replace("_", " ")}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>

        <TabsContent value="regularize" className="mt-6">
          <Tabs defaultValue="my-requests">
            <TabsList className="mb-4">
              <TabsTrigger value="my-requests">My Requests</TabsTrigger>
              <TabsTrigger value="pending">Pending Approvals</TabsTrigger>
            </TabsList>

            <TabsContent value="my-requests">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <Card className="lg:col-span-1">
                  <CardHeader><CardTitle>Request Regularization</CardTitle></CardHeader>
                  <CardContent>
                    <Form {...regForm}>
                      <form onSubmit={regForm.handleSubmit((d) => regMutation.mutate(d))} className="space-y-4">
                        <FormField control={regForm.control} name="date" render={({ field }) => (
                          <FormItem><FormLabel>Date</FormLabel><FormControl><Input {...field} type="date" /></FormControl></FormItem>
                        )} />
                        <div className="grid grid-cols-2 gap-3">
                          <FormField control={regForm.control} name="checkIn" render={({ field }) => (
                            <FormItem><FormLabel>Expected In</FormLabel><FormControl><Input {...field} type="time" /></FormControl></FormItem>
                          )} />
                          <FormField control={regForm.control} name="checkOut" render={({ field }) => (
                            <FormItem><FormLabel>Expected Out</FormLabel><FormControl><Input {...field} type="time" /></FormControl></FormItem>
                          )} />
                        </div>
                        <FormField control={regForm.control} name="reason" render={({ field }) => (
                          <FormItem><FormLabel>Reason</FormLabel><FormControl><Textarea {...field} /></FormControl></FormItem>
                        )} />
                        <Button type="submit" className="w-full" disabled={regMutation.isPending}>
                          {regMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                          Submit Request
                        </Button>
                      </form>
                    </Form>
                  </CardContent>
                </Card>

                <Card className="lg:col-span-2">
                  <CardHeader><CardTitle>Request History</CardTitle></CardHeader>
                  <CardContent className="p-0">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Date</TableHead>
                          <TableHead>Reason</TableHead>
                          <TableHead>Requested Times</TableHead>
                          <TableHead>Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {myRegularizations.length === 0 ? (
                          <TableRow><TableCell colSpan={4} className="text-center py-8 text-muted-foreground">No requests found</TableCell></TableRow>
                        ) : myRegularizations.map((r, i) => (
                          <TableRow key={i}>
                            <TableCell>{format(parseISO(r.date), "MMM d, yyyy")}</TableCell>
                            <TableCell className="max-w-[200px] truncate">{r.regularizationReason}</TableCell>
                            <TableCell>
                              {r.checkIn ? format(new Date(r.checkIn), "hh:mm a") : "?"} - {r.checkOut ? format(new Date(r.checkOut), "hh:mm a") : "?"}
                            </TableCell>
                            <TableCell>
                              <Badge variant={r.isRegularized ? "default" : "secondary"}>
                                {r.isRegularized ? "Approved" : "Pending"}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="pending">
              <Card>
                <CardHeader><CardTitle>Pending Regularization Requests</CardTitle></CardHeader>
                <CardContent className="p-0">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Employee</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead>Reason</TableHead>
                        <TableHead>Requested Times</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pendingRegularizations.length === 0 ? (
                        <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">No pending requests</TableCell></TableRow>
                      ) : pendingRegularizations.map((r) => (
                        <TableRow key={r.id}>
                          <TableCell>{r.employeeName}</TableCell>
                          <TableCell>{format(parseISO(r.date), "MMM d, yyyy")}</TableCell>
                          <TableCell>{r.regularizationReason}</TableCell>
                          <TableCell>
                            {r.checkIn ? format(new Date(r.checkIn), "hh:mm a") : "?"} - {r.checkOut ? format(new Date(r.checkOut), "hh:mm a") : "?"}
                          </TableCell>
                          <TableCell>
                            <div className="flex gap-2">
                              <Button size="icon" variant="outline" className="text-green-600" onClick={() => approveMutation.mutate(r.id)}>
                                <Check className="w-4 h-4" />
                              </Button>
                              <Button size="icon" variant="outline" className="text-red-600" onClick={() => { setRejectingId(r.id); setRejectDialogOpen(true); }}>
                                <X className="w-4 h-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </TabsContent>
      </Tabs>

      <Dialog open={markOpen} onOpenChange={setMarkOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Mark Attendance</DialogTitle></DialogHeader>
          <Form {...markForm}>
            <form onSubmit={markForm.handleSubmit((d) => markMutation.mutate(d))} className="space-y-4">
              <FormField control={markForm.control} name="employeeId" render={({ field }) => (
                <FormItem>
                  <FormLabel>Employee</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl><SelectTrigger><SelectValue placeholder="Select employee" /></SelectTrigger></FormControl>
                    <SelectContent>
                      {employees.map(e => (
                        <SelectItem key={e.id} value={e.id.toString()}>
                          {e.firstName} {e.lastName} ({e.empId})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormItem>
              )} />
              <FormField control={markForm.control} name="date" render={({ field }) => (
                <FormItem>
                  <FormLabel>Date</FormLabel>
                  <FormControl><Input {...field} type="date" /></FormControl>
                </FormItem>
              )} />
              <FormField control={markForm.control} name="status" render={({ field }) => (
                <FormItem>
                  <FormLabel>Status</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      {["present", "absent", "half_day", "late", "holiday"].map(s => (
                        <SelectItem key={s} value={s}>{s.replace("_", " ")}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormItem>
              )} />
              <div className="grid grid-cols-2 gap-3">
                <FormField control={markForm.control} name="checkIn" render={({ field }) => (
                  <FormItem><FormLabel>Check In</FormLabel><FormControl><Input {...field} type="time" /></FormControl></FormItem>
                )} />
                <FormField control={markForm.control} name="checkOut" render={({ field }) => (
                  <FormItem><FormLabel>Check Out</FormLabel><FormControl><Input {...field} type="time" /></FormControl></FormItem>
                )} />
              </div>
              <DialogFooter>
                <Button variant="outline" type="button" onClick={() => setMarkOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={markMutation.isPending}>
                  {markMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Mark"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Reject Request</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Reason for Rejection</label>
              <Textarea value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="Enter reason..." />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectDialogOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={() => rejectingId && rejectMutation.mutate({ id: rejectingId, reason: rejectReason })} disabled={rejectMutation.isPending}>
              {rejectMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Reject
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
