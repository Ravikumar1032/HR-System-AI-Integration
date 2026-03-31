import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { MapPin, Briefcase, DollarSign, ArrowLeft, Settings, Eye, AlertTriangle } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";

interface Job {
  id: number;
  title: string;
  description?: string;
  requirements?: string;
  responsibilities?: string;
  department?: string;
  location?: string;
  minSalary?: string;
  maxSalary?: string;
  currency?: string;
  status?: string;
  openings?: number;
  employmentType?: string;
  minExperience?: number;
  maxExperience?: number;
  closingDate?: string;
}

interface CareersSettings {
  isPublicCareersEnabled: boolean;
  isMaintenanceMode: boolean;
  hideAllJobs: boolean;
  companyLogoUrl?: string;
  companyAbout?: string;
  pageHeaderBanner?: string;
  primaryColor?: string;
  pipelineStages?: string[];
}

const DEFAULT_SETTINGS: CareersSettings = {
  isPublicCareersEnabled: true,
  isMaintenanceMode: false,
  hideAllJobs: false,
  primaryColor: "#3b82f6",
  pageHeaderBanner: "Join our team",
  companyAbout: "",
};

export default function CareersPreviewPage() {
  const [, setLocation] = useLocation();
  const [selectedJobId, setSelectedJobId] = useState<number | null>(null);

  const { data: jobsRaw = [], isLoading: jobsLoading } = useQuery({
    queryKey: ["jobs"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/jobs");
      const data = await res.json();
      return Array.isArray(data) ? data : (data?.data ?? data?.jobs ?? []);
    },
  });

  const jobs: Job[] = Array.isArray(jobsRaw) ? jobsRaw : [];

  const { data: settingsRaw } = useQuery({
    queryKey: ["careers-settings"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/careers-settings");
      return res.json() as Promise<CareersSettings>;
    },
  });

  const settings: CareersSettings = { ...DEFAULT_SETTINGS, ...(settingsRaw ?? {}) };
  const selectedJob = selectedJobId != null ? jobs.find((j) => j.id === selectedJobId) : null;

  const primaryColor = settings.primaryColor ?? "#3b82f6";

  const formatSalary = (job: Job) => {
    if (!job.minSalary && !job.maxSalary) return null;
    const cur = job.currency ?? "INR";
    if (job.minSalary && job.maxSalary)
      return `${cur} ${Number(job.minSalary).toLocaleString()} – ${Number(job.maxSalary).toLocaleString()}`;
    if (job.minSalary) return `${cur} ${Number(job.minSalary).toLocaleString()}+`;
    return `Up to ${cur} ${Number(job.maxSalary).toLocaleString()}`;
  };

  const formatExp = (job: Job) => {
    if (job.minExperience == null && job.maxExperience == null) return null;
    if (job.minExperience != null && job.maxExperience != null)
      return `${job.minExperience}–${job.maxExperience} yrs`;
    if (job.minExperience != null) return `${job.minExperience}+ yrs`;
    return `Up to ${job.maxExperience} yrs`;
  };

  return (
    <div className="p-6">
      {/* ── HR TOOLBAR ──────────────────────────── */}
      <div className="flex items-center justify-between mb-6 p-3 bg-amber-50 border border-amber-200 rounded-lg">
        <div className="flex items-center gap-3">
          <Eye className="w-5 h-5 text-amber-600" />
          <div>
            <p className="text-sm font-semibold text-amber-800">Careers Portal Preview</p>
            <p className="text-xs text-amber-700">This is exactly how candidates see your portal</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div>
            <Label htmlFor="job-select" className="text-xs text-amber-700 mr-2">Preview job:</Label>
            <select
              id="job-select"
              value={selectedJobId ?? ""}
              onChange={(e) => setSelectedJobId(e.target.value ? Number(e.target.value) : null)}
              className="text-sm border border-amber-300 rounded px-2 py-1 bg-white"
              disabled={jobsLoading}
            >
              <option value="">— Show jobs listing —</option>
              {jobs.map((job) => (
                <option key={job.id} value={job.id}>
                  {job.title} {job.status === "open" ? "(Open)" : `(${job.status ?? "Draft"})`}
                </option>
              ))}
            </select>
          </div>
          <Button size="sm" variant="outline" onClick={() => setLocation("/careers/settings")}>
            <Settings className="w-4 h-4 mr-2" />
            Edit Settings
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setLocation("/recruitment")}>
            <ArrowLeft className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* ── STATUS WARNINGS ─────────────────────── */}
      {!settings.isPublicCareersEnabled && (
        <Alert className="mb-4 border-red-200 bg-red-50">
          <AlertTriangle className="h-4 w-4 text-red-500" />
          <AlertDescription className="text-red-700">
            Public careers portal is currently <strong>disabled</strong>. Candidates cannot access it.
          </AlertDescription>
        </Alert>
      )}
      {settings.isMaintenanceMode && (
        <Alert className="mb-4 border-yellow-200 bg-yellow-50">
          <AlertTriangle className="h-4 w-4 text-yellow-600" />
          <AlertDescription className="text-yellow-700">
            Maintenance mode is <strong>on</strong>. Candidates see a maintenance notice.
          </AlertDescription>
        </Alert>
      )}
      {settings.hideAllJobs && (
        <Alert className="mb-4 border-orange-200 bg-orange-50">
          <AlertTriangle className="h-4 w-4 text-orange-600" />
          <AlertDescription className="text-orange-700">
            All jobs are temporarily <strong>hidden</strong> from the public portal.
          </AlertDescription>
        </Alert>
      )}

      {/* ── SIMULATED PUBLIC PORTAL ─────────────── */}
      <div
        className="min-h-[600px] rounded-xl border-2 border-dashed border-muted overflow-hidden"
        style={{ background: "#f8fafc" }}
      >
        {/* Header */}
        <div
          className="py-12 px-8 text-center text-white"
          style={{ background: primaryColor }}
        >
          {settings.companyLogoUrl && (
            <img
              src={settings.companyLogoUrl}
              alt="Company Logo"
              className="h-12 object-contain mx-auto mb-4"
              onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
            />
          )}
          <h1 className="text-4xl font-bold mb-3">
            {settings.pageHeaderBanner || "Join Our Team"}
          </h1>
          {settings.companyAbout && (
            <p className="text-white/80 max-w-2xl mx-auto text-lg">{settings.companyAbout}</p>
          )}
        </div>

        {/* Content */}
        <div className="max-w-5xl mx-auto px-6 py-10">
          {settings.isMaintenanceMode ? (
            <div className="text-center py-20">
              <AlertTriangle className="w-16 h-16 text-yellow-400 mx-auto mb-4" />
              <h2 className="text-2xl font-semibold mb-2">Under Maintenance</h2>
              <p className="text-muted-foreground">
                Our careers page is temporarily unavailable. Please check back soon.
              </p>
            </div>
          ) : !selectedJob ? (
            <>
              <h2 className="text-2xl font-semibold mb-6">Open Positions</h2>
              {jobsLoading ? (
                <div className="grid md:grid-cols-2 gap-4">
                  {[1, 2, 3, 4].map((i) => (
                    <Card key={i} className="animate-pulse">
                      <CardContent className="p-6 h-40 bg-muted" />
                    </Card>
                  ))}
                </div>
              ) : settings.hideAllJobs || jobs.filter((j) => j.status === "open").length === 0 ? (
                <Card className="text-center p-12">
                  <Briefcase className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
                  <p className="text-lg font-medium mb-1">No open positions right now</p>
                  <p className="text-muted-foreground text-sm">
                    Check back soon — we're always looking for great talent.
                  </p>
                </Card>
              ) : (
                <div className="grid md:grid-cols-2 gap-4">
                  {jobs
                    .filter((j) => j.status === "open")
                    .map((job) => (
                      <Card
                        key={job.id}
                        className="hover:shadow-lg transition-shadow cursor-pointer"
                        onClick={() => setSelectedJobId(job.id)}
                      >
                        <CardHeader className="pb-2">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1">
                              <CardTitle className="text-lg leading-snug">{job.title}</CardTitle>
                              <CardDescription>{job.department}</CardDescription>
                            </div>
                            <Badge style={{ background: primaryColor }} className="text-white shrink-0">
                              Hiring
                            </Badge>
                          </div>
                        </CardHeader>
                        <CardContent className="space-y-2">
                          <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5" />
                              {job.location || "Remote"}
                            </span>
                            {formatSalary(job) && (
                              <span className="flex items-center gap-1">
                                <DollarSign className="w-3.5 h-3.5" />
                                {formatSalary(job)}
                              </span>
                            )}
                            <span className="flex items-center gap-1">
                              <Briefcase className="w-3.5 h-3.5" />
                              {job.openings ?? 1} opening{(job.openings ?? 1) !== 1 ? "s" : ""}
                            </span>
                          </div>
                          <Button
                            className="w-full mt-3 text-white"
                            style={{ background: primaryColor }}
                            size="sm"
                          >
                            View & Apply
                          </Button>
                        </CardContent>
                      </Card>
                    ))}
                </div>
              )}
            </>
          ) : (
            <>
              <Button
                variant="outline"
                className="mb-6"
                onClick={() => setSelectedJobId(null)}
              >
                ← All Open Positions
              </Button>

              <Card>
                <CardHeader>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <CardTitle className="text-2xl">{selectedJob.title}</CardTitle>
                      <CardDescription className="text-base mt-1">
                        {selectedJob.department}
                      </CardDescription>
                    </div>
                    {selectedJob.status === "open" && (
                      <Badge style={{ background: primaryColor }} className="text-white text-sm">
                        Hiring
                      </Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="flex flex-wrap gap-6">
                    <div>
                      <div className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Location</div>
                      <div className="font-semibold flex items-center gap-1.5">
                        <MapPin className="w-4 h-4" />{selectedJob.location || "Remote"}
                      </div>
                    </div>
                    {formatSalary(selectedJob) && (
                      <div>
                        <div className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Salary</div>
                        <div className="font-semibold flex items-center gap-1.5">
                          <DollarSign className="w-4 h-4" />{formatSalary(selectedJob)}
                        </div>
                      </div>
                    )}
                    <div>
                      <div className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Openings</div>
                      <div className="font-semibold">{selectedJob.openings ?? 1}</div>
                    </div>
                    {formatExp(selectedJob) && (
                      <div>
                        <div className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Experience</div>
                        <div className="font-semibold">{formatExp(selectedJob)}</div>
                      </div>
                    )}
                    {selectedJob.employmentType && (
                      <div>
                        <div className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Type</div>
                        <div className="font-semibold capitalize">{selectedJob.employmentType.replace("_", " ")}</div>
                      </div>
                    )}
                    {selectedJob.closingDate && (
                      <div>
                        <div className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Apply by</div>
                        <div className="font-semibold">{new Date(selectedJob.closingDate).toLocaleDateString()}</div>
                      </div>
                    )}
                  </div>

                  <Separator />

                  {selectedJob.description && (
                    <div>
                      <h3 className="font-semibold mb-2">About the Role</h3>
                      <p className="text-muted-foreground whitespace-pre-wrap text-sm leading-relaxed">
                        {selectedJob.description}
                      </p>
                    </div>
                  )}

                  {selectedJob.responsibilities && (
                    <div>
                      <h3 className="font-semibold mb-2">Responsibilities</h3>
                      <p className="text-muted-foreground whitespace-pre-wrap text-sm leading-relaxed">
                        {selectedJob.responsibilities}
                      </p>
                    </div>
                  )}

                  {selectedJob.requirements && (
                    <div>
                      <h3 className="font-semibold mb-2">Requirements</h3>
                      <p className="text-muted-foreground whitespace-pre-wrap text-sm leading-relaxed">
                        {selectedJob.requirements}
                      </p>
                    </div>
                  )}

                  <Separator />

                  <div className="flex flex-col sm:flex-row gap-3">
                    <Button
                      size="lg"
                      className="text-white"
                      style={{ background: primaryColor }}
                    >
                      Apply for This Role
                    </Button>
                    <Button size="lg" variant="outline">
                      Save Job
                    </Button>
                  </div>

                  {settings.pipelineStages && settings.pipelineStages.length > 0 && (
                    <div>
                      <h3 className="font-semibold mb-3">Our Hiring Process</h3>
                      <div className="flex flex-wrap gap-2 items-center">
                        {settings.pipelineStages.map((stage, idx) => (
                          <div key={idx} className="flex items-center gap-2">
                            <div
                              className="px-3 py-1.5 rounded-full text-sm font-medium text-white"
                              style={{ background: primaryColor }}
                            >
                              {idx + 1}. {stage}
                            </div>
                            {idx < settings.pipelineStages!.length - 1 && (
                              <span className="text-muted-foreground">→</span>
                            )}
                          </div>
                        ))}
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
