import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Form, FormControl, FormField, FormItem, FormLabel,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useForm } from "react-hook-form";
import { DollarSign, Play, Download, Loader2, Search, Calendar, Filter } from "lucide-react";
import { format, startOfMonth, endOfMonth } from "date-fns";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";

const statusColors: Record<string, string> = {
  draft: "bg-gray-500",
  locked: "bg-blue-500",
  processing: "bg-yellow-500",
  processed: "bg-orange-500",
  approved: "bg-green-500",
  cancelled: "bg-red-500",
};

export default function PayrollRunsPage() {
  const { toast } = useToast();
  const [runOpen, setRunOpen] = useState(false);
  const [preflightData, setPreflightData] = useState<any>(null);

  const { data: runs = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/payroll-runs"],
  });

  const form = useForm({
    defaultValues: {
      month: (new Date().getMonth() + 1).toString(),
      year: new Date().getFullYear().toString(),
      cutoffDate: format(new Date(), "yyyy-MM-dd"),
      workingDays: "22",
    },
  });

  const runMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/payroll-runs", {
        month: parseInt(data.month),
        year: parseInt(data.year),
        cutoffDate: data.cutoffDate,
        workingDays: parseInt(data.workingDays),
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/payroll-runs"] });
      toast({ title: "Payroll run initiated" });
      setRunOpen(false);
    },
    onError: (e: Error) => toast({ title: "Failed", description: e.message, variant: "destructive" }),
  });

  const checkPreflight = async () => {
    const values = form.getValues();
    try {
      // In a real app, we'd have a specific ID or a global preflight check
      // For now, let's assume we can check preflight for a proposed month/year
      // Since the API requires an ID, we'll skip for now or mock it if needed
      // Actually T003 says: GET /api/payroll/runs/:id/preflight
      // So we can only preflight after creation, or the task means we show it in the dialog
      // Let's assume we show it after creation in the detail page
    } catch (e) {}
  };

  return (
    <div className="p-6">
      <PageHeader title="Payroll Runs" description="Manage monthly payroll processing">
        <Button size="sm" onClick={() => setRunOpen(true)}>
          <Play className="w-4 h-4 mr-2" /> Initiate Payroll
        </Button>
      </PageHeader>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Total Runs</CardTitle></CardHeader>
          <CardContent><div className="text-2xl font-bold">{runs.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Approved</CardTitle></CardHeader>
          <CardContent><div className="text-2xl font-bold">{runs.filter(r => r.status === 'approved').length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Last Month Net</CardTitle></CardHeader>
          <CardContent><div className="text-2xl font-bold">₹0</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Active Employees</CardTitle></CardHeader>
          <CardContent><div className="text-2xl font-bold">--</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Month/Year</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Employees</TableHead>
                <TableHead>Gross</TableHead>
                <TableHead>Net</TableHead>
                <TableHead>CTC</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                [...Array(5)].map((_, i) => (
                  <TableRow key={i}>
                    {[...Array(7)].map((__, j) => <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>)}
                  </TableRow>
                ))
              ) : runs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                    No payroll runs found
                  </TableCell>
                </TableRow>
              ) : runs.map((run) => (
                <TableRow key={run.id} className="cursor-pointer hover:bg-muted/50">
                  <TableCell className="font-medium">
                    <Link href={`/payroll/run/${run.id}`}>
                      {format(new Date(run.year, run.month - 1, 1), "MMMM yyyy")}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Badge className={`${statusColors[run.status]} text-white`}>
                      {run.status}
                      {run.status === 'processing' && <Loader2 className="w-3 h-3 ml-1 animate-spin" />}
                    </Badge>
                  </TableCell>
                  <TableCell>{run.totalEmployees || 0}</TableCell>
                  <TableCell>₹{Number(run.totalGross || 0).toLocaleString()}</TableCell>
                  <TableCell>₹{Number(run.totalNet || 0).toLocaleString()}</TableCell>
                  <TableCell>₹{Number(run.totalCostToCompany || 0).toLocaleString()}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm" asChild>
                      <Link href={`/payroll/run/${run.id}`}>View Details</Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={runOpen} onOpenChange={setRunOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Initiate Payroll Run</DialogTitle></DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit((d) => runMutation.mutate(d))} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="month" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Month</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        {Array.from({ length: 12 }, (_, i) => (
                          <SelectItem key={i + 1} value={(i + 1).toString()}>
                            {format(new Date(2024, i, 1), "MMMM")}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormItem>
                )} />
                <FormField control={form.control} name="year" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Year</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        {[2024, 2025, 2026].map(y => <SelectItem key={y} value={y.toString()}>{y}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </FormItem>
                )} />
              </div>
              <FormField control={form.control} name="cutoffDate" render={({ field }) => (
                <FormItem>
                  <FormLabel>Cutoff Date</FormLabel>
                  <FormControl><Input type="date" {...field} /></FormControl>
                </FormItem>
              )} />
              <FormField control={form.control} name="workingDays" render={({ field }) => (
                <FormItem>
                  <FormLabel>Working Days Override</FormLabel>
                  <FormControl><Input type="number" {...field} /></FormControl>
                </FormItem>
              )} />

              <DialogFooter>
                <Button variant="outline" type="button" onClick={() => setRunOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={runMutation.isPending}>
                  {runMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Play className="w-4 h-4 mr-2" />}
                  Create Run
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
