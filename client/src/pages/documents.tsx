import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Form, FormControl, FormField, FormItem, FormLabel,
} from "@/components/ui/form";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { Plus, MoreHorizontal, CheckCircle, XCircle, FileText, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import type { Document } from "@shared/schema";

type DocumentWithEmployee = Document & { employeeName?: string; };

const statusColors: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  submitted: "secondary", verified: "default", rejected: "destructive", expired: "outline",
};

const docTypes = ["aadhaar", "pan", "passport", "degree", "contract", "offer_letter", "other"];

export default function DocumentsPage() {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);

  const { data: documents = [], isLoading } = useQuery<DocumentWithEmployee[]>({ queryKey: ["/api/documents"] });
  const { data: employees = [] } = useQuery<{ id: number; firstName: string; lastName: string }[]>({ queryKey: ["/api/employees"] });

  const form = useForm({
    defaultValues: { employeeId: "", type: "aadhaar", name: "", fileUrl: "", expiryDate: "" },
  });

  const createMutation = useMutation({
    mutationFn: async (data: Record<string, string>) => {
      const res = await apiRequest("POST", "/api/documents", { ...data, employeeId: parseInt(data.employeeId) });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
      toast({ title: "Document added" });
      setOpen(false); form.reset();
    },
    onError: () => toast({ title: "Failed", variant: "destructive" }),
  });

  const verifyMutation = useMutation({
    mutationFn: (id: number) => apiRequest("PATCH", `/api/documents/${id}/verify`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
      toast({ title: "Document verified" });
    },
  });

  return (
    <div className="p-6">
      <PageHeader title="Documents" description={`${documents.length} documents`}>
        <Button size="sm" onClick={() => setOpen(true)} data-testid="button-add-document">
          <Plus className="w-4 h-4 mr-2" />Add Document
        </Button>
      </PageHeader>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Document</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Expiry</TableHead>
                <TableHead>Uploaded</TableHead>
                <TableHead className="w-14" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                [...Array(4)].map((_, i) => <TableRow key={i}>{[...Array(7)].map((__, j) => <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>)}</TableRow>)
              ) : documents.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-12">
                    <FileText className="w-10 h-10 mx-auto mb-2 opacity-30 text-muted-foreground" />
                    <p className="text-muted-foreground">No documents uploaded</p>
                  </TableCell>
                </TableRow>
              ) : documents.map((doc) => (
                <TableRow key={doc.id}>
                  <TableCell className="font-medium text-sm">{doc.employeeName ?? `Employee #${doc.employeeId}`}</TableCell>
                  <TableCell className="text-sm">{doc.fileName ?? "—"}</TableCell>
                  <TableCell><Badge variant="outline" className="capitalize text-xs">{(doc.docType ?? "other").replace("_", " ")}</Badge></TableCell>
                  <TableCell><Badge variant={statusColors[doc.status]} className="capitalize text-xs">{doc.status}</Badge></TableCell>
                  <TableCell className="text-sm text-muted-foreground">{doc.expiryDate ? format(new Date(doc.expiryDate), "MMM d, yyyy") : "—"}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{format(new Date(doc.uploadedAt), "MMM d, yyyy")}</TableCell>
                  <TableCell>
                    {doc.status === "submitted" && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild><Button variant="ghost" size="icon"><MoreHorizontal className="w-4 h-4" /></Button></DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => verifyMutation.mutate(doc.id)}>
                            <CheckCircle className="w-4 h-4 mr-2 text-green-500" />Verify
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Document</DialogTitle></DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit((d) => createMutation.mutate(d))} className="space-y-4">
              <FormField control={form.control} name="employeeId" render={({ field }) => (
                <FormItem>
                  <FormLabel>Employee</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl><SelectTrigger><SelectValue placeholder="Select employee" /></SelectTrigger></FormControl>
                    <SelectContent>{employees.map(e => <SelectItem key={e.id} value={e.id.toString()}>{e.firstName} {e.lastName}</SelectItem>)}</SelectContent>
                  </Select>
                </FormItem>
              )} />
              <FormField control={form.control} name="type" render={({ field }) => (
                <FormItem>
                  <FormLabel>Document Type</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>{docTypes.map(t => <SelectItem key={t} value={t} className="capitalize">{t.replace("_", " ")}</SelectItem>)}</SelectContent>
                  </Select>
                </FormItem>
              )} />
              <FormField control={form.control} name="name" render={({ field }) => (
                <FormItem><FormLabel>Document Name *</FormLabel><FormControl><Input {...field} placeholder="e.g. Aadhaar Card" /></FormControl></FormItem>
              )} />
              <FormField control={form.control} name="expiryDate" render={({ field }) => (
                <FormItem><FormLabel>Expiry Date (if applicable)</FormLabel><FormControl><Input {...field} type="date" /></FormControl></FormItem>
              )} />
              <DialogFooter>
                <Button variant="outline" type="button" onClick={() => setOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Add"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
