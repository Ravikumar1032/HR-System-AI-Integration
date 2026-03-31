import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Loader2, ArrowLeft, Info, Circle } from "lucide-react";
import { Link } from "wouter";
import type { Department, Designation, Employee } from "@shared/schema";
import { useState, useEffect } from "react";
import { cn } from "@/lib/utils";

const formSchema = z.object({
  firstName: z.string().min(1, "First name required"),
  lastName: z.string().min(1, "Last name required"),
  dob: z.string().optional(),
  gender: z.string().optional(),
  bloodGroup: z.string().optional(),
  maritalStatus: z.string().optional(),
  nationality: z.string().default("Indian"),
  
  personalEmail: z.string().email("Valid email required").optional().or(z.literal("")),
  workEmail: z.string().email("Work email required").min(1, "Work email required"),
  phone: z.string().optional(),
  altPhone: z.string().optional(),
  
  currentStreet: z.string().optional(),
  currentCity: z.string().optional(),
  currentState: z.string().optional(),
  currentPin: z.string().optional(),
  currentCountry: z.string().optional(),
  
  permanentSameAsCurrent: z.boolean().default(true),
  permStreet: z.string().optional(),
  permCity: z.string().optional(),
  permState: z.string().optional(),
  permPin: z.string().optional(),
  permCountry: z.string().optional(),
  
  emergencyContactName: z.string().optional(),
  emergencyContactRelation: z.string().optional(),
  emergencyContactPhone: z.string().optional(),
  
  departmentId: z.string().optional(),
  designationId: z.string().optional(),
  managerId: z.string().optional(),
  employmentType: z.string().default("full_time"),
  workLocation: z.string().default("office"),
  joiningDate: z.string().optional(),
  probationDays: z.coerce.number().default(0),
  confirmationDate: z.string().optional(),
  noticePeriodDays: z.coerce.number().default(30),
  status: z.string().default("active"),
  
  ctc: z.coerce.number().optional(),
  panNumber: z.string().optional(),
  aadhaarNumber: z.string().optional(),
  uanNumber: z.string().optional(),
  esicNumber: z.string().optional(),
  
  bankName: z.string().optional(),
  accountNumber: z.string().optional(),
  ifscCode: z.string().optional(),
  accountType: z.string().optional(),
  branchName: z.string().optional(),
  accountHolderName: z.string().optional(),
  
  shift: z.string().optional(),
  weeklyOff: z.array(z.string()).default([]),
  leavePolicy: z.string().optional(),
  
  resignationDate: z.string().optional(),
  lastWorkingDate: z.string().optional(),
  exitType: z.string().optional(),
  exitReason: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

export default function EmployeeNew() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("basic");

  const { data: departments = [] } = useQuery<Department[]>({ queryKey: ["/api/departments"] });
  const { data: designations = [] } = useQuery<Designation[]>({ queryKey: ["/api/designations"] });
  const { data: employees = [] } = useQuery<Employee[]>({ queryKey: ["/api/employees"] });

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      status: "active",
      joiningDate: new Date().toISOString().split("T")[0],
      nationality: "Indian",
      employmentType: "full_time",
      workLocation: "office",
      permanentSameAsCurrent: true,
      weeklyOff: [],
      probationDays: 0,
      noticePeriodDays: 30,
    },
  });

  const { control, setValue, watch } = form;
  const joiningDate = watch("joiningDate");
  const probationDays = watch("probationDays");
  const status = watch("status");
  const permanentSameAsCurrent = watch("permanentSameAsCurrent");
  const deptId = watch("departmentId");

  useEffect(() => {
    if (joiningDate && probationDays !== undefined) {
      const date = new Date(joiningDate);
      date.setDate(date.getDate() + probationDays);
      setValue("confirmationDate", date.toISOString().split("T")[0]);
    }
  }, [joiningDate, probationDays, setValue]);

  const createMutation = useMutation({
    mutationFn: async (data: FormValues) => {
      const payload = {
        ...data,
        email: data.workEmail, // Existing schema uses 'email' field for work email
        departmentId: data.departmentId ? parseInt(data.departmentId) : undefined,
        designationId: data.designationId ? parseInt(data.designationId) : undefined,
        managerId: data.managerId ? parseInt(data.managerId) : undefined,
        currentAddress: {
          street: data.currentStreet,
          city: data.currentCity,
          state: data.currentState,
          pin: data.currentPin,
          country: data.currentCountry,
        },
        permanentAddress: data.permanentSameAsCurrent 
          ? {
              street: data.currentStreet,
              city: data.currentCity,
              state: data.currentState,
              pin: data.currentPin,
              country: data.currentCountry,
            }
          : {
              street: data.permStreet,
              city: data.permCity,
              state: data.permState,
              pin: data.permPin,
              country: data.permCountry,
            },
        emergencyContact: {
          name: data.emergencyContactName,
          relation: data.emergencyContactRelation,
          phone: data.emergencyContactPhone,
        },
        metadata: {
          personalEmail: data.personalEmail,
          altPhone: data.altPhone,
          nationality: data.nationality,
          maritalStatus: data.maritalStatus,
          bloodGroup: data.bloodGroup,
          employmentType: data.employmentType,
          workLocation: data.workLocation,
          probationDays: data.probationDays,
          bankDetails: {
            bankName: data.bankName,
            accountNumber: data.accountNumber,
            ifscCode: data.ifscCode,
            accountType: data.accountType,
            branchName: data.branchName,
            accountHolderName: data.accountHolderName,
          },
          attendance: {
            shift: data.shift,
            weeklyOff: data.weeklyOff,
            leavePolicy: data.leavePolicy,
          }
        }
      };
      const res = await apiRequest("POST", "/api/employees", payload);
      return res.json();
    },
    onSuccess: (emp) => {
      queryClient.invalidateQueries({ queryKey: ["/api/employees"] });
      toast({ title: "Employee created successfully" });
      navigate(`/employees/${emp.id}`);
    },
    onError: (err: Error) => {
      toast({ title: "Failed to create employee", description: err.message, variant: "destructive" });
    },
  });

  const tabFields: Record<string, (keyof FormValues)[]> = {
    basic: ["firstName", "lastName", "dob", "gender", "bloodGroup", "maritalStatus", "nationality"],
    contact: ["personalEmail", "workEmail", "phone", "altPhone", "currentStreet", "currentCity", "currentState", "currentPin", "currentCountry", "permStreet", "permCity", "permState", "permPin", "permCountry", "emergencyContactName", "emergencyContactRelation", "emergencyContactPhone"],
    professional: ["departmentId", "designationId", "managerId", "employmentType", "workLocation", "joiningDate", "probationDays", "confirmationDate", "noticePeriodDays", "status"],
    salary: ["ctc", "panNumber", "aadhaarNumber", "uanNumber", "esicNumber"],
    bank: ["bankName", "accountNumber", "ifscCode", "accountType", "branchName", "accountHolderName"],
    attendance: ["shift", "weeklyOff", "leavePolicy"],
    exit: ["resignationDate", "lastWorkingDate", "exitType", "exitReason"],
  };

  const isTabDirty = (tabKey: string) => {
    const fields = tabFields[tabKey] || [];
    return fields.some(field => {
      const value = form.getValues(field);
      const defaultValue = form.formState.defaultValues?.[field];
      return value !== defaultValue && value !== "" && value !== undefined;
    });
  };

  const nextTab = (current: string) => {
    const tabs = ["basic", "contact", "professional", "salary", "bank", "documents", "attendance", "exit"];
    const currentIndex = tabs.indexOf(current);
    if (currentIndex < tabs.length - 1) {
      let nextIndex = currentIndex + 1;
      if (tabs[nextIndex] === "exit" && status !== "notice_period" && status !== "exited") {
        return;
      }
      setActiveTab(tabs[nextIndex]);
    }
  };

  const filteredDesignations = deptId 
    ? designations.filter(d => d.departmentId?.toString() === deptId)
    : designations;

  const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <PageHeader title="Add New Employee" description="Create a new employee profile with full details">
        <Button variant="outline" size="sm" asChild>
          <Link href="/employees">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Link>
        </Button>
      </PageHeader>

      <Form {...form}>
        <form onSubmit={form.handleSubmit((d) => createMutation.mutate(d))} className="space-y-6">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid grid-cols-4 lg:grid-cols-8 w-full h-auto gap-1 bg-muted p-1">
              {[
                { id: "basic", label: "Basic Info" },
                { id: "contact", label: "Contact" },
                { id: "professional", label: "Professional" },
                { id: "salary", label: "Salary" },
                { id: "bank", label: "Bank" },
                { id: "documents", label: "Docs" },
                { id: "attendance", label: "Attendance" },
                { id: "exit", label: "Exit", hidden: status !== "notice_period" && status !== "exited" },
              ].map(tab => !tab.hidden && (
                <TabsTrigger key={tab.id} value={tab.id} className="relative py-2 text-xs lg:text-sm">
                  {tab.label}
                  {isTabDirty(tab.id) && (
                    <Circle className="w-2 h-2 fill-orange-500 text-orange-500 absolute top-1 right-1" />
                  )}
                </TabsTrigger>
              ))}
            </TabsList>

            <Card className="mt-4">
              <CardContent className="pt-6">
                {/* TAB 1: Basic Info */}
                <TabsContent value="basic" className="space-y-4 m-0">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField control={control} name="firstName" render={({ field }) => (
                      <FormItem>
                        <FormLabel>First Name *</FormLabel>
                        <FormControl><Input {...field} data-testid="input-first-name" /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={control} name="lastName" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Last Name *</FormLabel>
                        <FormControl><Input {...field} data-testid="input-last-name" /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormItem>
                      <FormLabel>Employee ID</FormLabel>
                      <FormControl><Input readOnly placeholder="Auto-generated" className="bg-muted" /></FormControl>
                      <FormDescription>Format: EMP-0001 (auto-assigned)</FormDescription>
                    </FormItem>
                    <FormField control={control} name="dob" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Date of Birth</FormLabel>
                        <FormControl><Input {...field} type="date" data-testid="input-dob" /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={control} name="gender" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Gender</FormLabel>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <FormControl><SelectTrigger><SelectValue placeholder="Select Gender" /></SelectTrigger></FormControl>
                          <SelectContent>
                            <SelectItem value="male">Male</SelectItem>
                            <SelectItem value="female">Female</SelectItem>
                            <SelectItem value="other">Other</SelectItem>
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )} />
                    <FormField control={control} name="bloodGroup" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Blood Group</FormLabel>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <FormControl><SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger></FormControl>
                          <SelectContent>
                            {["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"].map(g => (
                              <SelectItem key={g} value={g}>{g}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )} />
                    <FormField control={control} name="maritalStatus" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Marital Status</FormLabel>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <FormControl><SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger></FormControl>
                          <SelectContent>
                            <SelectItem value="single">Single</SelectItem>
                            <SelectItem value="married">Married</SelectItem>
                            <SelectItem value="divorced">Divorced</SelectItem>
                            <SelectItem value="widowed">Widowed</SelectItem>
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )} />
                    <FormField control={control} name="nationality" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Nationality</FormLabel>
                        <FormControl><Input {...field} /></FormControl>
                      </FormItem>
                    )} />
                  </div>
                  <div className="flex justify-end pt-4">
                    <Button type="button" onClick={() => nextTab("basic")}>Next</Button>
                  </div>
                </TabsContent>

                {/* TAB 2: Contact Details */}
                <TabsContent value="contact" className="space-y-6 m-0">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField control={control} name="personalEmail" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Personal Email</FormLabel>
                        <FormControl><Input {...field} type="email" /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={control} name="workEmail" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Work Email *</FormLabel>
                        <FormControl><Input {...field} type="email" data-testid="input-email" /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={control} name="phone" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Phone</FormLabel>
                        <FormControl><Input {...field} data-testid="input-phone" /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={control} name="altPhone" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Alternate Phone</FormLabel>
                        <FormControl><Input {...field} /></FormControl>
                      </FormItem>
                    )} />
                  </div>

                  <div className="space-y-4">
                    <h3 className="text-sm font-medium border-b pb-2">Current Address</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <FormField control={control} name="currentStreet" render={({ field }) => (
                        <FormItem className="md:col-span-2">
                          <FormLabel>Street</FormLabel>
                          <FormControl><Input {...field} /></FormControl>
                        </FormItem>
                      )} />
                      <FormField control={control} name="currentCity" render={({ field }) => (
                        <FormItem>
                          <FormLabel>City</FormLabel>
                          <FormControl><Input {...field} /></FormControl>
                        </FormItem>
                      )} />
                      <FormField control={control} name="currentState" render={({ field }) => (
                        <FormItem>
                          <FormLabel>State</FormLabel>
                          <FormControl><Input {...field} /></FormControl>
                        </FormItem>
                      )} />
                      <FormField control={control} name="currentPin" render={({ field }) => (
                        <FormItem>
                          <FormLabel>PIN Code</FormLabel>
                          <FormControl><Input {...field} /></FormControl>
                        </FormItem>
                      )} />
                      <FormField control={control} name="currentCountry" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Country</FormLabel>
                          <FormControl><Input {...field} /></FormControl>
                        </FormItem>
                      )} />
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-center space-x-2 border-b pb-2">
                      <FormField control={control} name="permanentSameAsCurrent" render={({ field }) => (
                        <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                          <FormControl>
                            <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                          </FormControl>
                          <div className="space-y-1 leading-none">
                            <FormLabel>Permanent address same as current</FormLabel>
                          </div>
                        </FormItem>
                      )} />
                    </div>
                    
                    {!permanentSameAsCurrent && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-in fade-in slide-in-from-top-2">
                        <FormField control={control} name="permStreet" render={({ field }) => (
                          <FormItem className="md:col-span-2">
                            <FormLabel>Street</FormLabel>
                            <FormControl><Input {...field} /></FormControl>
                          </FormItem>
                        )} />
                        <FormField control={control} name="permCity" render={({ field }) => (
                          <FormItem>
                            <FormLabel>City</FormLabel>
                            <FormControl><Input {...field} /></FormControl>
                          </FormItem>
                        )} />
                        <FormField control={control} name="permState" render={({ field }) => (
                          <FormItem>
                            <FormLabel>State</FormLabel>
                            <FormControl><Input {...field} /></FormControl>
                          </FormItem>
                        )} />
                        <FormField control={control} name="permPin" render={({ field }) => (
                          <FormItem>
                            <FormLabel>PIN Code</FormLabel>
                            <FormControl><Input {...field} /></FormControl>
                          </FormItem>
                        )} />
                        <FormField control={control} name="permCountry" render={({ field }) => (
                          <FormItem>
                            <FormLabel>Country</FormLabel>
                            <FormControl><Input {...field} /></FormControl>
                          </FormItem>
                        )} />
                      </div>
                    )}
                  </div>

                  <div className="space-y-4">
                    <h3 className="text-sm font-medium border-b pb-2">Emergency Contact</h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <FormField control={control} name="emergencyContactName" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Name</FormLabel>
                          <FormControl><Input {...field} /></FormControl>
                        </FormItem>
                      )} />
                      <FormField control={control} name="emergencyContactRelation" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Relation</FormLabel>
                          <Select value={field.value} onValueChange={field.onChange}>
                            <FormControl><SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger></FormControl>
                            <SelectContent>
                              <SelectItem value="spouse">Spouse</SelectItem>
                              <SelectItem value="parent">Parent</SelectItem>
                              <SelectItem value="sibling">Sibling</SelectItem>
                              <SelectItem value="friend">Friend</SelectItem>
                              <SelectItem value="other">Other</SelectItem>
                            </SelectContent>
                          </Select>
                        </FormItem>
                      )} />
                      <FormField control={control} name="emergencyContactPhone" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Phone</FormLabel>
                          <FormControl><Input {...field} /></FormControl>
                        </FormItem>
                      )} />
                    </div>
                  </div>
                  <div className="flex justify-end pt-4">
                    <Button type="button" onClick={() => nextTab("contact")}>Next</Button>
                  </div>
                </TabsContent>

                {/* TAB 3: Professional Info */}
                <TabsContent value="professional" className="space-y-4 m-0">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField control={control} name="departmentId" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Department</FormLabel>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <FormControl><SelectTrigger><SelectValue placeholder="Select Department" /></SelectTrigger></FormControl>
                          <SelectContent>
                            {departments.map(d => (
                              <SelectItem key={d.id} value={d.id.toString()}>{d.name}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )} />
                    <FormField control={control} name="designationId" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Designation</FormLabel>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <FormControl><SelectTrigger><SelectValue placeholder="Select Designation" /></SelectTrigger></FormControl>
                          <SelectContent>
                            {filteredDesignations.map(d => (
                              <SelectItem key={d.id} value={d.id.toString()}>{d.title}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )} />
                    <FormField control={control} name="managerId" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Manager</FormLabel>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <FormControl><SelectTrigger><SelectValue placeholder="Select Manager" /></SelectTrigger></FormControl>
                          <SelectContent>
                            {employees.map(e => (
                              <SelectItem key={e.id} value={e.id.toString()}>{e.firstName} {e.lastName}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )} />
                    <FormField control={control} name="employmentType" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Employment Type</FormLabel>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                          <SelectContent>
                            <SelectItem value="full_time">Full Time</SelectItem>
                            <SelectItem value="part_time">Part Time</SelectItem>
                            <SelectItem value="contract">Contract</SelectItem>
                            <SelectItem value="intern">Intern</SelectItem>
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )} />
                    <FormField control={control} name="workLocation" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Work Location</FormLabel>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                          <SelectContent>
                            <SelectItem value="office">Office</SelectItem>
                            <SelectItem value="remote">Remote</SelectItem>
                            <SelectItem value="hybrid">Hybrid</SelectItem>
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )} />
                    <FormField control={control} name="status" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Status</FormLabel>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                          <SelectContent>
                            <SelectItem value="active">Active</SelectItem>
                            <SelectItem value="probation">Probation</SelectItem>
                            <SelectItem value="notice_period">Notice Period</SelectItem>
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )} />
                    <FormField control={control} name="joiningDate" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Joining Date</FormLabel>
                        <FormControl><Input {...field} type="date" /></FormControl>
                      </FormItem>
                    )} />
                    <FormField control={control} name="probationDays" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Probation Period (Days)</FormLabel>
                        <FormControl><Input {...field} type="number" /></FormControl>
                      </FormItem>
                    )} />
                    <FormField control={control} name="confirmationDate" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Confirmation Date</FormLabel>
                        <FormControl><Input {...field} type="date" readOnly className="bg-muted" /></FormControl>
                        <FormDescription>Calculated from Joining + Probation</FormDescription>
                      </FormItem>
                    )} />
                    <FormField control={control} name="noticePeriodDays" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Notice Period (Days)</FormLabel>
                        <FormControl><Input {...field} type="number" /></FormControl>
                      </FormItem>
                    )} />
                  </div>
                  <div className="flex justify-end pt-4">
                    <Button type="button" onClick={() => nextTab("professional")}>Next</Button>
                  </div>
                </TabsContent>

                {/* TAB 4: Salary & Compensation */}
                <TabsContent value="salary" className="space-y-4 m-0">
                  <div className="flex items-center gap-2 p-3 bg-blue-50 text-blue-700 rounded-md mb-4 text-sm">
                    <Info className="w-4 h-4" />
                    <span>Salary fields visible to HR Admin and Super Admin only</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField control={control} name="ctc" render={({ field }) => (
                      <FormItem>
                        <FormLabel>CTC Annual</FormLabel>
                        <FormControl><Input {...field} type="number" placeholder="e.g. 800000" /></FormControl>
                      </FormItem>
                    )} />
                    <FormField control={control} name="panNumber" render={({ field }) => (
                      <FormItem>
                        <FormLabel>PAN Number</FormLabel>
                        <FormControl><Input {...field} placeholder="ABCDE1234F" /></FormControl>
                      </FormItem>
                    )} />
                    <FormField control={control} name="aadhaarNumber" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Aadhaar Number</FormLabel>
                        <FormControl><Input {...field} /></FormControl>
                      </FormItem>
                    )} />
                    <FormField control={control} name="uanNumber" render={({ field }) => (
                      <FormItem>
                        <FormLabel>UAN Number</FormLabel>
                        <FormControl><Input {...field} /></FormControl>
                      </FormItem>
                    )} />
                    <FormField control={control} name="esicNumber" render={({ field }) => (
                      <FormItem>
                        <FormLabel>ESIC Number</FormLabel>
                        <FormControl><Input {...field} /></FormControl>
                      </FormItem>
                    )} />
                  </div>
                  <div className="flex justify-end pt-4">
                    <Button type="button" onClick={() => nextTab("salary")}>Next</Button>
                  </div>
                </TabsContent>

                {/* TAB 5: Bank Details */}
                <TabsContent value="bank" className="space-y-4 m-0">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField control={control} name="bankName" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Bank Name</FormLabel>
                        <FormControl><Input {...field} /></FormControl>
                      </FormItem>
                    )} />
                    <FormField control={control} name="accountNumber" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Account Number</FormLabel>
                        <FormControl><Input {...field} /></FormControl>
                      </FormItem>
                    )} />
                    <FormField control={control} name="accountType" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Account Type</FormLabel>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <FormControl><SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger></FormControl>
                          <SelectContent>
                            <SelectItem value="savings">Savings</SelectItem>
                            <SelectItem value="current">Current</SelectItem>
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )} />
                    <FormField control={control} name="ifscCode" render={({ field }) => (
                      <FormItem>
                        <FormLabel>IFSC Code</FormLabel>
                        <FormControl><Input {...field} /></FormControl>
                      </FormItem>
                    )} />
                    <FormField control={control} name="branchName" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Branch Name</FormLabel>
                        <FormControl><Input {...field} /></FormControl>
                      </FormItem>
                    )} />
                    <FormField control={control} name="accountHolderName" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Account Holder Name</FormLabel>
                        <FormControl><Input {...field} /></FormControl>
                      </FormItem>
                    )} />
                  </div>
                  <div className="flex justify-end pt-4">
                    <Button type="button" onClick={() => nextTab("bank")}>Next</Button>
                  </div>
                </TabsContent>

                {/* TAB 6: Documents */}
                <TabsContent value="documents" className="space-y-4 m-0">
                  <div className="flex flex-col items-center justify-center p-12 text-center border-2 border-dashed rounded-lg">
                    <div className="w-12 h-12 bg-muted rounded-full flex items-center justify-center mb-4">
                      <Info className="w-6 h-6 text-muted-foreground" />
                    </div>
                    <h3 className="text-lg font-medium">Document Management</h3>
                    <p className="text-muted-foreground max-w-sm mt-2">
                      Documents can be uploaded after the employee is created. Use the employee profile page to manage documents.
                    </p>
                  </div>
                  <div className="flex justify-end pt-4">
                    <Button type="button" onClick={() => nextTab("documents")}>Next</Button>
                  </div>
                </TabsContent>

                {/* TAB 7: Attendance & Leave */}
                <TabsContent value="attendance" className="space-y-6 m-0">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField control={control} name="shift" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Shift</FormLabel>
                        <FormControl><Input {...field} placeholder="e.g. Day Shift" /></FormControl>
                      </FormItem>
                    )} />
                    <FormField control={control} name="leavePolicy" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Leave Policy</FormLabel>
                        <FormControl><Input {...field} placeholder="e.g. Standard Policy" /></FormControl>
                      </FormItem>
                    )} />
                  </div>
                  <div className="space-y-4">
                    <FormLabel>Weekly Off</FormLabel>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
                      {days.map(day => (
                        <FormField
                          key={day}
                          control={control}
                          name="weeklyOff"
                          render={({ field }) => (
                            <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                              <FormControl>
                                <Checkbox
                                  checked={field.value?.includes(day)}
                                  onCheckedChange={(checked) => {
                                    const current = field.value || [];
                                    return checked
                                      ? field.onChange([...current, day])
                                      : field.onChange(current.filter(v => v !== day));
                                  }}
                                />
                              </FormControl>
                              <FormLabel className="font-normal">{day}</FormLabel>
                            </FormItem>
                          )}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="flex justify-end pt-4">
                    <Button type="button" onClick={() => nextTab("attendance")}>Next</Button>
                  </div>
                </TabsContent>

                {/* TAB 8: Exit Details */}
                {(status === "notice_period" || status === "exited") && (
                  <TabsContent value="exit" className="space-y-4 m-0">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <FormField control={control} name="resignationDate" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Resignation Date</FormLabel>
                          <FormControl><Input {...field} type="date" /></FormControl>
                        </FormItem>
                      )} />
                      <FormField control={control} name="lastWorkingDate" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Last Working Date</FormLabel>
                          <FormControl><Input {...field} type="date" /></FormControl>
                        </FormItem>
                      )} />
                      <FormField control={control} name="exitType" render={({ field }) => (
                        <FormItem>
                          <FormLabel>Exit Type</FormLabel>
                          <Select value={field.value} onValueChange={field.onChange}>
                            <FormControl><SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger></FormControl>
                            <SelectContent>
                              <SelectItem value="resignation">Resignation</SelectItem>
                              <SelectItem value="termination">Termination</SelectItem>
                              <SelectItem value="retirement">Retirement</SelectItem>
                            </SelectContent>
                          </Select>
                        </FormItem>
                      )} />
                    </div>
                    <FormField control={control} name="exitReason" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Exit Reason</FormLabel>
                        <FormControl><Textarea {...field} rows={3} /></FormControl>
                      </FormItem>
                    )} />
                  </TabsContent>
                )}
              </CardContent>
            </Card>
          </Tabs>

          <div className="flex items-center gap-3">
            <Button type="submit" disabled={createMutation.isPending} data-testid="button-submit-employee" className="w-full sm:w-auto">
              {createMutation.isPending ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Creating...</>
              ) : "Create Employee"}
            </Button>
            <Button variant="outline" asChild className="w-full sm:w-auto">
              <Link href="/employees">Cancel</Link>
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
