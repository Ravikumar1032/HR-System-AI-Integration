import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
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
  Form, FormControl, FormField, FormItem, FormLabel, FormMessage,
} from "@/components/ui/form";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, MoreHorizontal, Edit, Trash2, Loader2 } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import type { LeaveType } from "@shared/schema";

const formSchema = z.object({
  name: z.string().min(1, "Name required"),
  code: z.string().min(1, "Code required"),
  daysAllowed: z.string().min(1, "Days required"),
  carryForward: z.boolean().default(false),
  encashable: z.boolean().default(false),
  requiresApproval: z.boolean().default(true),
  isPaid: z.boolean().default(true),
  description: z.string().optional(),
});
type FormValues = z.infer<typeof formSchema>;

export default function LeaveTypesPage() {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<LeaveType | null>(null);

  const { data: leaveTypes = [], isLoading } = useQuery<LeaveType[]>({ queryKey: ["/api/leave-types"] });

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { carryForward: false, encashable: false, requiresApproval: true, isPaid: true },
  });

  const saveMutation = useMutation({
    mutationFn: async (data: FormValues) => {
      const payload = { ...data, daysAllowed: parseInt(data.daysAllowed) };
      if (editing) return (await apiRequest("PUT", `/api/leave-types/${editing.id}`, payload)).json();
      return (await apiRequest("POST", "/api/leave-types", payload)).json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leave-types"] });
      toast({ title: editing ? "Updated" : "Leave type created" });
      handleClose();
    },
    onError: () => toast({ title: "Failed to save", variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/leave-types/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leave-types"] });
      toast({ title: "Leave type deleted" });
    },
  });

  const handleOpen = (lt?: LeaveType) => {
    setEditing(lt ?? null);
    form.reset(lt ? {
      name: lt.name, code: lt.code, daysAllowed: lt.daysAllowedPerYear?.toString() ?? "0",
      carryForward: (lt.carryForwardLimit ?? 0) > 0, encashable: lt.encashable,
      requiresApproval: lt.requiresApproval, isPaid: lt.isPaid,
      description: "",
    } : { carryForward: false, encashable: false, requiresApproval: true, isPaid: true });
    setOpen(true);
  };
  const handleClose = () => { setOpen(false); setEditing(null); form.reset(); };

  return (
    <div className="p-6">
      <PageHeader title="Leave Types" description="Configure leave policies">
        <Button size="sm" onClick={() => handleOpen()} data-testid="button-add-leave-type">
          <Plus className="w-4 h-4 mr-2" />Add Leave Type
        </Button>
      </PageHeader>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Code</TableHead>
                <TableHead>Days/Year</TableHead>
                <TableHead>Paid</TableHead>
                <TableHead>Carry Forward</TableHead>
                <TableHead>Encashable</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-14" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                [...Array(5)].map((_, i) => <TableRow key={i}>{[...Array(8)].map((__, j) => <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>)}</TableRow>)
              ) : leaveTypes.map((lt) => (
                <TableRow key={lt.id}>
                  <TableCell className="font-medium">{lt.name}</TableCell>
                  <TableCell><code className="text-xs bg-muted px-1.5 py-0.5 rounded font-mono">{lt.code}</code></TableCell>
                  <TableCell className="font-semibold">{lt.daysAllowedPerYear ?? "0"}</TableCell>
                  <TableCell><Badge variant={lt.isPaid ? "default" : "outline"} className="text-xs">{lt.isPaid ? "Paid" : "Unpaid"}</Badge></TableCell>
                  <TableCell><Badge variant={(lt.carryForwardLimit ?? 0) > 0 ? "secondary" : "outline"} className="text-xs">{(lt.carryForwardLimit ?? 0) > 0 ? "Yes" : "No"}</Badge></TableCell>
                  <TableCell><Badge variant={lt.encashable ? "secondary" : "outline"} className="text-xs">{lt.encashable ? "Yes" : "No"}</Badge></TableCell>
                  <TableCell><Badge variant={lt.isActive ? "default" : "secondary"} className="text-xs">{lt.isActive ? "Active" : "Inactive"}</Badge></TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild><Button variant="ghost" size="icon"><MoreHorizontal className="w-4 h-4" /></Button></DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => handleOpen(lt)}><Edit className="w-4 h-4 mr-2" />Edit</DropdownMenuItem>
                        <DropdownMenuItem className="text-destructive" onClick={() => deleteMutation.mutate(lt.id)}><Trash2 className="w-4 h-4 mr-2" />Delete</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? "Edit Leave Type" : "Add Leave Type"}</DialogTitle></DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit((d) => saveMutation.mutate(d))} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <FormField control={form.control} name="name" render={({ field }) => (
                  <FormItem><FormLabel>Name *</FormLabel><FormControl><Input {...field} placeholder="e.g. Sick Leave" /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="code" render={({ field }) => (
                  <FormItem><FormLabel>Code *</FormLabel><FormControl><Input {...field} placeholder="e.g. SL" /></FormControl><FormMessage /></FormItem>
                )} />
              </div>
              <FormField control={form.control} name="daysAllowed" render={({ field }) => (
                <FormItem><FormLabel>Days Allowed Per Year *</FormLabel><FormControl><Input {...field} type="number" /></FormControl><FormMessage /></FormItem>
              )} />
              <div className="grid grid-cols-2 gap-4">
                {(["isPaid", "requiresApproval", "carryForward", "encashable"] as const).map((name) => (
                  <FormField key={name} control={form.control} name={name} render={({ field }) => (
                    <FormItem className="flex items-center justify-between rounded-lg border p-3">
                      <FormLabel className="text-sm capitalize">{name.replace(/([A-Z])/g, ' $1').trim()}</FormLabel>
                      <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                    </FormItem>
                  )} />
                ))}
              </div>
              <DialogFooter>
                <Button variant="outline" type="button" onClick={handleClose}>Cancel</Button>
                <Button type="submit" disabled={saveMutation.isPending}>
                  {saveMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
