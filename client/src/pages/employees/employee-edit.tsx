import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useLocation, useParams, Link } from "wouter";
import { useEffect } from "react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Form, FormControl, FormField, FormItem, FormLabel, FormMessage,
} from "@/components/ui/form";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { apiRequest, authFetch, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Loader2, ArrowLeft } from "lucide-react";
import type { Department, Designation, Employee } from "@shared/schema";
import { Skeleton } from "@/components/ui/skeleton";

const formSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  email: z.string().email(),
  phone: z.string().optional(),
  gender: z.string().optional(),
  dateOfBirth: z.string().optional(),
  departmentId: z.string().optional(),
  designationId: z.string().optional(),
  joiningDate: z.string().optional(),
  ctc: z.string().optional(),
  status: z.string().default("active"),
  address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  emergencyContact: z.string().optional(),
  emergencyPhone: z.string().optional(),
  bloodGroup: z.string().optional(),
  panNumber: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

export default function EmployeeEdit() {
  const params = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const { toast } = useToast();

  const { data: emp, isLoading } = useQuery<Employee>({
    queryKey: ["/api/employees", parseInt(params.id)],
    queryFn: () => authFetch(`/api/employees/${params.id}`),
  });

  const { data: departments = [] } = useQuery<Department[]>({ queryKey: ["/api/departments"] });
  const { data: designations = [] } = useQuery<Designation[]>({ queryKey: ["/api/designations"] });

  const form = useForm<FormValues>({ resolver: zodResolver(formSchema), defaultValues: { status: "active" } });

  useEffect(() => {
    if (emp) {
      const ec = emp.emergencyContact as any;
      form.reset({
        firstName: emp.firstName,
        lastName: emp.lastName,
        email: emp.email,
        phone: emp.phone ?? "",
        gender: emp.gender ?? "",
        dateOfBirth: emp.dob ?? "",
        departmentId: emp.departmentId?.toString() ?? "",
        designationId: emp.designationId?.toString() ?? "",
        joiningDate: emp.joiningDate ?? "",
        ctc: emp.ctc?.toString() ?? "",
        status: emp.status,
        address: emp.city ?? "",
        city: emp.city ?? "",
        state: emp.state ?? "",
        emergencyContact: ec?.name ?? "",
        emergencyPhone: ec?.phone ?? "",
        bloodGroup: emp.bloodGroup ?? "",
        panNumber: emp.panNumber ?? "",
      });
    }
  }, [emp]);

  const updateMutation = useMutation({
    mutationFn: async (data: FormValues) => {
      const { dateOfBirth, emergencyContact, emergencyPhone, address, ...rest } = data;
      const payload = {
        ...rest,
        dob: dateOfBirth || null,
        departmentId: data.departmentId ? parseInt(data.departmentId) : null,
        designationId: data.designationId ? parseInt(data.designationId) : null,
        emergencyContact: { name: emergencyContact, phone: emergencyPhone },
      };
      const res = await apiRequest("PUT", `/api/employees/${params.id}`, payload);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/employees"] });
      queryClient.invalidateQueries({ queryKey: ["/api/employees", parseInt(params.id)] });
      toast({ title: "Employee updated successfully" });
      navigate(`/employees/${params.id}`);
    },
    onError: () => {
      toast({ title: "Failed to update", variant: "destructive" });
    },
  });

  if (isLoading) return <div className="p-6"><Skeleton className="h-64 w-full" /></div>;

  return (
    <div className="p-6 max-w-4xl">
      <PageHeader title="Edit Employee" description={emp?.empId}>
        <Button variant="outline" size="sm" asChild>
          <Link href={`/employees/${params.id}`}><ArrowLeft className="w-4 h-4 mr-2" />Back</Link>
        </Button>
      </PageHeader>

      <Form {...form}>
        <form onSubmit={form.handleSubmit((d) => updateMutation.mutate(d))} className="space-y-6">
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base">Personal Information</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField control={form.control} name="firstName" render={({ field }) => (
                <FormItem><FormLabel>First Name *</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="lastName" render={({ field }) => (
                <FormItem><FormLabel>Last Name *</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="email" render={({ field }) => (
                <FormItem><FormLabel>Email *</FormLabel><FormControl><Input {...field} type="email" /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="phone" render={({ field }) => (
                <FormItem><FormLabel>Phone</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="gender" render={({ field }) => (
                <FormItem>
                  <FormLabel>Gender</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value="male">Male</SelectItem>
                      <SelectItem value="female">Female</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="dateOfBirth" render={({ field }) => (
                <FormItem><FormLabel>Date of Birth</FormLabel><FormControl><Input {...field} type="date" /></FormControl><FormMessage /></FormItem>
              )} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base">Professional Information</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField control={form.control} name="departmentId" render={({ field }) => (
                <FormItem>
                  <FormLabel>Department</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl><SelectTrigger><SelectValue placeholder="Select department" /></SelectTrigger></FormControl>
                    <SelectContent>
                      {departments.map(d => <SelectItem key={d.id} value={d.id.toString()}>{d.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="designationId" render={({ field }) => (
                <FormItem>
                  <FormLabel>Designation</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl><SelectTrigger><SelectValue placeholder="Select designation" /></SelectTrigger></FormControl>
                    <SelectContent>
                      {designations.map(d => <SelectItem key={d.id} value={d.id.toString()}>{d.title}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="joiningDate" render={({ field }) => (
                <FormItem><FormLabel>Joining Date</FormLabel><FormControl><Input {...field} type="date" /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="ctc" render={({ field }) => (
                <FormItem><FormLabel>CTC (Annual)</FormLabel><FormControl><Input {...field} type="number" /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="status" render={({ field }) => (
                <FormItem>
                  <FormLabel>Status</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="probation">Probation</SelectItem>
                      <SelectItem value="notice_period">Notice Period</SelectItem>
                      <SelectItem value="exited">Exited</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
            </CardContent>
          </Card>

          <div className="flex items-center gap-3">
            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</> : "Save Changes"}
            </Button>
            <Button variant="outline" asChild>
              <Link href={`/employees/${params.id}`}>Cancel</Link>
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
