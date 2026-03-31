import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { RefreshCw, Clock, LogIn, LogOut } from "lucide-react";
import { format } from "date-fns";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import type { AttendanceRecord } from "@shared/schema";

type AttendanceWithEmployee = AttendanceRecord & {
  employeeName?: string;
  employeeEmail?: string;
  designation?: string;
  department?: string;
  avatar?: string;
};

export default function LiveAttendancePage() {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [departmentFilter, setDepartmentFilter] = useState("all");

  const { data: attendance, isLoading, refetch } = useQuery({
    queryKey: ["attendance", "live"],
    queryFn: async () => {
      const response = await apiRequest("GET", `/api/attendance?date=${format(new Date(), 'yyyy-MM-dd')}`);
      return Array.isArray(response) ? response : [];
    },
    refetchInterval: 30000, // Auto-refetch every 30 seconds
  });

  const { data: employees = [] } = useQuery({
    queryKey: ["employees"],
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/employees");
      return Array.isArray(response) ? response : [];
    },
  });

  const { data: departments = [] } = useQuery({
    queryKey: ["departments"],
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/departments");
      return Array.isArray(response) ? response : [];
    },
  });

  // Join attendance with employee data
  const attendanceWithEmployees = Array.isArray(attendance) 
    ? attendance.map((record: any) => {
        const emp = employees?.find((e: any) => e.id === record.employeeId);
        return {
          ...record,
          employeeName: emp ? `${emp.firstName} ${emp.lastName}` : "Unknown",
          designation: emp?.designation,
          department: emp?.department,
          avatar: emp?.avatar,
        };
      })
    : [];

  const filtered = attendanceWithEmployees?.filter(record => {
    const matchesSearch = searchTerm === "" || 
      (record.employeeName?.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesStatus = statusFilter === "all" || record.status === statusFilter;
    const matchesDept = departmentFilter === "all" || record.department === departmentFilter;
    return matchesSearch && matchesStatus && matchesDept;
  }) || [];

  const stats = {
    total: attendanceWithEmployees?.length || 0,
    present: attendanceWithEmployees?.filter(r => r.status === "present").length || 0,
    absent: attendanceWithEmployees?.filter(r => r.status === "absent").length || 0,
    onBreak: attendanceWithEmployees?.filter(r => r.status === "on_break").length || 0,
  };

  const statusColors: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
    present: "default",
    absent: "destructive",
    on_break: "secondary",
    leave: "outline",
  };

  return (
    <div className="space-y-6">
      <PageHeader 
        title="Live Attendance" 
        description="Real-time view of employee check-in/out status"
        action={
          <Button onClick={() => refetch()} variant="outline" size="sm">
            <RefreshCw className="mr-2 h-4 w-4" />
            Refresh
          </Button>
        }
      />

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <div className="text-3xl font-bold text-blue-600">{stats.total}</div>
              <div className="text-sm text-gray-600 mt-1">Total Employees</div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <div className="text-3xl font-bold text-green-600">{stats.present}</div>
              <div className="text-sm text-gray-600 mt-1">Present</div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <div className="text-3xl font-bold text-red-600">{stats.absent}</div>
              <div className="text-sm text-gray-600 mt-1">Absent</div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <div className="text-3xl font-bold text-yellow-600">{stats.onBreak}</div>
              <div className="text-sm text-gray-600 mt-1">On Break</div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle>Filters</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium mb-2">Search Employee</label>
              <Input
                placeholder="Search by name..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Status</label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="present">Present</SelectItem>
                  <SelectItem value="absent">Absent</SelectItem>
                  <SelectItem value="on_break">On Break</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Department</label>
              <Select value={departmentFilter} onValueChange={setDepartmentFilter}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Departments</SelectItem>
                  {departments?.map((dept: any) => (
                    <SelectItem key={dept.id} value={dept.id.toString()}>
                      {dept.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Attendance Table */}
      <Card>
        <CardHeader>
          <CardTitle>Current Attendance</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-16" />
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Check-in Time</TableHead>
                    <TableHead>Check-out Time</TableHead>
                    <TableHead>Working Hours</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-gray-500">
                        No attendance records found
                      </TableCell>
                    </TableRow>
                  ) : (
                    filtered.map((record) => (
                      <TableRow key={record.id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <Avatar className="h-8 w-8">
                              <AvatarImage src={record.avatar} />
                              <AvatarFallback>
                                {record.employeeName?.split(" ").map(n => n[0]).join("") || "E"}
                              </AvatarFallback>
                            </Avatar>
                            <div>
                              <div className="font-medium">{record.employeeName || "Unknown"}</div>
                              <div className="text-xs text-gray-500">{record.designation}</div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>{record.department}</TableCell>
                        <TableCell>
                          <Badge variant={statusColors[record.status]}>
                            {record.status === "on_break" ? "On Break" : record.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {record.checkIn ? (
                            <div className="flex items-center gap-1 text-green-600">
                              <LogIn className="h-4 w-4" />
                              {format(new Date(record.checkIn), "HH:mm")}
                            </div>
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {record.checkOut ? (
                            <div className="flex items-center gap-1 text-red-600">
                              <LogOut className="h-4 w-4" />
                              {format(new Date(record.checkOut), "HH:mm")}
                            </div>
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {record.workingHours ? (
                            <div className="flex items-center gap-1">
                              <Clock className="h-4 w-4" />
                              {record.workingHours} hrs
                            </div>
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
