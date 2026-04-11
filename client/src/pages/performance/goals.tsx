import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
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
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, MoreHorizontal, Edit, Target, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import type { Goal } from "@shared/schema";

type GoalWithEmployee = Goal & { employeeName?: string; };

const statusColors: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  active: "default", completed: "secondary", paused: "outline", cancelled: "destructive",
};

const priorityColors: Record<string, string> = {
  low: "text-blue-500", medium: "text-orange-500", high: "text-red-500",
};

const formSchema = z.object({
  employeeId: z.string().min(1),
  title: z.string().min(1),
  description: z.string().optional(),
  type: z.string().default("okr"),
  priority: z.string().default("medium"),
  target: z.string().optional(),
  dueDate: z.string().optional(),
  period: z.string().default("quarterly"),
});
type FormValues = z.infer<typeof formSchema>;

export default function GoalsPage() {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Goal | null>(null);
  const [progressGoal, setProgressGoal] = useState<Goal | null>(null);
  const [progress, setProgress] = useState(0);

  const { data: goals = [], isLoading } = useQuery<GoalWithEmployee[]>({ 
    queryKey: ["/api/goals"],
    select: (data: any[]) => data.map(item => item.goal ? { ...item.goal, employeeName: `${item.employee?.firstName || ''} ${item.employee?.lastName || ''}`.trim() } : item)
  });
  const { data: employees = [] } = useQuery<{ id: number; firstName: string; lastName: string }[]>({ queryKey: ["/api/employees"] });

  const form = useForm<FormValues>({ resolver: zodResolver(formSchema), defaultValues: { type: "okr", priority: "medium", period: "quarterly" } });

  const saveMutation = useMutation({
    mutationFn: async (data: FormValues) => {
      const payload = { ...data, employeeId: parseInt(data.employeeId) };
      if (editing) return (await apiRequest("PUT", `/api/goals/${editing.id}`, payload)).json();
      return (await apiRequest("POST", "/api/goals", payload)).json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/goals"] });
      toast({ title: editing ? "Goal updated" : "Goal created" });
      setOpen(false); setEditing(null); form.reset();
    },
    onError: () => toast({ title: "Failed", variant: "destructive" }),
  });

  const updateProgressMutation = useMutation({
    mutationFn: ({ id, progress }: { id: number; progress: number }) =>
      apiRequest("PATCH", `/api/goals/${id}/progress`, { progress }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/goals"] });
      toast({ title: "Progress updated" });
      setProgressGoal(null);
    },
  });

  return (
    <div className="p-6">
      <PageHeader title="Goals & OKRs" description={`${goals.length} goals`}>
        <Button size="sm" onClick={() => { setEditing(null); form.reset({ type: "okr", priority: "medium", period: "quarterly" }); setOpen(true); }} data-testid="button-add-goal">
          <Plus className="w-4 h-4 mr-2" />Add Goal
        </Button>
      </PageHeader>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {isLoading ? (
          [...Array(6)].map((_, i) => <Card key={i}><CardContent className="p-5 space-y-3"><Skeleton className="h-4 w-3/4" /><Skeleton className="h-3 w-full" /><Skeleton className="h-2 w-full" /></CardContent></Card>)
        ) : goals.length === 0 ? (
          <div className="col-span-full text-center py-16 text-muted-foreground">
            <Target className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p>No goals created yet</p>
          </div>
        ) : goals.map((goal) => (
          <Card key={goal.id} className="hover-elevate" data-testid={`goal-card-${goal.id}`}>
            <CardContent className="p-5">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant={statusColors[goal.status]} className="text-xs capitalize">{goal.status}</Badge>
                  <Badge variant="outline" className="text-xs uppercase">{goal.type}</Badge>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-7 w-7"><MoreHorizontal className="w-4 h-4" /></Button></DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => { setEditing(goal); form.reset({ employeeId: goal.employeeId.toString(), title: goal.title, description: goal.description ?? "", type: goal.type ?? "okr", priority: "medium", target: "", dueDate: goal.dueDate ?? "", period: "quarterly" }); setOpen(true); }}>
                      <Edit className="w-4 h-4 mr-2" />Edit
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => { setProgressGoal(goal); setProgress(Number(goal.progress ?? 0)); }}>
                      <Target className="w-4 h-4 mr-2" />Update Progress
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              <h3 className="font-semibold text-sm mb-1 line-clamp-2">{goal.title}</h3>
              {goal.description && <p className="text-xs text-muted-foreground mb-3 line-clamp-2">{goal.description}</p>}
              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">Progress</span>
                  <span className="font-medium">{Number(goal.progress ?? 0)}%</span>
                </div>
                <Progress value={Number(goal.progress ?? 0)} className="h-1.5" />
              </div>
              <div className="mt-3 pt-3 border-t flex items-center justify-between">
                <span className="text-xs text-muted-foreground">{goal.employeeName ?? `Employee #${goal.employeeId}`}</span>
                {goal.dueDate && <span className="text-xs text-muted-foreground">{format(new Date(goal.dueDate), "MMM d, yyyy")}</span>}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent aria-describedby="goal-dialog-description">
          <p id="goal-dialog-description" className="sr-only">Form to create or edit an employee goal</p>
          <DialogHeader><DialogTitle>{editing ? "Edit Goal" : "Create Goal"}</DialogTitle></DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit((d) => saveMutation.mutate(d))} className="space-y-4">
              <FormField control={form.control} name="employeeId" render={({ field }) => (
                <FormItem>
                  <FormLabel>Employee</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl><SelectTrigger><SelectValue placeholder="Select employee" /></SelectTrigger></FormControl>
                    <SelectContent>{employees.map(e => <SelectItem key={e.id} value={e.id.toString()}>{e.firstName} {e.lastName}</SelectItem>)}</SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="title" render={({ field }) => (
                <FormItem><FormLabel>Goal Title *</FormLabel><FormControl><Input {...field} placeholder="e.g. Launch new product feature" /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="description" render={({ field }) => (
                <FormItem><FormLabel>Description</FormLabel><FormControl><Textarea {...field} rows={2} /></FormControl></FormItem>
              )} />
              <div className="grid grid-cols-3 gap-3">
                <FormField control={form.control} name="type" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Type</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="okr">OKR</SelectItem>
                        <SelectItem value="kpi">KPI</SelectItem>
                        <SelectItem value="individual">Individual</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )} />
                <FormField control={form.control} name="priority" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Priority</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="low">Low</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )} />
                <FormField control={form.control} name="period" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Period</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="quarterly">Quarterly</SelectItem>
                        <SelectItem value="half_yearly">Half-yearly</SelectItem>
                        <SelectItem value="annual">Annual</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )} />
              </div>
              <FormField control={form.control} name="dueDate" render={({ field }) => (
                <FormItem><FormLabel>Due Date</FormLabel><FormControl><Input {...field} type="date" /></FormControl></FormItem>
              )} />
              <DialogFooter>
                <Button variant="outline" type="button" onClick={() => setOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={saveMutation.isPending}>
                  {saveMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Progress Dialog */}
      <Dialog open={progressGoal !== null} onOpenChange={() => setProgressGoal(null)}>
        <DialogContent aria-describedby="progress-dialog-description">
          <p id="progress-dialog-description" className="sr-only">Update the progress of your goal</p>
          <DialogHeader><DialogTitle>Update Progress: {progressGoal?.title}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-2 block">Progress: {progress}%</label>
              <Input type="range" min={0} max={100} value={progress} onChange={(e) => setProgress(parseInt(e.target.value))} className="w-full" />
            </div>
            <Progress value={progress} className="h-2" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setProgressGoal(null)}>Cancel</Button>
            <Button onClick={() => progressGoal && updateProgressMutation.mutate({ id: progressGoal.id, progress })} disabled={updateProgressMutation.isPending}>
              Update
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
