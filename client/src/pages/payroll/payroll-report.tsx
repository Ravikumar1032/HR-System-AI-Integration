import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Tabs, TabsList, TabsTrigger, TabsContent,
} from "@/components/ui/tabs";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Download, FileText, BarChart, Search, Filter } from "lucide-react";
import { format } from "date-fns";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";

export default function PayrollReportPage() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("salary_register");

  const { data: reportData = [], isLoading } = useQuery<any[]>({
    queryKey: [`/api/payroll/report`, activeTab],
  });

  return (
    <div className="p-6">
      <PageHeader title="Payroll Reports" description="Comprehensive payroll and compliance reporting">
        <Button size="sm" onClick={() => toast({ title: "Downloading CSV..." })}>
          <Download className="w-4 h-4 mr-2" /> Export to CSV
        </Button>
      </PageHeader>

      <div className="flex gap-4 mb-6">
        <div className="w-48 space-y-2">
          <label className="text-[10px] uppercase font-bold text-muted-foreground">Financial Year</label>
          <Select defaultValue="2025-26">
             <SelectTrigger><SelectValue /></SelectTrigger>
             <SelectContent><SelectItem value="2025-26">FY 2025-26</SelectItem><SelectItem value="2024-25">FY 2024-25</SelectItem></SelectContent>
          </Select>
        </div>
        <div className="w-48 space-y-2">
           <label className="text-[10px] uppercase font-bold text-muted-foreground">Month</label>
           <Select defaultValue="02">
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Array.from({ length: 12 }, (_, i) => (
                   <SelectItem key={i + 1} value={(i + 1).toString().padStart(2, '0')}>
                      {format(new Date(2024, i, 1), "MMMM")}
                   </SelectItem>
                ))}
              </SelectContent>
           </Select>
        </div>
        <div className="flex-1 space-y-2">
           <label className="text-[10px] uppercase font-bold text-muted-foreground">Search</label>
           <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
              <Input className="pl-9 h-10" placeholder="Search by employee name or ID..." />
           </div>
        </div>
      </div>

      <Tabs defaultValue="salary_register" onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="bg-muted p-1">
          <TabsTrigger value="salary_register">Salary Register</TabsTrigger>
          <TabsTrigger value="pf_report">PF Report</TabsTrigger>
          <TabsTrigger value="esi_report">ESI Report</TabsTrigger>
          <TabsTrigger value="tds_report">TDS Report</TabsTrigger>
          <TabsTrigger value="variance">Variance</TabsTrigger>
          <TabsTrigger value="cost_center">Cost Center</TabsTrigger>
        </TabsList>

        <TabsContent value="salary_register">
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Basic</TableHead>
                  <TableHead>HRA</TableHead>
                  <TableHead>Special</TableHead>
                  <TableHead>Gross</TableHead>
                  <TableHead>PF (Emp)</TableHead>
                  <TableHead>TDS</TableHead>
                  <TableHead>Net Pay</TableHead>
                  <TableHead>CTC</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  [...Array(5)].map((_, i) => (
                    <TableRow key={i}>
                      {[...Array(9)].map((__, j) => <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>)}
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-12 text-muted-foreground">
                      No report data available for the selected period
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        <TabsContent value="pf_report">
           <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>UAN</TableHead>
                  <TableHead>PF Wages</TableHead>
                  <TableHead>Employee PF (12%)</TableHead>
                  <TableHead>Employer PF (3.67%)</TableHead>
                  <TableHead>EPS (8.33%)</TableHead>
                  <TableHead>Total PF</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                 <TableRow><TableCell colSpan={7} className="text-center py-12">Select a month to see PF ECR data</TableCell></TableRow>
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        <TabsContent value="variance">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
            <Card className="bg-red-50 border-red-100 p-4">
               <p className="text-xs uppercase font-bold text-red-600">Cost Increase</p>
               <p className="text-2xl font-bold text-red-700">₹0</p>
               <p className="text-[10px] text-red-500">vs last month</p>
            </Card>
            <Card className="bg-green-50 border-green-100 p-4">
               <p className="text-xs uppercase font-bold text-green-600">New Joiners</p>
               <p className="text-2xl font-bold text-green-700">0</p>
               <p className="text-[10px] text-green-500">added this month</p>
            </Card>
            <Card className="bg-blue-50 border-blue-100 p-4">
               <p className="text-xs uppercase font-bold text-blue-600">Net Variance</p>
               <p className="text-2xl font-bold text-blue-700">0%</p>
               <p className="text-[10px] text-blue-500">stable</p>
            </Card>
          </div>
          <Card className="h-40 flex items-center justify-center text-muted-foreground border-dashed">
             <BarChart className="w-8 h-8 mr-2 opacity-20" />
             <span>Variance data visualization will appear here</span>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
