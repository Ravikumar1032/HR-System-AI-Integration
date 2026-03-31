import { useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormDescription } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Save, Loader2, Wallet } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface PayrollForm {
  cycleStartDay: string;
  currency: string;
  payslipFormat: string;
  pfApplicable: boolean;
  pfPercent: string;
  esiApplicable: boolean;
  esiPercent: string;
  professionalTax: boolean;
  professionalTaxState: string;
  overtimeRate: string;
  bonusMonth: string;
}

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const PT_STATES = ["Andhra Pradesh","Karnataka","Kerala","Maharashtra","Tamil Nadu","West Bengal","Telangana","Gujarat","Odisha","Assam","Bihar","Madhya Pradesh","Meghalaya","Sikkim","Tripura"];

export default function SettingsPayrollPage() {
  const { toast } = useToast();

  const { data: raw = {}, isLoading } = useQuery<Record<string, any>>({
    queryKey: ["/api/settings/payroll"],
  });

  const form = useForm<PayrollForm>({
    defaultValues: {
      cycleStartDay: "1", currency: "INR", payslipFormat: "standard",
      pfApplicable: false, pfPercent: "12",
      esiApplicable: false, esiPercent: "0.75",
      professionalTax: false, professionalTaxState: "Karnataka",
      overtimeRate: "1.5", bonusMonth: "3",
    },
  });

  useEffect(() => {
    if (Object.keys(raw).length > 0) {
      form.reset({
        cycleStartDay: String(raw.cycleStartDay ?? "1"),
        currency: raw.currency ?? "INR",
        payslipFormat: raw.payslipFormat ?? "standard",
        pfApplicable: raw.pfApplicable === true || raw.pfApplicable === "true",
        pfPercent: String(raw.pfPercent ?? "12"),
        esiApplicable: raw.esiApplicable === true || raw.esiApplicable === "true",
        esiPercent: String(raw.esiPercent ?? "0.75"),
        professionalTax: raw.professionalTax === true || raw.professionalTax === "true",
        professionalTaxState: raw.professionalTaxState ?? "Karnataka",
        overtimeRate: String(raw.overtimeRate ?? "1.5"),
        bonusMonth: String(raw.bonusMonth ?? "3"),
      });
    }
  }, [raw]);

  const pfApplicable = form.watch("pfApplicable");
  const esiApplicable = form.watch("esiApplicable");
  const ptApplicable = form.watch("professionalTax");

  const save = useMutation({
    mutationFn: async (d: PayrollForm) => {
      const res = await apiRequest("PUT", "/api/settings/payroll", d);
      return res.json();
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["/api/settings/payroll"] }); toast({ title: "Payroll settings saved" }); },
    onError: () => toast({ title: "Failed to save", variant: "destructive" }),
  });

  if (isLoading) return <div className="p-6 space-y-4"><Skeleton className="h-8 w-64" /><Skeleton className="h-96 w-full" /></div>;

  return (
    <div className="p-6 max-w-3xl space-y-6">
      <PageHeader title="Payroll Config" description="Configure payroll cycle, taxes, and statutory deductions">
        <Wallet className="w-5 h-5 text-muted-foreground" />
      </PageHeader>

      <Form {...form}>
        <form onSubmit={form.handleSubmit((d) => save.mutate(d))} className="space-y-6">
          <Card>
            <CardHeader><CardTitle className="text-base">Payroll Cycle</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField control={form.control} name="cycleStartDay" render={({ field }) => (
                <FormItem>
                  <FormLabel>Cycle Start Day (1–28)</FormLabel>
                  <FormControl><Input {...field} type="number" min={1} max={28} /></FormControl>
                  <FormDescription>Day of month payroll period starts</FormDescription>
                </FormItem>
              )} />
              <FormField control={form.control} name="currency" render={({ field }) => (
                <FormItem><FormLabel>Currency</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value="INR">INR (₹)</SelectItem>
                      <SelectItem value="USD">USD ($)</SelectItem>
                      <SelectItem value="AED">AED (د.إ)</SelectItem>
                      <SelectItem value="SGD">SGD (S$)</SelectItem>
                    </SelectContent>
                  </Select>
                </FormItem>
              )} />
              <FormField control={form.control} name="payslipFormat" render={({ field }) => (
                <FormItem><FormLabel>Payslip Format</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value="standard">Standard</SelectItem>
                      <SelectItem value="detailed">Detailed</SelectItem>
                    </SelectContent>
                  </Select>
                </FormItem>
              )} />
              <FormField control={form.control} name="overtimeRate" render={({ field }) => (
                <FormItem><FormLabel>Overtime Rate</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value="1">1× (Regular)</SelectItem>
                      <SelectItem value="1.5">1.5× (Standard)</SelectItem>
                      <SelectItem value="2">2× (Double)</SelectItem>
                    </SelectContent>
                  </Select>
                </FormItem>
              )} />
              <FormField control={form.control} name="bonusMonth" render={({ field }) => (
                <FormItem><FormLabel>Bonus Month</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>{MONTHS.map((m, i) => <SelectItem key={i + 1} value={String(i + 1)}>{m}</SelectItem>)}</SelectContent>
                  </Select>
                </FormItem>
              )} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Statutory Deductions</CardTitle>
              <CardDescription>Configure PF, ESI, and Professional Tax applicability</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-3">
                <FormField control={form.control} name="pfApplicable" render={({ field }) => (
                  <FormItem className="flex items-center justify-between rounded-lg border p-4">
                    <div>
                      <FormLabel className="text-base font-medium">Provident Fund (PF)</FormLabel>
                      <FormDescription>Enable PF deduction for applicable employees</FormDescription>
                    </div>
                    <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                  </FormItem>
                )} />
                {pfApplicable && (
                  <FormField control={form.control} name="pfPercent" render={({ field }) => (
                    <FormItem className="pl-4"><FormLabel>Employee PF Contribution (%)</FormLabel>
                      <FormControl><Input {...field} type="number" min={0} max={100} step={0.01} className="max-w-[200px]" /></FormControl>
                    </FormItem>
                  )} />
                )}
              </div>

              <Separator />

              <div className="space-y-3">
                <FormField control={form.control} name="esiApplicable" render={({ field }) => (
                  <FormItem className="flex items-center justify-between rounded-lg border p-4">
                    <div>
                      <FormLabel className="text-base font-medium">ESI (Employee State Insurance)</FormLabel>
                      <FormDescription>Enable ESI for employees earning below threshold</FormDescription>
                    </div>
                    <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                  </FormItem>
                )} />
                {esiApplicable && (
                  <FormField control={form.control} name="esiPercent" render={({ field }) => (
                    <FormItem className="pl-4"><FormLabel>Employee ESI Contribution (%)</FormLabel>
                      <FormControl><Input {...field} type="number" min={0} max={100} step={0.01} className="max-w-[200px]" /></FormControl>
                    </FormItem>
                  )} />
                )}
              </div>

              <Separator />

              <div className="space-y-3">
                <FormField control={form.control} name="professionalTax" render={({ field }) => (
                  <FormItem className="flex items-center justify-between rounded-lg border p-4">
                    <div>
                      <FormLabel className="text-base font-medium">Professional Tax (PT)</FormLabel>
                      <FormDescription>State-based professional tax deduction</FormDescription>
                    </div>
                    <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                  </FormItem>
                )} />
                {ptApplicable && (
                  <FormField control={form.control} name="professionalTaxState" render={({ field }) => (
                    <FormItem className="pl-4"><FormLabel>State</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl><SelectTrigger className="max-w-[260px]"><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>{PT_STATES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                      </Select>
                    </FormItem>
                  )} />
                )}
              </div>
            </CardContent>
          </Card>

          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</> : <><Save className="w-4 h-4 mr-2" />Save Payroll Config</>}
          </Button>
        </form>
      </Form>
    </div>
  );
}
