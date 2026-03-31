import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Form, FormControl, FormField, FormItem, FormLabel,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { Plus, Settings, Lock, Trash, Calculator, Info } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";

export default function ComponentsPage() {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);

  const { data: components = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/payroll/components"],
  });

  const form = useForm({
    defaultValues: {
      name: "",
      code: "",
      type: "earning",
      calcType: "flat",
      formula: "",
      defaultValue: "0",
      isProrated: true,
      isTaxable: true,
    },
  });

  return (
    <div className="p-6">
      <PageHeader title="Component Library" description="Manage all earnings and deductions components">
        <Button size="sm" onClick={() => setOpen(true)}>
          <Plus className="w-4 h-4 mr-2" /> Add Component
        </Button>
      </PageHeader>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Code</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Calculation</TableHead>
                <TableHead>Value/Formula</TableHead>
                <TableHead>Taxable</TableHead>
                <TableHead>Prorated</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                [...Array(6)].map((_, i) => (
                  <TableRow key={i}>
                    {[...Array(8)].map((__, j) => <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>)}
                  </TableRow>
                ))
              ) : components.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-12 text-muted-foreground">
                    No components found
                  </TableCell>
                </TableRow>
              ) : components.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-medium flex items-center">
                    {c.name} {c.isSystem && <Lock className="w-3 h-3 ml-2 text-muted-foreground" />}
                  </TableCell>
                  <TableCell className="font-mono text-xs">{c.code}</TableCell>
                  <TableCell>
                    <Badge variant={c.type === 'earning' ? 'default' : 'destructive'} className="text-[10px] uppercase">
                      {c.type}
                    </Badge>
                  </TableCell>
                  <TableCell className="capitalize text-xs">{c.calcType}</TableCell>
                  <TableCell className="text-xs truncate max-w-[150px]">{c.calcType === 'formula' ? c.formula : c.defaultValue}</TableCell>
                  <TableCell>{c.isTaxable ? 'Yes' : 'No'}</TableCell>
                  <TableCell>{c.isProrated ? 'Yes' : 'No'}</TableCell>
                  <TableCell className="text-right">
                    {!c.isSystem && (
                      <Button variant="ghost" size="sm" onClick={() => toast({ title: "Deleted" })}><Trash className="w-3 h-3" /></Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>Add Salary Component</DialogTitle></DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit((d) => toast({ title: "Saved" }))} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="name" render={({ field }) => (
                  <FormItem><FormLabel>Name</FormLabel><FormControl><Input {...field} placeholder="e.g. Special Allowance" /></FormControl></FormItem>
                )} />
                <FormField control={form.control} name="code" render={({ field }) => (
                  <FormItem><FormLabel>Code</FormLabel><FormControl><Input {...field} placeholder="e.g. SPECIAL" /></FormControl></FormItem>
                )} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="type" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Type</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="earning">Earning</SelectItem>
                        <SelectItem value="deduction">Deduction</SelectItem>
                        <SelectItem value="employer_contribution">Employer Contribution</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )} />
                <FormField control={form.control} name="calcType" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Calculation Basis</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="flat">Flat Amount</SelectItem>
                        <SelectItem value="percentage_of_basic">% of Basic</SelectItem>
                        <SelectItem value="formula">Formula</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )} />
              </div>

              {form.watch("calcType") === "formula" ? (
                <FormField control={form.control} name="formula" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Formula</FormLabel>
                    <FormControl><Input {...field} placeholder="e.g. (BASIC + HRA) * 0.1" /></FormControl>
                    <div className="text-[10px] text-muted-foreground bg-muted p-2 rounded flex items-start">
                      <Info className="w-3 h-3 mr-2 mt-0.5" />
                      <div>
                        Available variables: <b>BASIC, GROSS, CTC_MONTHLY, PAID_DAYS, WORKING_DAYS</b>
                      </div>
                    </div>
                  </FormItem>
                )} />
              ) : (
                <FormField control={form.control} name="defaultValue" render={({ field }) => (
                  <FormItem><FormLabel>Default Value (₹ or %)</FormLabel><FormControl><Input type="number" {...field} /></FormControl></FormItem>
                )} />
              )}

              <DialogFooter>
                <Button variant="outline" type="button" onClick={() => setOpen(false)}>Cancel</Button>
                <Button type="submit">Create Component</Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
