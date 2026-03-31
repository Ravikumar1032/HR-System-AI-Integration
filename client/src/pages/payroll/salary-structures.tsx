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
import { Plus, Trash, Settings, Calculator, Edit, Loader2 } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";

export default function SalaryStructuresPage() {
  const { toast } = useToast();
  const [activeStructure, setActiveStructure] = useState<any>(null);
  const [previewCtc, setPreviewCtc] = useState<string>("600000");

  const { data: structures = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/payroll/structures"],
  });

  const { data: components = [] } = useQuery<any[]>({
    queryKey: ["/api/payroll/components"],
  });

  const { data: preview = null, isFetching: previewLoading } = useQuery<any>({
    queryKey: [`/api/payroll/employee-salary/preview`, previewCtc],
    enabled: !!previewCtc && !!activeStructure,
  });

  return (
    <div className="p-6">
      <PageHeader title="Salary Structures" description="Manage payroll templates and templates">
        <Button size="sm">
          <Plus className="w-4 h-4 mr-2" /> Add Structure
        </Button>
      </PageHeader>

      <div className="grid grid-cols-12 gap-6">
        {/* Left Panel: Structures List */}
        <div className="col-span-12 lg:col-span-4 space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-sm">Available Structures</CardTitle></CardHeader>
            <CardContent className="p-0">
              {isLoading ? (
                <div className="p-4 space-y-2"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div>
              ) : structures.length === 0 ? (
                <div className="p-12 text-center text-muted-foreground">No structures found</div>
              ) : (
                <div className="divide-y">
                  {structures.map((s) => (
                    <div
                      key={s.id}
                      className={`p-4 cursor-pointer hover:bg-muted/50 flex justify-between items-center ${activeStructure?.id === s.id ? 'bg-muted border-l-4 border-primary' : ''}`}
                      onClick={() => setActiveStructure(s)}
                    >
                      <div>
                        <p className="font-medium text-sm">{s.name}</p>
                        <p className="text-xs text-muted-foreground">{s.description || 'No description'}</p>
                      </div>
                      <Badge variant="outline">{s.componentCount || 0} items</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Panel: Structure Detail & Preview */}
        <div className="col-span-12 lg:col-span-8 space-y-6">
          {!activeStructure ? (
            <Card className="h-64 flex flex-col items-center justify-center text-muted-foreground">
              <Settings className="w-12 h-12 mb-4 opacity-10" />
              <p>Select a structure to view details</p>
            </Card>
          ) : (
            <>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle>{activeStructure.name}</CardTitle>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm">
                      <Plus className="w-4 h-4 mr-2" /> Add Component
                    </Button>
                    <Button variant="destructive" size="sm" onClick={() => toast({ title: "Deleted" })}>
                      <Trash className="w-4 h-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Component</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Calculation</TableHead>
                        <TableHead>Value/Formula</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {activeStructure.components?.map((c: any) => (
                        <TableRow key={c.id}>
                          <TableCell className="font-medium">{c.name} <span className="text-xs text-muted-foreground">({c.code})</span></TableCell>
                          <TableCell className="capitalize text-xs">{c.type}</TableCell>
                          <TableCell className="capitalize text-xs">{c.calcType}</TableCell>
                          <TableCell className="font-mono text-xs">{c.calcType === 'formula' ? c.formula : c.defaultValue}</TableCell>
                          <TableCell className="text-right">
                            <Button variant="ghost" size="sm"><Trash className="w-3 h-3" /></Button>
                          </TableCell>
                        </TableRow>
                      )) || (
                         <TableRow><TableCell colSpan={5} className="text-center py-6 text-muted-foreground">No components assigned</TableCell></TableRow>
                      )}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              <Card className="bg-primary/5 border-primary/20">
                <CardHeader><CardTitle className="text-sm flex items-center"><Calculator className="w-4 h-4 mr-2" /> Live CTC Preview</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex gap-4 items-end">
                    <div className="flex-1 space-y-2">
                      <FormLabel>Enter Annual CTC (₹)</FormLabel>
                      <Input
                        type="number"
                        value={previewCtc}
                        onChange={(e) => setPreviewCtc(e.target.value)}
                        placeholder="e.g. 600000"
                        className="bg-white"
                      />
                    </div>
                    <Button onClick={() => queryClient.invalidateQueries({ queryKey: [`/api/payroll/employee-salary/preview`] })}>
                      Update Preview
                    </Button>
                  </div>

                  {previewLoading ? (
                    <div className="space-y-2"><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-full" /></div>
                  ) : preview && (
                    <div className="grid grid-cols-2 gap-6 bg-white p-4 rounded-lg border">
                      <div className="space-y-2">
                        <h4 className="font-bold text-xs uppercase text-muted-foreground border-b pb-1">Earnings (Monthly)</h4>
                        {preview.earnings.map((e: any) => (
                          <div key={e.code} className="flex justify-between text-sm">
                            <span>{e.name}</span>
                            <span className="font-medium">₹{Number(e.amount).toLocaleString()}</span>
                          </div>
                        ))}
                        <div className="flex justify-between font-bold text-sm pt-2 border-t">
                          <span>Gross Salary</span>
                          <span>₹{Number(preview.gross_salary).toLocaleString()}</span>
                        </div>
                      </div>
                      <div className="space-y-2">
                         <h4 className="font-bold text-xs uppercase text-muted-foreground border-b pb-1">Deductions</h4>
                         <div className="flex justify-between text-sm"><span>PF</span><span>₹{Number(preview.pf?.employee_pf || 0).toLocaleString()}</span></div>
                         <div className="flex justify-between text-sm"><span>TDS (Est.)</span><span>₹{Number(preview.tds?.monthly_tds || 0).toLocaleString()}</span></div>
                         <div className="flex justify-between font-bold text-sm pt-2 border-t text-green-700">
                          <span>Est. Net Pay</span>
                          <span>₹{Number(preview.net_salary).toLocaleString()}</span>
                        </div>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
