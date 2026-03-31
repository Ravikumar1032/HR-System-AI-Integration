import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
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
import { Plus, MoreHorizontal, Edit, Users, MapPin, Briefcase, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import type { Job, Department } from "@shared/schema";

const statusColors: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  open: "default", draft: "secondary", closed: "outline", on_hold: "destructive",
};

export default function JobsPage() {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Job | null>(null);

  const { data: jobs = [], isLoading } = useQuery<Job[]>({ queryKey: ["/api/jobs"] });
  const { data: departments = [] } = useQuery<Department[]>({ queryKey: ["/api/departments"] });

  const form = useForm({
    defaultValues: { title: "", description: "", requirements: "", location: "", departmentId: "", jobType: "full_time", status: "draft", visibility: "external", openings: "1" },
  });

  const saveMutation = useMutation({
    mutationFn: async (data: Record<string, string>) => {
      const payload = { ...data, departmentId: data.departmentId ? parseInt(data.departmentId) : null, openings: parseInt(data.openings ?? "1") };
      if (editing) return (await apiRequest("PUT", `/api/jobs/${editing.id}`, payload)).json();
      return (await apiRequest("POST", "/api/jobs", payload)).json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
      toast({ title: editing ? "Job updated" : "Job posted" });
      setOpen(false); setEditing(null); form.reset();
    },
    onError: () => toast({ title: "Failed", variant: "destructive" }),
  });

  const handleOpen = (j?: Job) => {
    setEditing(j ?? null);
    form.reset(j ? { title: j.title, description: j.description ?? "", requirements: j.requirements ?? "", location: j.location ?? "", departmentId: j.departmentId?.toString() ?? "", jobType: j.jobType ?? "full_time", status: j.status, visibility: j.visibility ?? "external", openings: j.openings?.toString() ?? "1" } : { status: "draft", visibility: "external", openings: "1", jobType: "full_time" });
    setOpen(true);
  };

  return (
    <div className="p-6">
      <PageHeader title="Job Postings" description={`${jobs.length} jobs`}>
        <Button size="sm" onClick={() => handleOpen()} data-testid="button-post-job">
          <Plus className="w-4 h-4 mr-2" />Post Job
        </Button>
      </PageHeader>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {isLoading ? (
          [...Array(6)].map((_, i) => <Card key={i}><CardContent className="p-5 space-y-3"><Skeleton className="h-5 w-3/4" /><Skeleton className="h-3 w-1/2" /><Skeleton className="h-3 w-full" /></CardContent></Card>)
        ) : jobs.length === 0 ? (
          <div className="col-span-full text-center py-16 text-muted-foreground">
            <Briefcase className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p>No job postings yet</p>
          </div>
        ) : jobs.map((job) => (
          <Card key={job.id} className="hover-elevate" data-testid={`job-card-${job.id}`}>
            <CardContent className="p-5">
              <div className="flex items-start justify-between mb-3">
                <Badge variant={statusColors[job?.status]} className="text-xs capitalize">{job?.status?.replace("_", " ") || "Unknown"}</Badge>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-7 w-7"><MoreHorizontal className="w-4 h-4" /></Button></DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => handleOpen(job)}><Edit className="w-4 h-4 mr-2" />Edit</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              <h3 className="font-semibold text-sm mb-2">{job.title}</h3>
              <div className="space-y-1 text-xs text-muted-foreground">
                {job.location && <p className="flex items-center gap-1.5"><MapPin className="w-3 h-3" />{job.location}</p>}
                <p className="flex items-center gap-1.5"><Briefcase className="w-3 h-3" /><span className="capitalize">{job.jobType?.replace("_", " ")}</span></p>
                <p className="flex items-center gap-1.5"><Users className="w-3 h-3" />{job.openings ?? 1} opening{(job.openings ?? 1) > 1 ? "s" : ""}</p>
              </div>
              {job.closingDate && (
                <div className="mt-3 pt-3 border-t text-xs text-muted-foreground">
                  Closes: {format(new Date(job.closingDate), "MMM d, yyyy")}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>{editing ? "Edit Job" : "Post Job"}</DialogTitle></DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit((d) => saveMutation.mutate(d))} className="space-y-4">
              <FormField control={form.control} name="title" render={({ field }) => (
                <FormItem><FormLabel>Job Title *</FormLabel><FormControl><Input {...field} placeholder="e.g. Senior React Developer" /></FormControl></FormItem>
              )} />
              <div className="grid grid-cols-2 gap-3">
                <FormField control={form.control} name="departmentId" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Department</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Select dept" /></SelectTrigger></FormControl>
                      <SelectContent>{departments.map(d => <SelectItem key={d.id} value={d.id.toString()}>{d.name}</SelectItem>)}</SelectContent>
                    </Select>
                  </FormItem>
                )} />
                <FormField control={form.control} name="location" render={({ field }) => (
                  <FormItem><FormLabel>Location</FormLabel><FormControl><Input {...field} placeholder="e.g. Bangalore" /></FormControl></FormItem>
                )} />
                <FormField control={form.control} name="jobType" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Job Type</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="full_time">Full Time</SelectItem>
                        <SelectItem value="part_time">Part Time</SelectItem>
                        <SelectItem value="contract">Contract</SelectItem>
                        <SelectItem value="remote">Remote</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )} />
                <FormField control={form.control} name="status" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Status</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="draft">Draft</SelectItem>
                        <SelectItem value="open">Open</SelectItem>
                        <SelectItem value="on_hold">On Hold</SelectItem>
                        <SelectItem value="closed">Closed</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )} />
                <FormField control={form.control} name="openings" render={({ field }) => (
                  <FormItem><FormLabel>Openings</FormLabel><FormControl><Input {...field} type="number" min="1" /></FormControl></FormItem>
                )} />
                <FormField control={form.control} name="visibility" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Visibility</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="internal">Internal</SelectItem>
                        <SelectItem value="external">External</SelectItem>
                        <SelectItem value="both">Both</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )} />
              </div>
              <FormField control={form.control} name="description" render={({ field }) => (
                <FormItem><FormLabel>Job Description</FormLabel><FormControl><Textarea {...field} rows={4} /></FormControl></FormItem>
              )} />
              <FormField control={form.control} name="requirements" render={({ field }) => (
                <FormItem><FormLabel>Requirements</FormLabel><FormControl><Textarea {...field} rows={3} /></FormControl></FormItem>
              )} />
              <DialogFooter>
                <Button variant="outline" type="button" onClick={() => setOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={saveMutation.isPending}>
                  {saveMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : (editing ? "Save Changes" : "Post Job")}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
