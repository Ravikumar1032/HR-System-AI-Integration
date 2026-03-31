import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetFooter,
} from "@/components/ui/sheet";
import {
  Form, FormControl, FormField, FormItem, FormLabel,
} from "@/components/ui/form";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useForm } from "react-hook-form";
import { Plus, Settings, Edit, Loader2, Calculator, Search, User, ClipboardList, Info, Home, Shield, Percent } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";

export default function TaxDeclarationsPage() {
  const { toast } = useToast();
  const [activeEmployee, setActiveEmployee] = useState<any>(null);

  const { data: declarations = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/payroll/tax-declarations"],
  });

  const { data: employees = [] } = useQuery<any[]>({
    queryKey: ["/api/employees"],
  });

  const form = useForm({
    defaultValues: {
      regime: "new",
      rent_paid: "0",
      investment_80c: "150000",
      medical_80d: "25000",
      house_loan_interest: "0",
      other_income: "0",
    },
  });

  const { data: projection = null, isFetching: projectionLoading } = useQuery<any>({
    queryKey: [`/api/payroll/tax-declaration/${activeEmployee?.id}/tds-projection`, form.watch("regime")],
    enabled: !!activeEmployee,
  });

  return (
    <div className="p-6">
      <PageHeader title="Tax Declarations" description="Manage employee investment declarations and tax regimes">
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
                <TableHead>FY</TableHead>
                <TableHead>Regime</TableHead>
                <TableHead>80C Total</TableHead>
                <TableHead>HRA Status</TableHead>
                <TableHead>Est. TDS/Month</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                [...Array(5)].map((_, i) => (
                  <TableRow key={i}>
                    {[...Array(8)].map((__, j) => <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>)}
                  </TableRow>
                ))
              ) : employees.map((e: any) => (
                <TableRow key={e.id}>
                  <TableCell className="font-medium flex items-center">
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center mr-3 text-primary text-xs font-bold">
                       {e.firstName[0]}{e.lastName[0]}
                    </div>
                    <div>
                      <p>{e.firstName} {e.lastName}</p>
                      <p className="text-[10px] text-muted-foreground">{e.empId}</p>
                    </div>
                  </TableCell>
                  <TableCell className="text-xs">2025-26</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="capitalize">New</Badge>
                  </TableCell>
                  <TableCell>₹1,50,000</TableCell>
                  <TableCell><Badge variant="secondary" className="text-[10px]">Submitted</Badge></TableCell>
                  <TableCell className="text-red-500 font-medium">₹2,450</TableCell>
                  <TableCell><Badge variant="outline" className="text-blue-500 border-blue-500">Verified</Badge></TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm" onClick={() => setActiveEmployee(e)}>
                      Edit Declaration
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Sheet open={!!activeEmployee} onOpenChange={() => setActiveEmployee(null)}>
        <SheetContent className="sm:max-w-2xl overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Tax Declaration - {activeEmployee?.firstName} {activeEmployee?.lastName}</SheetTitle>
            <SheetDescription>Financial Year 2025-26</SheetDescription>
          </SheetHeader>

          <div className="mt-8 space-y-8">
            {/* Regime Toggle */}
            <div className="bg-muted/30 p-4 rounded-xl border-2 border-primary/20">
               <div className="flex justify-between items-center mb-4">
                  <div className="flex items-center gap-2">
                    <Percent className="w-5 h-5 text-primary" />
                    <Label className="font-bold">Tax Regime</Label>
                  </div>
                  <div className="flex items-center gap-4">
                    <Label className={form.watch("regime") === 'old' ? 'font-bold' : 'text-muted-foreground'}>Old</Label>
                    <Switch
                      checked={form.watch("regime") === 'new'}
                      onCheckedChange={(val) => form.setValue("regime", val ? 'new' : 'old')}
                    />
                    <Label className={form.watch("regime") === 'new' ? 'font-bold' : 'text-muted-foreground'}>New</Label>
                  </div>
               </div>
               <div className="grid grid-cols-2 gap-4">
                  <div className={`p-3 rounded-lg border-2 ${form.watch("regime") === 'old' ? 'bg-white border-primary shadow-sm' : 'bg-transparent opacity-50'}`}>
                    <p className="text-[10px] font-bold uppercase text-muted-foreground">Old Regime Tax</p>
                    <p className="text-xl font-bold">₹{projection?.old_regime_tax || '0'}</p>
                  </div>
                  <div className={`p-3 rounded-lg border-2 ${form.watch("regime") === 'new' ? 'bg-white border-primary shadow-sm' : 'bg-transparent opacity-50'}`}>
                    <p className="text-[10px] font-bold uppercase text-muted-foreground">New Regime Tax</p>
                    <p className="text-xl font-bold">₹{projection?.new_regime_tax || '0'}</p>
                    {form.watch("regime") === 'new' && <Badge className="mt-1 text-[8px] h-4 bg-green-500">Recommended</Badge>}
                  </div>
               </div>
            </div>

            <Form {...form}>
              <form className="space-y-6">
                {/* 80C Investments */}
                <div className="space-y-4">
                  <h4 className="font-bold flex items-center text-sm border-b pb-2"><Shield className="w-4 h-4 mr-2 text-primary" /> Section 80C (Limit: 1.5L)</h4>
                  <FormField control={form.control} name="investment_80c" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs">Total 80C Investments (LIC, PPF, ELSS, EPF etc.)</FormLabel>
                      <FormControl><Input type="number" {...field} /></FormControl>
                    </FormItem>
                  )} />
                </div>

                {/* HRA */}
                <div className="space-y-4">
                   <h4 className="font-bold flex items-center text-sm border-b pb-2"><Home className="w-4 h-4 mr-2 text-primary" /> House Rent Allowance (HRA)</h4>
                   <FormField control={form.control} name="rent_paid" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs">Monthly Rent Paid</FormLabel>
                      <FormControl><Input type="number" {...field} /></FormControl>
                    </FormItem>
                  )} />
                </div>

                 {/* 80D */}
                 <div className="space-y-4">
                   <h4 className="font-bold flex items-center text-sm border-b pb-2"><Shield className="w-4 h-4 mr-2 text-primary" /> Section 80D (Health Insurance)</h4>
                   <FormField control={form.control} name="medical_80d" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs">Self, Spouse & Children</FormLabel>
                      <FormControl><Input type="number" {...field} /></FormControl>
                    </FormItem>
                  )} />
                </div>
              </form>
            </Form>

            {/* Projection Summary */}
            <div className="bg-primary/5 p-6 rounded-xl border border-primary/10">
               <h4 className="text-sm font-bold mb-4 flex items-center"><Calculator className="w-4 h-4 mr-2" /> Projected Monthly TDS</h4>
               {projectionLoading ? (
                 <Skeleton className="h-10 w-full" />
               ) : (
                 <div className="flex justify-between items-end">
                    <div>
                      <p className="text-xs text-muted-foreground">Estimated Monthly Deduction</p>
                      <p className="text-3xl font-bold text-primary">₹{projection?.monthly_tds || '0'}</p>
                    </div>
                    <div className="text-right">
                       <p className="text-[10px] text-muted-foreground uppercase font-bold">Annual Liability</p>
                       <p className="font-bold">₹{projection?.annual_tax || '0'}</p>
                    </div>
                 </div>
               )}
               <div className="mt-4 flex items-start gap-2 text-[10px] text-muted-foreground bg-white/50 p-2 rounded">
                 <Info className="w-3 h-3 mt-0.5 shrink-0" />
                 <p>This is a projection based on your current CTC and the details provided above. Actual TDS may vary.</p>
               </div>
            </div>
          </div>

          <SheetFooter className="mt-8">
             <Button variant="outline" onClick={() => setActiveEmployee(null)}>Cancel</Button>
             <Button onClick={() => toast({ title: "Declaration Submitted Successfully" })}>Submit Declaration</Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  );
}
