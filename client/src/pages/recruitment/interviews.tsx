import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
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
import { Plus, CalendarDays, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import type { Interview, Candidate } from "@shared/schema";

type InterviewWithDetails = Interview & { candidateName?: string; interviewerName?: string; };

const statusColors: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  scheduled: "secondary", completed: "default", cancelled: "destructive", no_show: "destructive",
};

export default function InterviewsPage() {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);

  const { data: interviews = [], isLoading } = useQuery<InterviewWithDetails[]>({ queryKey: ["/api/interviews"] });
  const { data: candidates = [] } = useQuery<Candidate[]>({ queryKey: ["/api/candidates"] });
  const { data: employees = [] } = useQuery<{ id: number; firstName: string; lastName: string }[]>({ queryKey: ["/api/employees"] });

  const form = useForm({
    defaultValues: { candidateId: "", jobId: "", interviewerId: "", scheduledAt: "", type: "technical", mode: "video", duration: "60", notes: "" },
  });

  const createMutation = useMutation({
    mutationFn: async (data: Record<string, string>) => {
      const res = await apiRequest("POST", "/api/interviews", {
        ...data,
        candidateId: parseInt(data.candidateId),
        jobId: candidates.find(c => c.id.toString() === data.candidateId)?.jobId ?? 0,
        interviewerId: data.interviewerId ? parseInt(data.interviewerId) : null,
        scheduledAt: new Date(data.scheduledAt),
        duration: parseInt(data.duration),
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/interviews"] });
      toast({ title: "Interview scheduled" });
      setOpen(false); form.reset();
    },
    onError: () => toast({ title: "Failed", variant: "destructive" }),
  });

  return (
    <div className="p-6">
      <PageHeader title="Interviews" description={`${interviews.length} scheduled`}>
        <Button size="sm" onClick={() => setOpen(true)} data-testid="button-schedule-interview">
          <Plus className="w-4 h-4 mr-2" />Schedule Interview
        </Button>
      </PageHeader>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Candidate</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Mode</TableHead>
                <TableHead>Scheduled</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Rating</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                [...Array(4)].map((_, i) => <TableRow key={i}>{[...Array(7)].map((__, j) => <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>)}</TableRow>)
              ) : interviews.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-12">
                    <CalendarDays className="w-10 h-10 mx-auto mb-2 opacity-30 text-muted-foreground" />
                    <p className="text-muted-foreground">No interviews scheduled</p>
                  </TableCell>
                </TableRow>
              ) : interviews.map((iv) => (
                <TableRow key={iv.id}>
                  <TableCell className="font-medium text-sm">{iv.candidateName ?? `Candidate #${iv.candidateId}`}</TableCell>
                  <TableCell><Badge variant="outline" className="capitalize text-xs">{iv.interviewType ?? "technical"}</Badge></TableCell>
                  <TableCell className="capitalize text-sm">{iv.mode ?? "video"}</TableCell>
                  <TableCell className="text-sm">{format(new Date(iv.scheduledAt), "MMM d, h:mm a")}</TableCell>
                  <TableCell className="text-sm">{iv.durationMinutes ?? 60} min</TableCell>
                  <TableCell><Badge variant={statusColors[iv.status]} className="capitalize text-xs">{iv.status}</Badge></TableCell>
                  <TableCell className="text-sm">{iv.overallRating != null ? `${iv.overallRating}/5` : "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Schedule Interview</DialogTitle></DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit((d) => createMutation.mutate(d))} className="space-y-4">
              <FormField control={form.control} name="candidateId" render={({ field }) => (
                <FormItem>
                  <FormLabel>Candidate</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl><SelectTrigger><SelectValue placeholder="Select candidate" /></SelectTrigger></FormControl>
                    <SelectContent>{candidates.map(c => <SelectItem key={c.id} value={c.id.toString()}>{c.firstName} {c.lastName}</SelectItem>)}</SelectContent>
                  </Select>
                </FormItem>
              )} />
              <FormField control={form.control} name="scheduledAt" render={({ field }) => (
                <FormItem><FormLabel>Date & Time</FormLabel><FormControl><Input {...field} type="datetime-local" /></FormControl></FormItem>
              )} />
              <div className="grid grid-cols-3 gap-3">
                <FormField control={form.control} name="type" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Type</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        {["technical", "hr", "managerial", "final"].map(t => <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </FormItem>
                )} />
                <FormField control={form.control} name="mode" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Mode</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="video">Video</SelectItem>
                        <SelectItem value="in_person">In Person</SelectItem>
                        <SelectItem value="phone">Phone</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )} />
                <FormField control={form.control} name="duration" render={({ field }) => (
                  <FormItem><FormLabel>Duration (min)</FormLabel><FormControl><Input {...field} type="number" /></FormControl></FormItem>
                )} />
              </div>
              <FormField control={form.control} name="notes" render={({ field }) => (
                <FormItem><FormLabel>Notes</FormLabel><FormControl><Textarea {...field} rows={2} /></FormControl></FormItem>
              )} />
              <DialogFooter>
                <Button variant="outline" type="button" onClick={() => setOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Schedule"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
