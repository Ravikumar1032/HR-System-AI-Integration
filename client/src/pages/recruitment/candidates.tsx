import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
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
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useForm } from "react-hook-form";
import { Plus, MoreHorizontal, ArrowRight, Users, Loader2, Sparkles, FileText, CheckCircle2, AlertCircle, Bot } from "lucide-react";
import { format } from "date-fns";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import type { Candidate, Job } from "@shared/schema";

type CandidateWithJob = Candidate & { jobTitle?: string | null; name?: string; experience?: number | null; };

const stageColors: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  applied: "secondary", screening: "secondary", interview: "default",
  offer: "default", hired: "default", rejected: "destructive",
};

const stages = ["applied", "screening", "interview", "offer", "hired", "rejected"];

interface ParsedResume {
  name?: string;
  email?: string;
  phone?: string;
  experience?: number;
  skills?: string;
  currentCompany?: string;
  currentRole?: string;
  education?: string;
  summary?: string;
}

export default function CandidatesPage() {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [stageFilter, setStageFilter] = useState("all");
  const [resumeOpen, setResumeOpen] = useState(false);
  const [resumeText, setResumeText] = useState("");
  const [parsedResume, setParsedResume] = useState<ParsedResume | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);

  const { data: candidates = [], isLoading } = useQuery<CandidateWithJob[]>({ queryKey: ["/api/candidates"] });
  const { data: jobs = [] } = useQuery<Job[]>({ queryKey: ["/api/jobs"] });

  const form = useForm({
    defaultValues: { jobId: "", name: "", email: "", phone: "", source: "direct", currentStage: "applied", skills: "", experience: "" },
  });

  const createMutation = useMutation({
    mutationFn: async (data: Record<string, string>) => {
      const res = await apiRequest("POST", "/api/candidates", {
        ...data,
        jobId: parseInt(data.jobId),
        experience: data.experience ? parseInt(data.experience) : null,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/candidates"] });
      toast({ title: "Candidate added" });
      setOpen(false); form.reset();
    },
    onError: () => toast({ title: "Failed", variant: "destructive" }),
  });

  const moveStageMutation = useMutation({
    mutationFn: ({ id, stage }: { id: number; stage: string }) =>
      apiRequest("PATCH", `/api/candidates/${id}/stage`, { stage }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/candidates"] });
      toast({ title: "Stage updated" });
    },
  });

  const parseMutation = useMutation({
    mutationFn: async (text: string) => {
      const response = await apiRequest("POST", "/api/ai/resume-parse", { resumeText: text });
      const res: { success: boolean; data: ParsedResume; error?: string } = await response.json();
      return res;
    },
    onSuccess: (data) => {
      if (data.error) { setParseError(data.error); return; }
      setParsedResume(data.data);
      setParseError(null);
    },
    onError: (e: Error) => setParseError(e.message),
  });

  function applyParsedResume() {
    if (!parsedResume) return;
    form.setValue("name", parsedResume.name ?? "");
    form.setValue("email", parsedResume.email ?? "");
    form.setValue("phone", parsedResume.phone ?? "");
    form.setValue("skills", parsedResume.skills ?? "");
    form.setValue("experience", parsedResume.experience?.toString() ?? "");
    setResumeOpen(false);
    setOpen(true);
    toast({ title: "Resume data applied to the form" });
  }

  const filtered = stageFilter === "all" ? candidates : candidates.filter(c => c.currentStage === stageFilter);

  return (
    <div className="p-6">
      <PageHeader title="Candidates" description={`${filtered.length} candidates`}>
        <Select value={stageFilter} onValueChange={setStageFilter}>
          <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Stages</SelectItem>
            {stages.map(s => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button variant="outline" size="sm" onClick={() => { setResumeOpen(true); setParsedResume(null); setParseError(null); setResumeText(""); }} data-testid="button-parse-resume">
          <Sparkles className="w-4 h-4 mr-2 text-primary" />Parse Resume (AI)
        </Button>
        <Button size="sm" onClick={() => setOpen(true)} data-testid="button-add-candidate">
          <Plus className="w-4 h-4 mr-2" />Add Candidate
        </Button>
      </PageHeader>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Candidate</TableHead>
                <TableHead>Job</TableHead>
                <TableHead>Stage</TableHead>
                <TableHead>Source</TableHead>
                <TableHead>Experience</TableHead>
                <TableHead>Applied</TableHead>
                <TableHead className="w-24" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                [...Array(4)].map((_, i) => <TableRow key={i}>{[...Array(7)].map((__, j) => <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>)}</TableRow>)
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-12">
                    <Users className="w-10 h-10 mx-auto mb-2 opacity-30 text-muted-foreground" />
                    <p className="text-muted-foreground">No candidates</p>
                  </TableCell>
                </TableRow>
              ) : filtered.map((c) => (
                <TableRow key={c.id} data-testid={`row-candidate-${c.id}`}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Avatar className="w-8 h-8">
                        <AvatarFallback className="text-xs bg-primary/10 text-primary">{(c.name ?? `${c.firstName} ${c.lastName}`).slice(0, 2).toUpperCase()}</AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-medium text-sm">{c.name}</p>
                        <p className="text-xs text-muted-foreground">{c.email}</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-sm">{c.jobTitle ?? `Job #${c.jobId}`}</TableCell>
                  <TableCell><Badge variant={stageColors[c.currentStage ?? ""] ?? "default"} className="capitalize text-xs">{c.currentStage}</Badge></TableCell>
                  <TableCell className="text-sm capitalize">{c.source ?? "—"}</TableCell>
                  <TableCell className="text-sm">{c.experience != null ? `${c.experience}y` : "—"}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{format(new Date(c.createdAt), "MMM d, yyyy")}</TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild><Button variant="ghost" size="icon"><MoreHorizontal className="w-4 h-4" /></Button></DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem className="text-xs font-medium text-muted-foreground" disabled>Move to stage:</DropdownMenuItem>
                        {stages.filter(s => s !== c.currentStage).map(s => (
                          <DropdownMenuItem key={s} className="capitalize" onClick={() => moveStageMutation.mutate({ id: c.id, stage: s })}>
                            <ArrowRight className="w-3 h-3 mr-2" />{s}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Add Candidate Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Candidate</DialogTitle></DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit((d) => createMutation.mutate(d))} className="space-y-4">
              <FormField control={form.control} name="jobId" render={({ field }) => (
                <FormItem>
                  <FormLabel>Job</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl><SelectTrigger><SelectValue placeholder="Select job" /></SelectTrigger></FormControl>
                    <SelectContent>{jobs.map(j => <SelectItem key={j.id} value={j.id.toString()}>{j.title}</SelectItem>)}</SelectContent>
                  </Select>
                </FormItem>
              )} />
              <div className="grid grid-cols-2 gap-3">
                <FormField control={form.control} name="name" render={({ field }) => (
                  <FormItem><FormLabel>Full Name *</FormLabel><FormControl><Input {...field} data-testid="input-candidate-name" /></FormControl></FormItem>
                )} />
                <FormField control={form.control} name="email" render={({ field }) => (
                  <FormItem><FormLabel>Email *</FormLabel><FormControl><Input {...field} type="email" data-testid="input-candidate-email" /></FormControl></FormItem>
                )} />
                <FormField control={form.control} name="phone" render={({ field }) => (
                  <FormItem><FormLabel>Phone</FormLabel><FormControl><Input {...field} data-testid="input-candidate-phone" /></FormControl></FormItem>
                )} />
                <FormField control={form.control} name="experience" render={({ field }) => (
                  <FormItem><FormLabel>Experience (years)</FormLabel><FormControl><Input {...field} type="number" data-testid="input-candidate-experience" /></FormControl></FormItem>
                )} />
                <FormField control={form.control} name="source" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Source</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        {["linkedin", "naukri", "referral", "direct", "other"].map(s => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </FormItem>
                )} />
              </div>
              <FormField control={form.control} name="skills" render={({ field }) => (
                <FormItem><FormLabel>Skills</FormLabel><FormControl><Textarea {...field} rows={2} placeholder="React, TypeScript, Node.js..." data-testid="input-candidate-skills" /></FormControl></FormItem>
              )} />
              <DialogFooter>
                <Button variant="outline" type="button" onClick={() => setOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={createMutation.isPending} data-testid="button-submit-candidate">
                  {createMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Add"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* AI Resume Parse Dialog */}
      <Dialog open={resumeOpen} onOpenChange={setResumeOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Bot className="w-5 h-5 text-primary" />
              AI Resume Parser
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <p className="text-sm text-muted-foreground mb-2">
                Paste the resume text below. The AI will extract candidate information and pre-fill the form for you.
              </p>
              <Textarea
                value={resumeText}
                onChange={(e) => setResumeText(e.target.value)}
                rows={8}
                placeholder="Paste resume text here... (name, email, phone, skills, work experience, education)"
                className="font-mono text-xs resize-none"
                data-testid="textarea-resume-text"
              />
            </div>

            {parseError && (
              <Alert variant={parseError.includes("API key not configured") || parseError.includes("quota") ? "default" : "destructive"}>
                <AlertCircle className="w-4 h-4" />
                <AlertDescription>
                  {parseError.includes("API key not configured") ? (
                    <>
                      {parseError}{" "}
                      <a href="/ai-settings" className="underline font-medium">Go to AI Settings →</a>
                    </>
                  ) : parseError.includes("quota") || parseError.includes("exceeded") ? (
                    <>
                      API quota exceeded. Please use a fresh Google Gemini API key with available quota.{" "}
                      <a href="/ai-settings" className="underline font-medium">Update key in AI Settings →</a>
                    </>
                  ) : parseError}
                </AlertDescription>
              </Alert>
            )}

            {parsedResume && (
              <Card className="border-green-200 bg-green-50 dark:bg-green-950/20">
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <CheckCircle2 className="w-4 h-4 text-green-600" />
                    <p className="text-sm font-semibold text-green-800 dark:text-green-400">Resume parsed successfully</p>
                  </div>
                  <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
                    {parsedResume.name && <div><span className="text-muted-foreground">Name:</span> <span className="font-medium">{parsedResume.name}</span></div>}
                    {parsedResume.email && <div><span className="text-muted-foreground">Email:</span> <span className="font-medium">{parsedResume.email}</span></div>}
                    {parsedResume.phone && <div><span className="text-muted-foreground">Phone:</span> <span className="font-medium">{parsedResume.phone}</span></div>}
                    {parsedResume.experience != null && <div><span className="text-muted-foreground">Experience:</span> <span className="font-medium">{parsedResume.experience} years</span></div>}
                    {parsedResume.currentRole && <div><span className="text-muted-foreground">Current Role:</span> <span className="font-medium">{parsedResume.currentRole}</span></div>}
                    {parsedResume.currentCompany && <div><span className="text-muted-foreground">Company:</span> <span className="font-medium">{parsedResume.currentCompany}</span></div>}
                    {parsedResume.education && <div className="col-span-2"><span className="text-muted-foreground">Education:</span> <span className="font-medium">{parsedResume.education}</span></div>}
                    {parsedResume.skills && <div className="col-span-2"><span className="text-muted-foreground">Skills:</span> <span className="font-medium">{parsedResume.skills}</span></div>}
                    {parsedResume.summary && <div className="col-span-2"><span className="text-muted-foreground">Summary:</span> <span className="font-medium">{parsedResume.summary}</span></div>}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setResumeOpen(false)}>Cancel</Button>
            {!parsedResume ? (
              <Button
                onClick={() => parseMutation.mutate(resumeText)}
                disabled={!resumeText.trim() || parseMutation.isPending}
                data-testid="button-ai-parse"
              >
                {parseMutation.isPending ? (
                  <><Loader2 className="w-4 h-4 animate-spin mr-2" />Parsing...</>
                ) : (
                  <><Sparkles className="w-4 h-4 mr-2" />Parse with AI</>
                )}
              </Button>
            ) : (
              <Button onClick={applyParsedResume} data-testid="button-apply-resume">
                <FileText className="w-4 h-4 mr-2" />
                Apply to Form
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
