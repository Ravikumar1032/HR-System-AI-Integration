import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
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
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { MoreHorizontal, Plus, CheckCircle, XCircle, Clock } from "lucide-react";
import { format } from "date-fns";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import type { AttendanceRecord } from "@shared/schema";
import { useAuth } from "@/hooks/use-auth";

type RegularizationRequest = AttendanceRecord & {
  employeeName?: string;
  employeeEmail?: string;
  designation?: string;
  department?: string;
  approverName?: string;
};

const formSchema = z.object({
  employeeId: z.string().min(1, "Employee required"),
  date: z.string().min(1, "Date required"),
  checkInTime: z.string().optional(),
  checkOutTime: z.string().optional(),
  reason: z.string().min(10, "Please provide reason (min 10 characters)"),
});
type FormValues = z.infer<typeof formSchema>;

export default function RegularizationPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("pending");
  const [statusFilter, setStatusFilter] = useState("pending");
  const [searchTerm, setSearchTerm] = useState("");

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      employeeId: "",
      date: "",
      reason: "",
    },
  });

  const { data: requests, isLoading, refetch } = useQuery({
    queryKey: ["regularization", statusFilter],
    queryFn: async () => {
      const response = await apiRequest(
        "GET",
        `/api/attendance/regularize?status=${statusFilter}`
      );
      return Array.isArray(response) ? response : [];
    },
  });

  const { data: employeesList = [] } = useQuery({
    queryKey: ["employees"],
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/employees");
      return Array.isArray(response) ? response : [];
    },
  });

  // Join requests with employee data
  const requestsWithEmployees = Array.isArray(requests)
    ? requests.map((record: any) => {
        const emp = employeesList?.find((e: any) => e.id === record.employeeId);
        return {
          ...record,
          employeeName: emp ? `${emp.firstName} ${emp.lastName}` : "Unknown",
          designation: emp?.designation,
          department: emp?.department,
        };
      })
    : [];

  const submitMutation = useMutation({
    mutationFn: async (values: FormValues) => {
      const response = await apiRequest("POST", "/api/attendance/regularize", {
        employeeId: parseInt(values.employeeId),
        date: values.date,
        checkInTime: values.checkInTime,
        checkOutTime: values.checkOutTime,
        reason: values.reason,
      });
      return response;
    },
    onSuccess: () => {
      toast({ title: "Regularization request submitted successfully" });
      form.reset();
      setIsOpen(false);
      refetch();
    },
    onError: () => {
      toast({ title: "Failed to submit request", variant: "destructive" });
    },
  });

  const approveMutation = useMutation({
    mutationFn: async (recordId: number) => {
      const response = await apiRequest(
        "PATCH",
        `/api/attendance/regularize/${recordId}/approve`,
        {}
      );
      return response;
    },
    onSuccess: () => {
      toast({ title: "Regularization approved" });
      refetch();
    },
    onError: () => {
      toast({ title: "Failed to approve", variant: "destructive" });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async (recordId: number) => {
      const response = await apiRequest(
        "PATCH",
        `/api/attendance/regularize/${recordId}/reject`,
        {}
      );
      return response;
    },
    onSuccess: () => {
      toast({ title: "Regularization rejected" });
      refetch();
    },
    onError: () => {
      toast({ title: "Failed to reject", variant: "destructive" });
    },
  });

  const filtered = requestsWithEmployees?.filter((record) => {
    const matchesSearch =
      searchTerm === "" ||
      record.employeeName?.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesSearch;
  }) || [];

  const statusColors: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
    regularization_pending: "secondary",
    regularization_approved: "default",
    regularization_rejected: "destructive",
  };

  const getStatusDisplay = (status: string) => {
    switch (status) {
      case "regularization_pending":
        return "Pending";
      case "regularization_approved":
        return "Approved";
      case "regularization_rejected":
        return "Rejected";
      default:
        return status;
    }
  };

  // Check if user is HR/Manager
  const canApprove = ["HR", "Manager", "Admin"].includes(user?.role?.name || "");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Regularization"
        description="Request and manage attendance corrections"
        action={
          <Button onClick={() => setIsOpen(true)} size="sm">
            <Plus className="mr-2 h-4 w-4" />
            New Request
          </Button>
        }
      />

      {/* New Request Dialog */}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Submit Regularization Request</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit((values) =>
                submitMutation.mutate(values)
              )}
              className="space-y-4"
            >
              <FormField
                control={form.control}
                name="employeeId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Employee</FormLabel>
                    <FormControl>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select employee" />
                        </SelectTrigger>
                        <SelectContent>
                          {employeesList?.map((emp: any) => (
                            <SelectItem key={emp.id} value={emp.id.toString()}>
                              {emp.firstName} {emp.lastName}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Date</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="checkInTime"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Check-in Time (Optional)</FormLabel>
                    <FormControl>
                      <Input type="time" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="checkOutTime"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Check-out Time (Optional)</FormLabel>
                    <FormControl>
                      <Input type="time" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="reason"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Reason for Correction</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Explain why this correction is needed..."
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={submitMutation.isPending}
                >
                  {submitMutation.isPending ? "Submitting..." : "Submit"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="pending">
            Pending
            {requests?.filter((r) => r.source === "regularization_pending").length > 0 && (
              <span className="ml-2 inline-flex items-center justify-center px-2 py-1 text-xs font-bold leading-none text-white transform translate-x-1 bg-red-600 rounded-full">
                {requests?.filter((r) => r.source === "regularization_pending").length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="approved">Approved</TabsTrigger>
          <TabsTrigger value="rejected">Rejected</TabsTrigger>
        </TabsList>

        {["pending", "approved", "rejected"].map((tab) => {
          const tabRequests = requests?.filter((r) => {
            if (tab === "pending") return r.source === "regularization_pending";
            if (tab === "approved") return r.source === "regularization_approved";
            if (tab === "rejected") return r.source === "regularization_rejected";
            return true;
          }) || [];

          return (
            <TabsContent key={tab} value={tab}>
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle>
                      {tab === "pending" ? "Pending Requests" : tab === "approved" ? "Approved" : "Rejected"}
                    </CardTitle>
                    {tab === "pending" && (
                      <Input
                        placeholder="Search employee..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="max-w-xs"
                      />
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  {isLoading ? (
                    <div className="space-y-2">
                      {Array.from({ length: 3 }).map((_, i) => (
                        <Skeleton key={i} className="h-20" />
                      ))}
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Employee</TableHead>
                            <TableHead>Date</TableHead>
                            <TableHead>Reason</TableHead>
                            <TableHead>Check-in</TableHead>
                            <TableHead>Check-out</TableHead>
                            <TableHead>Status</TableHead>
                            {canApprove && tab === "pending" && (
                              <TableHead>Actions</TableHead>
                            )}
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {tabRequests.length === 0 ? (
                            <TableRow>
                              <TableCell colSpan={7} className="text-center text-gray-500">
                                No {tab} requests
                              </TableCell>
                            </TableRow>
                          ) : (
                            tabRequests.map((record) => (
                              <TableRow key={record.id}>
                                <TableCell>
                                  <div className="flex items-center gap-3">
                                    <Avatar className="h-8 w-8">
                                      <AvatarFallback>
                                        {record.employeeName
                                          ?.split(" ")
                                          .map((n) => n[0])
                                          .join("") || "E"}
                                      </AvatarFallback>
                                    </Avatar>
                                    <div>
                                      <div className="font-medium">
                                        {record.employeeName}
                                      </div>
                                      <div className="text-xs text-gray-500">
                                        {record.designation}
                                      </div>
                                    </div>
                                  </div>
                                </TableCell>
                                <TableCell>
                                  {format(new Date(record.date), "MMM dd, yyyy")}
                                </TableCell>
                                <TableCell className="max-w-xs truncate">
                                  {record.regularizationReason || "-"}
                                </TableCell>
                                <TableCell>
                                  {record.checkIn ? (
                                    format(new Date(record.checkIn), "HH:mm")
                                  ) : (
                                    <span className="text-gray-400">-</span>
                                  )}
                                </TableCell>
                                <TableCell>
                                  {record.checkOut ? (
                                    format(new Date(record.checkOut), "HH:mm")
                                  ) : (
                                    <span className="text-gray-400">-</span>
                                  )}
                                </TableCell>
                                <TableCell>
                                  <Badge
                                    variant={
                                      statusColors[record.source as string] ||
                                      "secondary"
                                    }
                                  >
                                    {getStatusDisplay(record.source || "")}
                                  </Badge>
                                </TableCell>
                                {canApprove && tab === "pending" && (
                                  <TableCell>
                                    <DropdownMenu>
                                      <DropdownMenuTrigger asChild>
                                        <Button
                                          variant="ghost"
                                          className="h-8 w-8 p-0"
                                        >
                                          <MoreHorizontal className="h-4 w-4" />
                                        </Button>
                                      </DropdownMenuTrigger>
                                      <DropdownMenuContent align="end">
                                        <DropdownMenuItem
                                          onClick={() =>
                                            approveMutation.mutate(record.id)
                                          }
                                          className="text-green-600"
                                        >
                                          <CheckCircle className="mr-2 h-4 w-4" />
                                          Approve
                                        </DropdownMenuItem>
                                        <DropdownMenuItem
                                          onClick={() =>
                                            rejectMutation.mutate(record.id)
                                          }
                                          className="text-red-600"
                                        >
                                          <XCircle className="mr-2 h-4 w-4" />
                                          Reject
                                        </DropdownMenuItem>
                                      </DropdownMenuContent>
                                    </DropdownMenu>
                                  </TableCell>
                                )}
                              </TableRow>
                            ))
                          )}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
}
