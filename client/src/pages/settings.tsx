import { useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Form, FormControl, FormField, FormItem, FormLabel,
} from "@/components/ui/form";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { Save, Loader2 } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";

interface CompanySettingForm {
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  country: string;
  currency: string;
  timezone: string;
  financialYearStart: string;
  probationPeriodDays: string;
  noticePeriodDays: string;
  workingDays: string;
}

export default function CompanySettingsPage() {
  const { toast } = useToast();

  const { data: settings, isLoading } = useQuery<CompanySettingForm & { id: number }>({
    queryKey: ["/api/company-settings"],
  });

  const form = useForm<CompanySettingForm>({
    defaultValues: {
      name: "", email: "", phone: "", address: "", city: "",
      state: "", country: "India", currency: "INR", timezone: "Asia/Kolkata",
      financialYearStart: "4", probationPeriodDays: "90",
      noticePeriodDays: "30", workingDays: "5",
    },
  });

  useEffect(() => {
    if (settings) {
      form.reset({
        name: settings.name ?? "",
        email: settings.email ?? "",
        phone: settings.phone ?? "",
        address: settings.address ?? "",
        city: settings.city ?? "",
        state: settings.state ?? "",
        country: settings.country ?? "India",
        currency: settings.currency ?? "INR",
        timezone: settings.timezone ?? "Asia/Kolkata",
        financialYearStart: settings.financialYearStart?.toString() ?? "4",
        probationPeriodDays: settings.probationPeriodDays?.toString() ?? "90",
        noticePeriodDays: settings.noticePeriodDays?.toString() ?? "30",
        workingDays: settings.workingDays?.toString() ?? "5",
      });
    }
  }, [settings]);

  const saveMutation = useMutation({
    mutationFn: async (data: CompanySettingForm) => {
      const payload = {
        ...data,
        financialYearStart: parseInt(data.financialYearStart),
        probationPeriodDays: parseInt(data.probationPeriodDays),
        noticePeriodDays: parseInt(data.noticePeriodDays),
        workingDays: parseInt(data.workingDays),
      };
      const res = await apiRequest("PUT", "/api/company-settings", payload);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/company-settings"] });
      toast({ title: "Settings saved" });
    },
    onError: () => toast({ title: "Failed to save", variant: "destructive" }),
  });

  if (isLoading) return <div className="p-6"><Skeleton className="h-96 w-full" /></div>;

  return (
    <div className="p-6 max-w-3xl">
      <PageHeader title="Company Settings" description="Configure your organization settings" />

      <Form {...form}>
        <form onSubmit={form.handleSubmit((d) => saveMutation.mutate(d))} className="space-y-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Organization Details</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField control={form.control} name="name" render={({ field }) => (
                <FormItem><FormLabel>Company Name</FormLabel><FormControl><Input {...field} data-testid="input-company-name" /></FormControl></FormItem>
              )} />
              <FormField control={form.control} name="email" render={({ field }) => (
                <FormItem><FormLabel>Company Email</FormLabel><FormControl><Input {...field} type="email" /></FormControl></FormItem>
              )} />
              <FormField control={form.control} name="phone" render={({ field }) => (
                <FormItem><FormLabel>Phone</FormLabel><FormControl><Input {...field} /></FormControl></FormItem>
              )} />
              <FormField control={form.control} name="city" render={({ field }) => (
                <FormItem><FormLabel>City</FormLabel><FormControl><Input {...field} /></FormControl></FormItem>
              )} />
              <FormField control={form.control} name="state" render={({ field }) => (
                <FormItem><FormLabel>State</FormLabel><FormControl><Input {...field} /></FormControl></FormItem>
              )} />
              <FormField control={form.control} name="country" render={({ field }) => (
                <FormItem><FormLabel>Country</FormLabel><FormControl><Input {...field} /></FormControl></FormItem>
              )} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Regional Settings</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField control={form.control} name="currency" render={({ field }) => (
                <FormItem>
                  <FormLabel>Currency</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value="INR">INR (₹)</SelectItem>
                      <SelectItem value="USD">USD ($)</SelectItem>
                      <SelectItem value="EUR">EUR (€)</SelectItem>
                    </SelectContent>
                  </Select>
                </FormItem>
              )} />
              <FormField control={form.control} name="timezone" render={({ field }) => (
                <FormItem>
                  <FormLabel>Timezone</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value="Asia/Kolkata">Asia/Kolkata (IST)</SelectItem>
                      <SelectItem value="America/New_York">America/New_York (EST)</SelectItem>
                      <SelectItem value="Europe/London">Europe/London (GMT)</SelectItem>
                    </SelectContent>
                  </Select>
                </FormItem>
              )} />
              <FormField control={form.control} name="financialYearStart" render={({ field }) => (
                <FormItem>
                  <FormLabel>Financial Year Start</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      {["January","February","March","April","May","June","July","August","September","October","November","December"].map((m, i) => (
                        <SelectItem key={i+1} value={(i+1).toString()}>{m}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormItem>
              )} />
              <FormField control={form.control} name="workingDays" render={({ field }) => (
                <FormItem>
                  <FormLabel>Working Days per Week</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value="5">5 days (Mon-Fri)</SelectItem>
                      <SelectItem value="6">6 days (Mon-Sat)</SelectItem>
                    </SelectContent>
                  </Select>
                </FormItem>
              )} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">HR Policies</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField control={form.control} name="probationPeriodDays" render={({ field }) => (
                <FormItem><FormLabel>Probation Period (days)</FormLabel><FormControl><Input {...field} type="number" /></FormControl></FormItem>
              )} />
              <FormField control={form.control} name="noticePeriodDays" render={({ field }) => (
                <FormItem><FormLabel>Default Notice Period (days)</FormLabel><FormControl><Input {...field} type="number" /></FormControl></FormItem>
              )} />
            </CardContent>
          </Card>

          <Button type="submit" disabled={saveMutation.isPending} data-testid="button-save-settings">
            {saveMutation.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</> : <><Save className="w-4 h-4 mr-2" />Save Settings</>}
          </Button>
        </form>
      </Form>
    </div>
  );
}
