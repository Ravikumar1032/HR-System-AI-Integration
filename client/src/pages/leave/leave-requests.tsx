import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Form, FormControl, FormField, FormItem, FormLabel, FormMessage,
} from "@/components/ui/form";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Checkbox } from "@/components/ui/checkbox";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, MoreHorizontal, CheckCircle, XCircle, Calendar, Loader2, ChevronLeft, ChevronRight, Download, Filter } from "lucide-react";
import { 
  format, 
  differenceInCalendarDays, 
  startOfMonth, 
  endOfMonth, 
  startOfWeek, 
  endOfWeek, 
  eachDayOfInterval, 
  isSameMonth, 
  isSameDay, 
  addMonths, 
  subMonths,
  parseISO
} from "date-fns";
import { apiRequest, authFetch, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import type { LeaveRequest, LeaveType, LeaveBalance } from "@shared/schema";
import { useAuth } from "@/hooks/use-auth";

type LeaveRequestWithDetails = LeaveRequest & {
  employeeName?: string;
  leaveTypeName?: string;
  approverName?: string;
};

const statusColors: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  pending: "secondary",
  approved: "default",
  rejected: "destructive",
  cancelled: "outline",
};

const formSchema = z.object({
  employeeId: z.string().min(1, "Employee required"),
  leaveTypeId: z.string().min(1, "Leave type required"),
  fromDate: z.string().min(1),
  toDate: z.string().min(1),
  reason: z.string().optional(),
});
type FormValues = z.infer<typeof formSchema>;

