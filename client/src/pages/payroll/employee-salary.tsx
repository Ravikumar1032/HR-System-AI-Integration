import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
import { Plus, Settings, Edit, Loader2, Calculator, Search, User } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";

export default function EmployeeSalaryPage() {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState<any>(null);
  const [previewCtc, setPreviewCtc] = useState<string>("600000");

  const { data: assignments = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/payroll/employee-salary"],
  });

  const { data: employees = [] } = useQuery<any[]>({
    queryKey: ["/api/employees"],
  });

  const { data: structures = [] } = useQuery<any[]>({
    queryKey: ["/api/payroll/structures"],
  });

  const form = useForm({
    defaultValues: {
      employeeId: "",
      structureId: "",
      ctcAnnual: "600000",
      effectiveFrom: new Date().toISOString().split('T')[0],
    },
  });

  const { data: preview = null, isFetching: previewLoading } = useQuery<any>({
    queryKey: [`/api/payroll/employee-salary/preview`, previewCtc, form.watch("structureId")],
    enabled: !!previewCtc && !!form.watch("structureId"),
  });

  return (
    <div className="p-6">
      <PageHeader title="Employee Salary" description="Assign salary structures and CTC to employees">
        <Button size="sm" onClick={() => setOpen(true)}>
          <Plus className="w-4 h-4 mr-2" /> Assign Salary
        </Button>
      </PageHeader>

      <div className="flex justify-between items-center mb-6">
        <div className="relative w-72">
          <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search employee..." />
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Structure</TableHead>
                <TableHead>Annual CTC</TableHead>
                <TableHead>Monthly Gross</TableHead>
                <TableHead>Net (Est.)</TableHead>
                <TableHead>Effective From</TableHead>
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
              ) : assignments.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                    No salary assignments found
                  </TableCell>
                </TableRow>
              ) : assignments.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="font-medium flex items-center">
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center mr-3 text-primary text-xs font-bold">
                       {a.employeeName?.split(' ').map((n: string) => n[0]).join('')}
                    </div>
                    <div>
                      <p>{a.employeeName}</p>
                      <p className="text-[10px] text-muted-foreground">{a.empId}</p>
                    </div>
                  </TableCell>
                  <TableCell className="text-xs">{a.structureName}</TableCell>
                  <TableCell className="font-bold">₹{Number(a.ctcAnnual).toLocaleString()}</TableCell>
                  <TableCell>₹{Number(a.monthlyGross).toLocaleString()}</TableCell>
                  <TableCell className="text-green-600">₹{Number(a.monthlyNet).toLocaleString()}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{a.effectiveFrom}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm" onClick={() => {
                      setEditingAssignment(a);
                      form.reset({
                        employeeId: a.employeeId?.toString() || "",
                        structureId: a.structureId?.toString() || "",
                        ctcAnnual: a.ctcAnnual?.toString() || "",
                        effectiveFrom: a.effectiveFrom,
                      });
                      setPreviewCtc(a.ctcAnnual?.toString() || "");
                      setOpen(true);
                    }}>
                      <Edit className="w-3 h-3" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={(val) => {
         setOpen(val);
         if(!val) setEditingAssignment(null);
      }}>
        <DialogContent className="max-w-4xl" aria-describedby="dialog-description">
          <p id="dialog-description" className="sr-only">Form to assign structure and CTC to employee</p>
          <DialogHeader><DialogTitle>{editingAssignment ? 'Edit Salary' : 'Assign Salary'}</DialogTitle></DialogHeader>
          <div className="grid grid-cols-12 gap-8">
            <div className="col-span-12 lg:col-span-5 space-y-4 border-r pr-8">
              <Form {...form}>
                <form className="space-y-4">
                  <FormField control={form.control} name="employeeId" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Employee</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value} disabled={!!editingAssignment}>
                        <FormControl><SelectTrigger><SelectValue placeholder="Select employee" /></SelectTrigger></FormControl>
                        <SelectContent>
                          {employees.map(e => (
                            <SelectItem key={e.id} value={e.id.toString()}>{e.firstName} {e.lastName} ({e.empId})</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="structureId" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Structure</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl><SelectTrigger><SelectValue placeholder="Select structure" /></SelectTrigger></FormControl>
                        <SelectContent>
                          {structures.map(s => (
                            <SelectItem key={s.id} value={s.id.toString()}>{s.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="ctcAnnual" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Annual CTC (₹)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          {...field}
                          onChange={(e) => {
                            field.onChange(e);
                            setPreviewCtc(e.target.value);
                          }}
                        />
                      </FormControl>
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="effectiveFrom" render={({ field }) => (
                    <FormItem><FormLabel>Effective From</FormLabel><FormControl><Input type="date" {...field} /></FormControl></FormItem>
                  )} />
                </form>
              </Form>
            </div>

            <div className="col-span-12 lg:col-span-7">
              <h4 className="font-bold text-sm mb-4 flex items-center"><Calculator className="w-4 h-4 mr-2" /> Live Preview Breakdown</h4>
              {previewLoading ? (
                <div className="space-y-2"><Skeleton className="h-20 w-full" /><Skeleton className="h-40 w-full" /></div>
              ) : !preview ? (
                <div className="h-64 flex flex-col items-center justify-center text-muted-foreground bg-muted/20 rounded-lg border-2 border-dashed">
                  <User className="w-12 h-12 mb-4 opacity-10" />
                  <p className="text-xs">Select structure and CTC to see preview</p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <Card className="p-3 bg-blue-50 border-blue-100">
                      <p className="text-[10px] uppercase text-blue-600 font-bold">Monthly Gross</p>
                      <p className="text-xl font-bold">₹{Number(preview.gross_salary).toLocaleString()}</p>
                    </Card>
                    <Card className="p-3 bg-green-50 border-green-100">
                      <p className="text-[10px] uppercase text-green-600 font-bold">Est. Net Pay</p>
                      <p className="text-xl font-bold">₹{Number(preview.net_salary).toLocaleString()}</p>
                    </Card>
                  </div>
                  <div className="border rounded-lg overflow-hidden">
                    <div className="bg-muted p-2 text-xs font-bold uppercase flex justify-between px-4">
                       <span>Components</span>
                       <span>Amount</span>
                    </div>
                    <div className="p-4 space-y-2 max-h-64 overflow-y-auto">
                      {preview.earnings.map((e: any) => (
                        <div key={e.code} className="flex justify-between text-sm">
                          <span>{e.name}</span>
                          <span className="font-medium">₹{Number(e.amount).toLocaleString()}</span>
                        </div>
                      ))}
                      <div className="border-t pt-2 mt-2 space-y-2">
                         <div className="flex justify-between text-sm text-red-500">
                          <span>PF (Employee)</span>
                          <span>₹{Number(preview.pf?.employee_pf || 0).toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between text-sm text-red-500">
                          <span>PT</span>
                          <span>₹{Number(preview.pt?.pt_amount || 0).toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between text-sm text-red-500">
                          <span>TDS (Est. Monthly)</span>
                          <span>₹{Number(preview.tds?.monthly_tds || 0).toLocaleString()}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
          <DialogFooter className="mt-6 border-t pt-6">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={() => toast({ title: "Assignment Confirmed" })} disabled={!preview}>
              {editingAssignment ? 'Update Assignment' : 'Confirm Assignment'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
