import { useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormDescription } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Save, Loader2, CalendarOff } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface LeavePolicyForm {
  yearStart: string;
  accrualFrequency: string;
  maxCarryForward: string;
  applicationNoticeDays: string;
  allowHalfDay: boolean;
  excludeWeekends: boolean;
  excludeHolidays: boolean;
}

interface LeaveType {
  id: number;
  name: string;
  code: string;
  daysAllowed: number;
  isCarryForwardAllowed: boolean;
  maxCarryForwardDays: number;
  isPaid: boolean;
  isActive: boolean;
}

export default function SettingsLeavePage() {
  const { toast } = useToast();

  const { data: leaveTypes = [], isLoading: ltLoading } = useQuery<LeaveType[]>({
    queryKey: ["/api/leave/types"],
  });

  const { data: raw = {}, isLoading: settingsLoading } = useQuery<Record<string, any>>({
    queryKey: ["/api/settings/leave"],
  });

  const form = useForm<LeavePolicyForm>({
    defaultValues: {
      yearStart: "jan1", accrualFrequency: "monthly",
      maxCarryForward: "15", applicationNoticeDays: "1",
      allowHalfDay: true, excludeWeekends: true, excludeHolidays: true,
    },
  });

  useEffect(() => {
    if (Object.keys(raw).length > 0) {
      form.reset({
        yearStart: raw.yearStart ?? "jan1",
        accrualFrequency: raw.accrualFrequency ?? "monthly",
        maxCarryForward: String(raw.maxCarryForward ?? "15"),
        applicationNoticeDays: String(raw.applicationNoticeDays ?? "1"),
        allowHalfDay: raw.allowHalfDay === true || raw.allowHalfDay === "true",
        excludeWeekends: raw.excludeWeekends !== false && raw.excludeWeekends !== "false",
        excludeHolidays: raw.excludeHolidays !== false && raw.excludeHolidays !== "false",
      });
    }
  }, [raw]);

  const save = useMutation({
    mutationFn: async (d: LeavePolicyForm) => {
      const res = await apiRequest("PUT", "/api/settings/leave", d);
      return res.json();
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["/api/settings/leave"] }); toast({ title: "Leave policies saved" }); },
    onError: () => toast({ title: "Failed to save", variant: "destructive" }),
  });

  const isLoading = ltLoading || settingsLoading;
  if (isLoading) return <div className="p-6 space-y-4"><Skeleton className="h-8 w-64" /><Skeleton className="h-96 w-full" /></div>;

  return (
    <div className="p-6 max-w-4xl space-y-6">
      <PageHeader title="Leave Policies" description="Configure leave types and company-wide leave policy settings">
        <CalendarOff className="w-5 h-5 text-muted-foreground" />
      </PageHeader>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Leave Types</CardTitle>
          <CardDescription>Active leave types configured for your organization. Manage them in Leave → Leave Types.</CardDescription>
        </CardHeader>
        <CardContent>
          {Array.isArray(leaveTypes) && leaveTypes.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead className="text-right">Days/Year</TableHead>
                  <TableHead className="text-right">Max Carry Fwd</TableHead>
                  <TableHead>Paid</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {leaveTypes.map((lt) => (
                  <TableRow key={lt.id}>
                    <TableCell className="font-medium">{lt.name}</TableCell>
                    <TableCell className="font-mono text-sm">{lt.code}</TableCell>
                    <TableCell className="text-right">{lt.daysAllowed}</TableCell>
                    <TableCell className="text-right">{lt.isCarryForwardAllowed ? (lt.maxCarryForwardDays ?? "—") : "—"}</TableCell>
                    <TableCell>
                      <Badge variant={lt.isPaid ? "default" : "secondary"}>{lt.isPaid ? "Paid" : "Unpaid"}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={lt.isActive ? "default" : "outline"}>{lt.isActive ? "Active" : "Inactive"}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <p className="text-sm text-muted-foreground py-4 text-center">No leave types configured. Go to Leave → Leave Types to create them.</p>
          )}
        </CardContent>
      </Card>

      <Form {...form}>
        <form onSubmit={form.handleSubmit((d) => save.mutate(d))} className="space-y-6">
          <Card>
            <CardHeader><CardTitle className="text-base">Policy Settings</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField control={form.control} name="yearStart" render={({ field }) => (
                <FormItem><FormLabel>Leave Year Start</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value="jan1">January 1</SelectItem>
                      <SelectItem value="apr1">April 1</SelectItem>
                      <SelectItem value="custom">Custom</SelectItem>
                    </SelectContent>
                  </Select>
                </FormItem>
              )} />
              <FormField control={form.control} name="accrualFrequency" render={({ field }) => (
                <FormItem><FormLabel>Accrual Frequency</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value="monthly">Monthly</SelectItem>
                      <SelectItem value="quarterly">Quarterly</SelectItem>
                      <SelectItem value="upfront">Upfront (Full year)</SelectItem>
                    </SelectContent>
                  </Select>
                </FormItem>
              )} />
              <FormField control={form.control} name="maxCarryForward" render={({ field }) => (
                <FormItem>
                  <FormLabel>Max Carry Forward (days)</FormLabel>
                  <FormControl><Input {...field} type="number" min={0} /></FormControl>
                  <FormDescription>Global maximum, overridden per leave type</FormDescription>
                </FormItem>
              )} />
              <FormField control={form.control} name="applicationNoticeDays" render={({ field }) => (
                <FormItem>
                  <FormLabel>Application Notice (days before)</FormLabel>
                  <FormControl><Input {...field} type="number" min={0} /></FormControl>
                  <FormDescription>Minimum advance notice required</FormDescription>
                </FormItem>
              )} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Leave Calculation Rules</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {[
                { name: "allowHalfDay" as const, label: "Allow Half Day Leave", desc: "Employees can apply for half-day leaves" },
                { name: "excludeWeekends" as const, label: "Exclude Weekends", desc: "Weekends are not counted in leave duration" },
                { name: "excludeHolidays" as const, label: "Exclude Public Holidays", desc: "Public holidays are not counted in leave duration" },
              ].map(f => (
                <FormField key={f.name} control={form.control} name={f.name} render={({ field }) => (
                  <FormItem className="flex items-center justify-between rounded-lg border p-4">
                    <div>
                      <FormLabel className="text-base font-medium">{f.label}</FormLabel>
                      <FormDescription>{f.desc}</FormDescription>
                    </div>
                    <FormControl><Switch checked={field.value as boolean} onCheckedChange={field.onChange} /></FormControl>
                  </FormItem>
                )} />
              ))}
            </CardContent>
          </Card>

          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</> : <><Save className="w-4 h-4 mr-2" />Save Leave Policies</>}
          </Button>
        </form>
      </Form>
    </div>
  );
}