export default function LeaveRequestsPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [location, navigate] = useLocation();
  const [open, setOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all");
  const [rejectId, setRejectId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [selectedLeave, setSelectedLeave] = useState<LeaveRequestWithDetails | null>(null);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  
  // Tabs within Approvals
  const [approvalSubTab, setApprovalSubTab] = useState("pending");
  const [selectedApprovals, setSelectedApprovals] = useState<number[]>([]);

  // Report filters
  const [reportFilters, setReportFilters] = useState({
    employeeId: "all",
    leaveTypeId: "all",
    status: "all",
    from: "",
    to: ""
  });

  const activeTab = useMemo(() => {
    if (location === "/leave" || location === "/leave/request") return "my-leave";
    if (location === "/leave/approvals") return "approvals";
    if (location === "/leave/calendar") return "calendar";
    if (location === "/leave/report") return "report";
    return "my-leave";
  }, [location]);

  const { data: requests = [], isLoading } = useQuery<LeaveRequestWithDetails[]>({
    queryKey: ["/api/leave-requests"],
  });

  const { data: leaveTypes = [] } = useQuery<LeaveType[]>({ queryKey: ["/api/leave-types"] });
  const { data: employees = [] } = useQuery<{ id: number; firstName: string; lastName: string; empId: string }[]>({
    queryKey: ["/api/employees"],
    queryFn: () => authFetch("/api/employees?status=active"),
  });

  const { data: balances = [] } = useQuery<LeaveBalance[]>({
    queryKey: ["/api/leave/balances", user?.employeeId],
    enabled: !!user?.employeeId,
    queryFn: () => authFetch(`/api/leave/balances/${user?.employeeId}`).then(res => res as LeaveBalance[]).catch(() => []),
  });

  const form = useForm<FormValues>({ 
    resolver: zodResolver(formSchema), 
    defaultValues: {
      employeeId: user?.employeeId?.toString() || ""
    } 
  });

  const createMutation = useMutation({
    mutationFn: async (data: FormValues) => {
      const from = new Date(data.fromDate);
      const to = new Date(data.toDate);
      const days = differenceInCalendarDays(to, from) + 1;
      const res = await apiRequest("POST", "/api/leave-requests", {
        ...data,
        employeeId: parseInt(data.employeeId),
        leaveTypeId: parseInt(data.leaveTypeId),
        days,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leave-requests"] });
      toast({ title: "Leave request submitted" });
      setOpen(false);
      form.reset();
    },
    onError: () => toast({ title: "Failed to submit", variant: "destructive" }),
  });

  const approveMutation = useMutation({
    mutationFn: (id: number) => apiRequest("POST", `/api/leave-requests/${id}/approve`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leave-requests"] });
      toast({ title: "Leave approved" });
    },
  });

  const bulkApproveMutation = useMutation({
    mutationFn: async (ids: number[]) => {
      for (const id of ids) {
        await apiRequest("POST", `/api/leave-requests/${id}/approve`);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leave-requests"] });
      toast({ title: `${selectedApprovals.length} requests approved` });
      setSelectedApprovals([]);
    },
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) =>
      apiRequest("POST", `/api/leave-requests/${id}/reject`, { reason }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leave-requests"] });
      toast({ title: "Leave rejected" });
      setRejectId(null);
      setRejectReason("");
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/leave-requests/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leave-requests"] });
      toast({ title: "Leave request cancelled" });
      setSelectedLeave(null);
    },
  });

  const filtered = useMemo(() => {
    let list = requests;
    if (activeTab === "my-leave" && user?.employeeId) {
      list = list.filter(r => r.employeeId === user.employeeId);
    }
    if (statusFilter !== "all") {
      list = list.filter(r => r.status === statusFilter);
    }
    return list;
  }, [requests, statusFilter, activeTab, user]);

  const approvalRequests = useMemo(() => {
    return requests.filter(r => r.status === approvalSubTab);
  }, [requests, approvalSubTab]);

  const calendarRequests = useMemo(() => {
    return requests.filter(r => r.status === "approved");
  }, [requests]);

  const reportData = useMemo(() => {
    return requests.filter(r => {
      const matchEmp = reportFilters.employeeId === "all" || r.employeeId.toString() === reportFilters.employeeId;
      const matchType = reportFilters.leaveTypeId === "all" || r.leaveTypeId.toString() === reportFilters.leaveTypeId;
      const matchStatus = reportFilters.status === "all" || r.status === reportFilters.status;
      const rDate = new Date(r.fromDate);
      const matchFrom = !reportFilters.from || rDate >= new Date(reportFilters.from);
      const matchTo = !reportFilters.to || rDate <= new Date(reportFilters.to);
      return matchEmp && matchType && matchStatus && matchFrom && matchTo;
    });
  }, [requests, reportFilters]);

  const leaveSummary = useMemo(() => {
    const summary: Record<string, number> = {};
    reportData.forEach(r => {
      const typeName = r.leaveTypeName || "Other";
      summary[typeName] = (summary[typeName] || 0) + Number(r.totalDays || 0);
    });
    return summary;
  }, [reportData]);

  const exportToCSV = () => {
    const headers = ["Employee", "Leave Type", "From", "To", "Days", "Status", "Applied On"];
    const csvContent = [
      headers.join(","),
      ...reportData.map(r => [
        r.employeeName,
        r.leaveTypeName,
        r.fromDate,
        r.toDate,
        r.totalDays,
        r.status,
        r.createdAt ? format(new Date(r.createdAt), "yyyy-MM-dd") : ""
      ].join(","))
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `leave-report-${format(new Date(), "yyyy-MM-dd")}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const renderCalendar = () => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(monthStart);
    const startDate = startOfWeek(monthStart);
    const endDate = endOfWeek(monthEnd);
    const days = eachDayOfInterval({ start: startDate, end: endDate });

    const weekDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold">{format(currentMonth, "MMMM yyyy")}</h2>
          <div className="flex gap-2">
            <Button variant="outline" size="icon" onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}>
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <Button variant="outline" size="icon" onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}>
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-px bg-border rounded-lg overflow-hidden border">
          {weekDays.map(day => (
            <div key={day} className="bg-muted p-2 text-center text-xs font-medium uppercase text-muted-foreground">
              {day}
            </div>
          ))}
          {days.map((day, i) => {
            const dayLeaves = calendarRequests.filter(r => {
              const start = parseISO(r.fromDate as string);
              const end = parseISO(r.toDate as string);
              return day >= start && day <= end;
            });

            return (
              <div
                key={i}
                className={`bg-background min-h-[100px] p-2 border-t ${
                  !isSameMonth(day, monthStart) ? "opacity-50" : ""
                }`}
              >
                <span className={`text-sm ${isSameDay(day, new Date()) ? "bg-primary text-primary-foreground w-6 h-6 flex items-center justify-center rounded-full" : ""}`}>
                  {format(day, "d")}
                </span>
                <div className="mt-1 space-y-1">
                  {dayLeaves.map(leave => (
                    <div
                      key={leave.id}
                      className="text-[10px] px-1 py-0.5 rounded bg-primary/10 text-primary truncate border border-primary/20"
                      title={`${leave.employeeName}: ${leave.leaveTypeName}`}
                    >
                      {leave.employeeName}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="p-6">
      <PageHeader title="Leave Requests" description="Manage and track leave applications">
        <Button size="sm" onClick={() => setOpen(true)} data-testid="button-apply-leave">
          <Plus className="w-4 h-4 mr-2" />Apply Leave
        </Button>
      </PageHeader>

      <Tabs value={activeTab} onValueChange={(v) => navigate(v === "my-leave" ? "/leave" : `/leave/${v}`)} className="space-y-6">
        <TabsList>
          <TabsTrigger value="my-leave">My Leave</TabsTrigger>
          <TabsTrigger value="approvals">Approvals</TabsTrigger>
          <TabsTrigger value="calendar">Calendar</TabsTrigger>
          <TabsTrigger value="report">Report</TabsTrigger>
        </TabsList>

        <TabsContent value="my-leave" className="space-y-6">
          {balances.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {balances.map((b) => {
                const type = leaveTypes.find(lt => lt.id === b.leaveTypeId);
                return (
                  <Card key={b.id}>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-medium">{type?.name || "Leave Type"}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold">{b.total} days</div>
                      <p className="text-xs text-muted-foreground">
                        remaining out of {b.openingBalance}
                      </p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>My Applications</CardTitle>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="rejected">Rejected</SelectItem>
                </SelectContent>
              </Select>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Leave Type</TableHead>
                    <TableHead>From</TableHead>
                    <TableHead>To</TableHead>
                    <TableHead>Days</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    [...Array(4)].map((_, i) => <TableRow key={i}>{[...Array(5)].map((__, j) => <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>)}</TableRow>)
                  ) : filtered.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-12">
                        <Calendar className="w-10 h-10 mx-auto mb-2 opacity-30 text-muted-foreground" />
                        <p className="text-muted-foreground">No leave requests</p>
                      </TableCell>
                    </TableRow>
                  ) : filtered.map((req) => (
                    <TableRow 
                      key={req.id} 
                      className="cursor-pointer hover:bg-muted/50" 
                      onClick={() => setSelectedLeave(req)}
                    >
                      <TableCell>
                        <Badge variant="outline">{req.leaveTypeName ?? "—"}</Badge>
                      </TableCell>
                      <TableCell>{format(new Date(req.fromDate), "MMM d, yyyy")}</TableCell>
                      <TableCell>{format(new Date(req.toDate), "MMM d, yyyy")}</TableCell>
                      <TableCell className="font-medium">{req.totalDays ?? "1"}</TableCell>
                      <TableCell>
                        <Badge variant={statusColors[req.status]} className="capitalize">{req.status}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="approvals" className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex gap-2">
              <Button 
                variant={approvalSubTab === "pending" ? "default" : "outline"} 
                size="sm" 
                onClick={() => setApprovalSubTab("pending")}
              >
                Pending
              </Button>
              <Button 
                variant={approvalSubTab === "approved" ? "default" : "outline"} 
                size="sm" 
                onClick={() => setApprovalSubTab("approved")}
              >
                Approved
              </Button>
              <Button 
                variant={approvalSubTab === "rejected" ? "default" : "outline"} 
                size="sm" 
                onClick={() => setApprovalSubTab("rejected")}
              >
                Rejected
              </Button>
            </div>
            {approvalSubTab === "pending" && selectedApprovals.length > 0 && (
              <Button 
                size="sm" 
                onClick={() => bulkApproveMutation.mutate(selectedApprovals)}
                disabled={bulkApproveMutation.isPending}
              >
                {bulkApproveMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <CheckCircle className="w-4 h-4 mr-2" />}
                Approve Selected ({selectedApprovals.length})
              </Button>
            )}
          </div>

          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    {approvalSubTab === "pending" && <TableHead className="w-12"></TableHead>}
                    <TableHead>Employee</TableHead>
                    <TableHead>Leave Type</TableHead>
                    <TableHead>From</TableHead>
                    <TableHead>To</TableHead>
                    <TableHead>Days</TableHead>
                    <TableHead>Reason</TableHead>
                    {approvalSubTab === "pending" && <TableHead className="w-24">Actions</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {approvalRequests.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-12 text-muted-foreground">
                        No {approvalSubTab} requests
                      </TableCell>
                    </TableRow>
                  ) : approvalRequests.map((req) => (
                    <TableRow key={req.id}>
                      {approvalSubTab === "pending" && (
                        <TableCell>
                          <Checkbox 
                            checked={selectedApprovals.includes(req.id)}
                            onCheckedChange={(checked) => {
                              setSelectedApprovals(prev => 
                                checked ? [...prev, req.id] : prev.filter(id => id !== req.id)
                              );
                            }}
                          />
                        </TableCell>
                      )}
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Avatar className="w-7 h-7">
                            <AvatarFallback className="text-xs">
                              {(req.employeeName ?? "?").slice(0, 2).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <span className="text-sm font-medium">{req.employeeName}</span>
                        </div>
                      </TableCell>
                      <TableCell><Badge variant="outline">{req.leaveTypeName}</Badge></TableCell>
                      <TableCell className="text-sm">{format(new Date(req.fromDate), "MMM d, yyyy")}</TableCell>
                      <TableCell className="text-sm">{format(new Date(req.toDate), "MMM d, yyyy")}</TableCell>
                      <TableCell className="text-sm">{req.totalDays}</TableCell>
                      <TableCell className="text-sm text-muted-foreground max-w-32 truncate">{req.reason || "—"}</TableCell>
                      {approvalSubTab === "pending" && (
                        <TableCell>
                          <div className="flex gap-1">
                            <Button size="icon" variant="ghost" className="h-8 w-8 text-green-600" onClick={() => approveMutation.mutate(req.id)}>
                              <CheckCircle className="w-4 h-4" />
                            </Button>
                            <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive" onClick={() => setRejectId(req.id)}>
                              <XCircle className="w-4 h-4" />
                            </Button>
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="calendar">
          <Card>
            <CardContent className="p-6">
              {renderCalendar()}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="report" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Filter className="w-4 h-4" /> Filters
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-medium">Employee</label>
                  <Select 
                    value={reportFilters.employeeId} 
                    onValueChange={(v) => setReportFilters(f => ({ ...f, employeeId: v }))}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Employees</SelectItem>
                      {employees.map(e => (
                        <SelectItem key={e.id} value={e.id.toString()}>{e.firstName} {e.lastName}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Leave Type</label>
                  <Select 
                    value={reportFilters.leaveTypeId} 
                    onValueChange={(v) => setReportFilters(f => ({ ...f, leaveTypeId: v }))}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Types</SelectItem>
                      {leaveTypes.map(lt => (
                        <SelectItem key={lt.id} value={lt.id.toString()}>{lt.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Status</label>
                  <Select 
                    value={reportFilters.status} 
                    onValueChange={(v) => setReportFilters(f => ({ ...f, status: v }))}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Statuses</SelectItem>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="approved">Approved</SelectItem>
                      <SelectItem value="rejected">Rejected</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">From Date</label>
                  <Input 
                    type="date" 
                    value={reportFilters.from} 
                    onChange={(e) => setReportFilters(f => ({ ...f, from: e.target.value }))} 
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">To Date</label>
                  <Input 
                    type="date" 
                    value={reportFilters.to} 
                    onChange={(e) => setReportFilters(f => ({ ...f, to: e.target.value }))} 
                  />
                </div>
              </div>
              <div className="mt-4 flex justify-end">
                <Button variant="outline" size="sm" onClick={exportToCSV}>
                  <Download className="w-4 h-4 mr-2" /> Export CSV
                </Button>
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            <Card className="lg:col-span-3">
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Employee</TableHead>
                      <TableHead>Leave Type</TableHead>
                      <TableHead>From</TableHead>
                      <TableHead>To</TableHead>
                      <TableHead>Days</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {reportData.map(r => (
                      <TableRow key={r.id}>
                        <TableCell className="font-medium">{r.employeeName}</TableCell>
                        <TableCell>{r.leaveTypeName}</TableCell>
                        <TableCell>{format(new Date(r.fromDate), "MMM d, yyyy")}</TableCell>
                        <TableCell>{format(new Date(r.toDate), "MMM d, yyyy")}</TableCell>
                        <TableCell>{r.totalDays}</TableCell>
                        <TableCell><Badge variant={statusColors[r.status]}>{r.status}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-sm">Summary (Days Taken)</CardTitle></CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {Object.entries(leaveSummary).map(([type, days]) => (
                    <div key={type} className="flex justify-between items-center text-sm">
                      <span className="text-muted-foreground">{type}</span>
                      <span className="font-bold">{days} days</span>
                    </div>
                  ))}
                  {Object.keys(leaveSummary).length === 0 && (
                    <p className="text-sm text-muted-foreground">No data for selected filters</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* Leave Detail Sheet */}
      <Sheet open={!!selectedLeave} onOpenChange={(o) => !o && setSelectedLeave(null)}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Leave Details</SheetTitle>
          </SheetHeader>
          {selectedLeave && (
            <div className="mt-6 space-y-6">
              <div className="flex items-center justify-between">
                <Badge variant="outline" className="text-base py-1 px-3">
                  {selectedLeave.leaveTypeName}
                </Badge>
                <Badge variant={statusColors[selectedLeave.status]} className="capitalize">
                  {selectedLeave.status}
                </Badge>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground uppercase">From</p>
                  <p className="text-sm font-medium">{format(new Date(selectedLeave.fromDate), "MMM d, yyyy")}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground uppercase">To</p>
                  <p className="text-sm font-medium">{format(new Date(selectedLeave.toDate), "MMM d, yyyy")}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground uppercase">Total Days</p>
                  <p className="text-sm font-medium">{selectedLeave.totalDays} days</p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground uppercase">Applied On</p>
                  <p className="text-sm font-medium">
                    {selectedLeave.createdAt ? format(new Date(selectedLeave.createdAt), "MMM d, yyyy") : "—"}
                  </p>
                </div>
              </div>

              <div className="space-y-1">
                <p className="text-xs text-muted-foreground uppercase">Reason</p>
                <p className="text-sm bg-muted p-3 rounded-md">{selectedLeave.reason || "No reason provided"}</p>
              </div>

              {(selectedLeave.status === "approved" || selectedLeave.status === "rejected") && (
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground uppercase">Approver</p>
                  <p className="text-sm font-medium">{selectedLeave.approverName || "System"}</p>
                </div>
              )}

              {selectedLeave.status === "rejected" && selectedLeave.rejectionReason && (
                <div className="space-y-1">
                  <p className="text-xs text-destructive uppercase">Rejection Reason</p>
                  <p className="text-sm bg-destructive/5 p-3 rounded-md border border-destructive/20">{selectedLeave.rejectionReason}</p>
                </div>
              )}

              <div className="pt-4 border-t">
                {selectedLeave.status === "pending" ? (
                  <Button 
                    variant="destructive" 
                    className="w-full" 
                    onClick={() => cancelMutation.mutate(selectedLeave.id)}
                    disabled={cancelMutation.isPending}
                  >
                    {cancelMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <XCircle className="w-4 h-4 mr-2" />}
                    Cancel Request
                  </Button>
                ) : selectedLeave.status === "approved" ? (
                  <p className="text-center text-sm text-muted-foreground italic">Contact HR to cancel this approved leave.</p>
                ) : null}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Apply Leave Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Apply Leave</DialogTitle></DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit((d) => createMutation.mutate(d))} className="space-y-4">
              <FormField control={form.control} name="employeeId" render={({ field }) => (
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
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="leaveTypeId" render={({ field }) => (
                <FormItem>
                  <FormLabel>Leave Type</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl><SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger></FormControl>
                    <SelectContent>
                      {leaveTypes.map(lt => <SelectItem key={lt.id} value={lt.id.toString()}>{lt.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
              <div className="grid grid-cols-2 gap-3">
                <FormField control={form.control} name="fromDate" render={({ field }) => (
                  <FormItem><FormLabel>From Date</FormLabel><FormControl><Input {...field} type="date" /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="toDate" render={({ field }) => (
                  <FormItem><FormLabel>To Date</FormLabel><FormControl><Input {...field} type="date" /></FormControl><FormMessage /></FormItem>
                )} />
              </div>
              <FormField control={form.control} name="reason" render={({ field }) => (
                <FormItem><FormLabel>Reason</FormLabel><FormControl><Textarea {...field} rows={3} /></FormControl><FormMessage /></FormItem>
              )} />
              <DialogFooter>
                <Button variant="outline" type="button" onClick={() => setOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Submit"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Reject Dialog */}
      <Dialog open={rejectId !== null} onOpenChange={() => { setRejectId(null); setRejectReason(""); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Reject Leave Request</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">Provide a reason for rejection:</p>
            <Textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Rejection reason..."
              rows={3}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setRejectId(null); setRejectReason(""); }}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={() => rejectId && rejectMutation.mutate({ id: rejectId, reason: rejectReason })}
              disabled={!rejectReason.trim() || rejectMutation.isPending}
            >
              {rejectMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Reject
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

