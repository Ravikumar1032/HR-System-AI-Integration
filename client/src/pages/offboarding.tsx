import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Form, FormControl, FormField, FormItem, FormLabel,
} from "@/components/ui/form";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { Plus, UserMinus, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";

interface ExitRecord {
  id: number;
  employeeId: number;
  resignationDate: string;
  lastWorkingDate?: string;
  noticePeriodDays?: number;
  reason?: string;
  exitType?: string;
  status: string;
  employeeName?: string;
}

const statusColors: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  pending: "secondary", notice_period: "secondary", completed: "default",
};

const exitTypes = ["resignation", "termination", "retirement", "absconding"];

export default function OffboardingPage() {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);

  const { data: records = [], isLoading } = useQuery<ExitRecord[]>({ queryKey: ["/api/exit-records"] });
  const { data: employees = [] } = useQuery<{ id: number; firstName: string; lastName: string; empId: string }[]>({ queryKey: ["/api/employees"] });

  const form = useForm({
    defaultValues: { employeeId: "", resignationDate: "", lastWorkingDate: "", noticePeriodDays: "30", exitType: "resignation", reason: "" },
  });

  const createMutation = useMutation({
    mutationFn: async (data: Record<string, string>) => {
      const res = await apiRequest("POST", "/api/exit-records", {
        ...data,
        employeeId: parseInt(data.employeeId),
        noticePeriodDays: parseInt(data.noticePeriodDays),
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/exit-records"] });
      toast({ title: "Offboarding initiated" });
      setOpen(false); form.reset();
    },
    onError: () => toast({ title: "Failed", variant: "destructive" }),
  });

  const completeMutation = useMutation({
    mutationFn: (id: number) => apiRequest("PATCH", `/api/exit-records/${id}/complete`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/exit-records"] });
      toast({ title: "Offboarding completed" });
    },
  });

  return (
    <div className="p-6">
      <PageHeader title="Offboarding" description={`${records.length} records`}>
        <Button size="sm" onClick={() => setOpen(true)} data-testid="button-initiate-offboarding">
          <Plus className="w-4 h-4 mr-2" />Initiate Offboarding
        </Button>
      </PageHeader>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Resignation Date</TableHead>
                <TableHead>Last Working Day</TableHead>
                <TableHead>Exit Type</TableHead>
                <TableHead>Notice Period</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-24" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                [...Array(3)].map((_, i) => <TableRow key={i}>{[...Array(7)].map((__, j) => <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>)}</TableRow>)
              ) : records.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-12">
                    <UserMinus className="w-10 h-10 mx-auto mb-2 opacity-30 text-muted-foreground" />
                    <p className="text-muted-foreground">No offboarding records</p>
                  </TableCell>
                </TableRow>
              ) : records.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Avatar className="w-7 h-7">
                        <AvatarFallback className="text-xs bg-destructive/10 text-destructive">{(r.employeeName ?? "?").slice(0, 2).toUpperCase()}</AvatarFallback>
                      </Avatar>
                      <span className="font-medium text-sm">{r.employeeName ?? `Employee #${r.employeeId}`}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-sm">{format(new Date(r.resignationDate), "MMM d, yyyy")}</TableCell>
                  <TableCell className="text-sm">{r.lastWorkingDate ? format(new Date(r.lastWorkingDate), "MMM d, yyyy") : "—"}</TableCell>
                  <TableCell className="capitalize text-sm">{r.exitType?.replace("_", " ") ?? "—"}</TableCell>
                  <TableCell className="text-sm">{r.noticePeriodDays ?? 30} days</TableCell>
                  <TableCell><Badge variant={statusColors[r.status]} className="capitalize text-xs">{r.status.replace("_", " ")}</Badge></TableCell>
                  <TableCell>
                    {r.status !== "completed" && (
                      <Button variant="outline" size="sm" onClick={() => completeMutation.mutate(r.id)}>Complete</Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Initiate Offboarding</DialogTitle></DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit((d) => createMutation.mutate(d))} className="space-y-4">
              <FormField control={form.control} name="employeeId" render={({ field }) => (
                <FormItem>
                  <FormLabel>Employee</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl><SelectTrigger><SelectValue placeholder="Select employee" /></SelectTrigger></FormControl>
                    <SelectContent>{employees.map(e => <SelectItem key={e.id} value={e.id.toString()}>{e.firstName} {e.lastName} ({e.empId})</SelectItem>)}</SelectContent>
                  </Select>
                </FormItem>
              )} />
              <div className="grid grid-cols-2 gap-3">
                <FormField control={form.control} name="resignationDate" render={({ field }) => (
                  <FormItem><FormLabel>Resignation Date *</FormLabel><FormControl><Input {...field} type="date" /></FormControl></FormItem>
                )} />
                <FormField control={form.control} name="lastWorkingDate" render={({ field }) => (
                  <FormItem><FormLabel>Last Working Date</FormLabel><FormControl><Input {...field} type="date" /></FormControl></FormItem>
                )} />
                <FormField control={form.control} name="noticePeriodDays" render={({ field }) => (
                  <FormItem><FormLabel>Notice Period (days)</FormLabel><FormControl><Input {...field} type="number" /></FormControl></FormItem>
                )} />
                <FormField control={form.control} name="exitType" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Exit Type</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>{exitTypes.map(t => <SelectItem key={t} value={t} className="capitalize">{t.replace("_", " ")}</SelectItem>)}</SelectContent>
                    </Select>
                  </FormItem>
                )} />
              </div>
              <FormField control={form.control} name="reason" render={({ field }) => (
                <FormItem><FormLabel>Reason / Notes</FormLabel><FormControl><Textarea {...field} rows={2} /></FormControl></FormItem>
              )} />
              <DialogFooter>
                <Button variant="outline" type="button" onClick={() => setOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Initiate"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
