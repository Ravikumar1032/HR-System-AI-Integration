import { useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormDescription } from "@/components/ui/form";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { Save, Loader2, Clock } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface AttendanceForm {
  workHoursPerDay: string;
  workDays: string[];
  checkInGraceMinutes: string;
  lateMarkAfterMinutes: string;
  halfDayThresholdHours: string;
  autoCheckoutTime: string;
  overtimeEligibleAfterHours: string;
  regularizationAllowed: boolean;
  regularizationWindowDays: string;
  geoAttendance: boolean;
}

const WEEK_DAYS = [
  { id: "Mon", label: "Monday" },
  { id: "Tue", label: "Tuesday" },
  { id: "Wed", label: "Wednesday" },
  { id: "Thu", label: "Thursday" },
  { id: "Fri", label: "Friday" },
  { id: "Sat", label: "Saturday" },
  { id: "Sun", label: "Sunday" },
];

export default function SettingsAttendancePage() {
  const { toast } = useToast();

  const { data: raw = {}, isLoading } = useQuery<Record<string, any>>({
    queryKey: ["/api/settings/attendance"],
  });

  const form = useForm<AttendanceForm>({
    defaultValues: {
      workHoursPerDay: "8",
      workDays: ["Mon", "Tue", "Wed", "Thu", "Fri"],
      checkInGraceMinutes: "10",
      lateMarkAfterMinutes: "30",
      halfDayThresholdHours: "4",
      autoCheckoutTime: "",
      overtimeEligibleAfterHours: "9",
      regularizationAllowed: true,
      regularizationWindowDays: "3",
      geoAttendance: false,
    },
  });

  useEffect(() => {
    if (Object.keys(raw).length > 0) {
      let days = ["Mon", "Tue", "Wed", "Thu", "Fri"];
      try { if (raw.workDays) days = typeof raw.workDays === "string" ? JSON.parse(raw.workDays) : raw.workDays; } catch {}
      form.reset({
        workHoursPerDay: String(raw.workHoursPerDay ?? "8"),
        workDays: days,
        checkInGraceMinutes: String(raw.checkInGraceMinutes ?? "10"),
        lateMarkAfterMinutes: String(raw.lateMarkAfterMinutes ?? "30"),
        halfDayThresholdHours: String(raw.halfDayThresholdHours ?? "4"),
        autoCheckoutTime: raw.autoCheckoutTime ?? "",
        overtimeEligibleAfterHours: String(raw.overtimeEligibleAfterHours ?? "9"),
        regularizationAllowed: raw.regularizationAllowed === true || raw.regularizationAllowed === "true",
        regularizationWindowDays: String(raw.regularizationWindowDays ?? "3"),
        geoAttendance: raw.geoAttendance === true || raw.geoAttendance === "true",
      });
    }
  }, [raw]);

  const regularizationAllowed = form.watch("regularizationAllowed");

  const save = useMutation({
    mutationFn: async (d: AttendanceForm) => {
      const payload = { ...d, workDays: JSON.stringify(d.workDays) };
      const res = await apiRequest("PUT", "/api/settings/attendance", payload);
      return res.json();
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["/api/settings/attendance"] }); toast({ title: "Attendance rules saved" }); },
    onError: () => toast({ title: "Failed to save", variant: "destructive" }),
  });

  if (isLoading) return <div className="p-6 space-y-4"><Skeleton className="h-8 w-64" /><Skeleton className="h-96 w-full" /></div>;

  return (
    <div className="p-6 max-w-3xl space-y-6">
      <PageHeader title="Attendance Rules" description="Configure work hours, grace periods, and attendance policies">
        <Clock className="w-5 h-5 text-muted-foreground" />
      </PageHeader>

      <Form {...form}>
        <form onSubmit={form.handleSubmit((d) => save.mutate(d))} className="space-y-6">
          <Card>
            <CardHeader><CardTitle className="text-base">Work Schedule</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <FormField control={form.control} name="workHoursPerDay" render={({ field }) => (
                <FormItem>
                  <FormLabel>Work Hours Per Day</FormLabel>
                  <FormControl><Input {...field} type="number" min={1} max={24} step={0.5} className="max-w-[160px]" /></FormControl>
                </FormItem>
              )} />

              <FormField control={form.control} name="workDays" render={() => (
                <FormItem>
                  <FormLabel>Working Days</FormLabel>
                  <div className="flex flex-wrap gap-3 mt-2">
                    {WEEK_DAYS.map(day => (
                      <FormField key={day.id} control={form.control} name="workDays" render={({ field }) => (
                        <FormItem className="flex items-center gap-2">
                          <FormControl>
                            <Checkbox
                              checked={field.value?.includes(day.id)}
                              onCheckedChange={(checked) => {
                                const cur = field.value ?? [];
                                field.onChange(checked ? [...cur, day.id] : cur.filter(d => d !== day.id));
                              }}
                            />
                          </FormControl>
                          <FormLabel className="font-normal cursor-pointer">{day.label}</FormLabel>
                        </FormItem>
                      )} />
                    ))}
                  </div>
                </FormItem>
              )} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Timing Rules</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField control={form.control} name="checkInGraceMinutes" render={({ field }) => (
                <FormItem>
                  <FormLabel>Check-in Grace Period (minutes)</FormLabel>
                  <FormControl><Input {...field} type="number" min={0} /></FormControl>
                  <FormDescription>Grace window after shift start before marking late</FormDescription>
                </FormItem>
              )} />
              <FormField control={form.control} name="lateMarkAfterMinutes" render={({ field }) => (
                <FormItem>
                  <FormLabel>Late Mark After (minutes)</FormLabel>
                  <FormControl><Input {...field} type="number" min={0} /></FormControl>
                  <FormDescription>Minutes after shift start to flag as late</FormDescription>
                </FormItem>
              )} />
              <FormField control={form.control} name="halfDayThresholdHours" render={({ field }) => (
                <FormItem>
                  <FormLabel>Half Day Threshold (hours)</FormLabel>
                  <FormControl><Input {...field} type="number" min={0} step={0.5} /></FormControl>
                  <FormDescription>If worked less than this, marked as half day</FormDescription>
                </FormItem>
              )} />
              <FormField control={form.control} name="overtimeEligibleAfterHours" render={({ field }) => (
                <FormItem>
                  <FormLabel>Overtime After (hours)</FormLabel>
                  <FormControl><Input {...field} type="number" min={0} step={0.5} /></FormControl>
                  <FormDescription>Hours worked before overtime kicks in</FormDescription>
                </FormItem>
              )} />
              <FormField control={form.control} name="autoCheckoutTime" render={({ field }) => (
                <FormItem>
                  <FormLabel>Auto Check-out Time (optional)</FormLabel>
                  <FormControl><Input {...field} type="time" /></FormControl>
                  <FormDescription>Auto-close attendance at this time if not checked out</FormDescription>
                </FormItem>
              )} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Regularization & Other Settings</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <FormField control={form.control} name="regularizationAllowed" render={({ field }) => (
                <FormItem className="flex items-center justify-between rounded-lg border p-4">
                  <div>
                    <FormLabel className="text-base font-medium">Allow Attendance Regularization</FormLabel>
                    <FormDescription>Employees can request corrections to attendance records</FormDescription>
                  </div>
                  <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                </FormItem>
              )} />
              {regularizationAllowed && (
                <FormField control={form.control} name="regularizationWindowDays" render={({ field }) => (
                  <FormItem className="pl-4">
                    <FormLabel>Regularization Window (days)</FormLabel>
                    <FormControl><Input {...field} type="number" min={1} className="max-w-[160px]" /></FormControl>
                    <FormDescription>How many past days can be regularized</FormDescription>
                  </FormItem>
                )} />
              )}
              <FormField control={form.control} name="geoAttendance" render={({ field }) => (
                <FormItem className="flex items-center justify-between rounded-lg border p-4">
                  <div>
                    <FormLabel className="text-base font-medium">Geo-fenced Attendance</FormLabel>
                    <FormDescription>Restrict check-in to office location (coming soon)</FormDescription>
                  </div>
                  <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                </FormItem>
              )} />
            </CardContent>
          </Card>

          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</> : <><Save className="w-4 h-4 mr-2" />Save Attendance Rules</>}
          </Button>
        </form>
      </Form>
    </div>
  );
}
