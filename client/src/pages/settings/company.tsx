import { useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Save, Loader2, Building2 } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface CompanyForm {
  name: string; email: string; phone: string; website: string;
  address: string; city: string; state: string; country: string;
  gstin: string; cin: string; pan: string;
  currency: string; timezone: string;
  financialYearStart: string;
  probationPeriodDays: string; noticePeriodDays: string; workingDays: string;
}

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

export default function SettingsCompanyPage() {
  const { toast } = useToast();
  const { data, isLoading } = useQuery<CompanyForm & { id: number }>({ queryKey: ["/api/company-settings"] });

  const form = useForm<CompanyForm>({
    defaultValues: {
      name: "", email: "", phone: "", website: "",
      address: "", city: "", state: "", country: "India",
      gstin: "", cin: "", pan: "",
      currency: "INR", timezone: "Asia/Kolkata",
      financialYearStart: "4", probationPeriodDays: "90",
      noticePeriodDays: "30", workingDays: "5",
    },
  });

  useEffect(() => {
    if (data) form.reset({
      name: data.name ?? "",
      email: (data as any).email ?? "",
      phone: (data as any).phone ?? "",
      website: (data as any).website ?? "",
      address: (data as any).address ?? "",
      city: (data as any).city ?? "",
      state: (data as any).state ?? "",
      country: (data as any).country ?? "India",
      gstin: (data as any).gstin ?? "",
      cin: (data as any).cin ?? "",
      pan: (data as any).pan ?? "",
      currency: (data as any).currency ?? "INR",
      timezone: (data as any).timezone ?? "Asia/Kolkata",
      financialYearStart: String((data as any).financialYearStart ?? 4),
      probationPeriodDays: String((data as any).probationPeriodDays ?? 90),
      noticePeriodDays: String((data as any).noticePeriodDays ?? 30),
      workingDays: String((data as any).workingDays ?? 5),
    });
  }, [data]);

  const save = useMutation({
    mutationFn: async (d: CompanyForm) => {
      const res = await apiRequest("PUT", "/api/company-settings", {
        ...d,
        financialYearStart: parseInt(d.financialYearStart),
        probationPeriodDays: parseInt(d.probationPeriodDays),
        noticePeriodDays: parseInt(d.noticePeriodDays),
        workingDays: parseInt(d.workingDays),
      });
      return res.json();
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["/api/company-settings"] }); toast({ title: "Company profile saved" }); },
    onError: () => toast({ title: "Failed to save", variant: "destructive" }),
  });

  if (isLoading) return <div className="p-6 space-y-4"><Skeleton className="h-8 w-64" /><Skeleton className="h-64 w-full" /></div>;

  return (
    <div className="p-6 max-w-4xl space-y-6">
      <PageHeader title="Company Profile" description="Manage your organization's core details and HR policies">
        <Building2 className="w-5 h-5 text-muted-foreground" />
      </PageHeader>

      <Form {...form}>
        <form onSubmit={form.handleSubmit((d) => save.mutate(d))} className="space-y-6">
          <Card>
            <CardHeader><CardTitle className="text-base">Organization Details</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                { name: "name" as const, label: "Company Name" },
                { name: "email" as const, label: "Email", type: "email" },
                { name: "phone" as const, label: "Phone" },
                { name: "website" as const, label: "Website" },
              ].map(f => (
                <FormField key={f.name} control={form.control} name={f.name} render={({ field }) => (
                  <FormItem><FormLabel>{f.label}</FormLabel><FormControl><Input {...field} type={f.type} /></FormControl><FormMessage /></FormItem>
                )} />
              ))}
              <FormField control={form.control} name="address" render={({ field }) => (
                <FormItem className="sm:col-span-2"><FormLabel>Address</FormLabel><FormControl><Textarea {...field} rows={2} /></FormControl></FormItem>
              )} />
              {[
                { name: "city" as const, label: "City" },
                { name: "state" as const, label: "State" },
                { name: "country" as const, label: "Country" },
              ].map(f => (
                <FormField key={f.name} control={form.control} name={f.name} render={({ field }) => (
                  <FormItem><FormLabel>{f.label}</FormLabel><FormControl><Input {...field} /></FormControl></FormItem>
                )} />
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Tax & Registration</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                { name: "gstin" as const, label: "GSTIN" },
                { name: "cin" as const, label: "CIN" },
                { name: "pan" as const, label: "PAN" },
              ].map(f => (
                <FormField key={f.name} control={form.control} name={f.name} render={({ field }) => (
                  <FormItem><FormLabel>{f.label}</FormLabel><FormControl><Input {...field} className="font-mono uppercase" /></FormControl></FormItem>
                )} />
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Regional & Financial Settings</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
              <FormField control={form.control} name="timezone" render={({ field }) => (
                <FormItem><FormLabel>Timezone</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value="Asia/Kolkata">Asia/Kolkata (IST)</SelectItem>
                      <SelectItem value="America/New_York">America/New_York (EST)</SelectItem>
                      <SelectItem value="Europe/London">Europe/London (GMT)</SelectItem>
                      <SelectItem value="Asia/Dubai">Asia/Dubai (GST)</SelectItem>
                      <SelectItem value="Asia/Singapore">Asia/Singapore (SGT)</SelectItem>
                    </SelectContent>
                  </Select>
                </FormItem>
              )} />
              <FormField control={form.control} name="financialYearStart" render={({ field }) => (
                <FormItem><FormLabel>Financial Year Start</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>{MONTHS.map((m, i) => <SelectItem key={i + 1} value={String(i + 1)}>{m}</SelectItem>)}</SelectContent>
                  </Select>
                </FormItem>
              )} />
              <FormField control={form.control} name="workingDays" render={({ field }) => (
                <FormItem><FormLabel>Working Days / Week</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value="5">5 days (Mon–Fri)</SelectItem>
                      <SelectItem value="6">6 days (Mon–Sat)</SelectItem>
                    </SelectContent>
                  </Select>
                </FormItem>
              )} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">HR Policies</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField control={form.control} name="probationPeriodDays" render={({ field }) => (
                <FormItem><FormLabel>Probation Period (days)</FormLabel><FormControl><Input {...field} type="number" min={0} /></FormControl></FormItem>
              )} />
              <FormField control={form.control} name="noticePeriodDays" render={({ field }) => (
                <FormItem><FormLabel>Default Notice Period (days)</FormLabel><FormControl><Input {...field} type="number" min={0} /></FormControl></FormItem>
              )} />
            </CardContent>
          </Card>

          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</> : <><Save className="w-4 h-4 mr-2" />Save Company Profile</>}
          </Button>
        </form>
      </Form>
    </div>
  );
}
