import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Download, Calendar } from "lucide-react";
import { format, startOfMonth, endOfMonth } from "date-fns";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import type { AttendanceRecord } from "@shared/schema";

type AttendanceWithEmployee = AttendanceRecord & {
  employeeName?: string;
  employeeEmail?: string;
  designation?: string;
  department?: string;
};

type AttendanceStats = {
  employeeId: number;
  employeeName?: string;
  department?: string;
  totalWorkingDays: number;
  presentDays: number;
  absentDays: number;
  leaveDays: number;
  totalWorkingHours: number;
  attendancePercentage: number;
};

export default function AttendanceReportPage() {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [monthYear, setMonthYear] = useState(format(new Date(), "yyyy-MM"));
  const [reportFormat, setReportFormat] = useState("summary");

  const { data: attendance, isLoading } = useQuery({
    queryKey: ["attendance", "report", monthYear],
    queryFn: async () => {
      const response = await apiRequest(
        "GET",
        `/api/attendance/export?startDate=${monthYear}-01&endDate=${monthYear}-31`
      );
      return Array.isArray(response) ? response : [];
    },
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
          department: emp?.department,
        };
      })
    : [];

  const stats: AttendanceStats[] = useMemo(() => {
    if (!attendanceWithEmployees) return [];

    const grouped: Record<number, any> = {};

    attendanceWithEmployees.forEach((record: any) => {
      if (!grouped[record.employeeId]) {
        grouped[record.employeeId] = {
          employeeId: record.employeeId,
          employeeName: record.employeeName,
          department: record.department,
          totalWorkingDays: 0,
          presentDays: 0,
          absentDays: 0,
          leaveDays: 0,
          totalWorkingHours: 0,
        };
      }

      const emp = grouped[record.employeeId];
      emp.totalWorkingDays++;

      if (record.status === "present") {
        emp.presentDays++;
        emp.totalWorkingHours += parseFloat(record.workingHours?.toString() || "0");
      } else if (record.status === "absent") {
        emp.absentDays++;
      } else if (record.status === "leave") {
        emp.leaveDays++;
      }
    });

    return Object.values(grouped).map((emp) => ({
      ...emp,
      attendancePercentage:
        emp.totalWorkingDays > 0
          ? ((emp.presentDays / emp.totalWorkingDays) * 100).toFixed(2)
          : 0,
    }));
  }, [attendanceWithEmployees]);

  const filtered = stats.filter((record) => {
    const matchesSearch =
      searchTerm === "" ||
      record.employeeName?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesDept =
      departmentFilter === "all" || record.department === departmentFilter;
    return matchesSearch && matchesDept;
  });

  const handleExport = async () => {
    try {
      const csv = generateCSV(filtered);
      const blob = new Blob([csv], { type: "text/csv" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `attendance-report-${monthYear}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
      toast({ title: "Report exported successfully" });
    } catch (error) {
      toast({ title: "Failed to export report", variant: "destructive" });
    }
  };

  const generateCSV = (data: AttendanceStats[]) => {
    const headers = [
      "Employee Name",
      "Department",
      "Total Working Days",
      "Present Days",
      "Absent Days",
      "Leave Days",
      "Total Working Hours",
      "Attendance %",
    ];

    const rows = data.map((emp) => [
      emp.employeeName || "",
      emp.department || "",
      emp.totalWorkingDays,
      emp.presentDays,
      emp.absentDays,
      emp.leaveDays,
      emp.totalWorkingHours.toFixed(2),
      emp.attendancePercentage,
    ]);

    const csvContent = [
      headers.join(","),
      ...rows.map((row) => row.map((cell) => `"${cell}"`).join(",")),
    ].join("\n");

    return csvContent;
  };

  const overallStats = {
    avgAttendance: filtered.length > 0
      ? (
          filtered.reduce((sum, emp) => sum + Number(emp.attendancePercentage), 0) /
          filtered.length
        ).toFixed(2)
      : 0,
    totalPresent: filtered.reduce((sum, emp) => sum + emp.presentDays, 0),
    totalAbsent: filtered.reduce((sum, emp) => sum + emp.absentDays, 0),
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance Report"
        description="Historical attendance data and analytics"
        action={
          <Button onClick={handleExport} variant="outline" size="sm">
            <Download className="mr-2 h-4 w-4" />
            Export
          </Button>
        }
      />

      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <div className="text-3xl font-bold text-blue-600">
                {overallStats.avgAttendance}%
              </div>
              <div className="text-sm text-gray-600 mt-1">Avg Attendance</div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <div className="text-3xl font-bold text-green-600">
                {overallStats.totalPresent}
              </div>
              <div className="text-sm text-gray-600 mt-1">Total Present Days</div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <div className="text-3xl font-bold text-red-600">
                {overallStats.totalAbsent}
              </div>
              <div className="text-sm text-gray-600 mt-1">Total Absent Days</div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <div className="text-3xl font-bold text-purple-600">
                {filtered.length}
              </div>
              <div className="text-sm text-gray-600 mt-1">Total Employees</div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle>Filters & Settings</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium mb-2">Month/Year</label>
              <Input
                type="month"
                value={monthYear}
                onChange={(e) => setMonthYear(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Search Employee</label>
              <Input
                placeholder="Search by name..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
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
            <div>
              <label className="block text-sm font-medium mb-2">Report Type</label>
              <Select value={reportFormat} onValueChange={setReportFormat}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="summary">Summary</SelectItem>
                  <SelectItem value="detailed">Detailed</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Report Table */}
      <Card>
        <CardHeader>
          <CardTitle>
            Attendance Report - {format(new Date(monthYear + "-01"), "MMMM yyyy")}
          </CardTitle>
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
                    <TableHead>Working Days</TableHead>
                    <TableHead>Present</TableHead>
                    <TableHead>Absent</TableHead>
                    <TableHead>Leave</TableHead>
                    <TableHead>Total Hours</TableHead>
                    <TableHead>Attendance %</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center text-gray-500">
                        No attendance records found
                      </TableCell>
                    </TableRow>
                  ) : (
                    filtered.map((record) => (
                      <TableRow key={record.employeeId}>
                        <TableCell className="font-medium">
                          {record.employeeName}
                        </TableCell>
                        <TableCell>{record.department}</TableCell>
                        <TableCell>{record.totalWorkingDays}</TableCell>
                        <TableCell>
                          <Badge variant="default" className="bg-green-600">
                            {record.presentDays}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant="destructive">
                            {record.absentDays}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary">
                            {record.leaveDays}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {record.totalWorkingHours.toFixed(1)} hrs
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              Number(record.attendancePercentage) >= 80
                                ? "default"
                                : Number(record.attendancePercentage) >= 60
                                ? "secondary"
                                : "destructive"
                            }
                          >
                            {record.attendancePercentage}%
                          </Badge>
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
