import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MapPin, Briefcase, DollarSign } from "lucide-react";
import { apiRequest, authFetch } from "@/lib/queryClient";

interface Job {
  id: number;
  title: string;
  description?: string;
  department?: string | object;
  departmentName?: string;
  location?: string;
  salaryRange?: string;
  status?: string;
  openings?: number;
  postedDate?: string;
}

export default function CareersPage() {
  const [location, setLocation] = useLocation();
  const jobIdMatch = location.match(/^\/careers\/(\d+)/);
  const selectedJobId = jobIdMatch ? parseInt(jobIdMatch[1]) : null;

  const { data: response = [], isLoading } = useQuery({
    queryKey: ["public:jobs"],
    queryFn: async () => {
      const data = await authFetch<any>("/api/jobs");
      const rawList = Array.isArray(data) ? data : (data?.data || data?.jobs || []);
      // API returns [{ job: { ... }, department: { ... } }]
      return rawList.map((item: any) => {
        if (item.job) {
          return {
            ...item.job,
            departmentName: item.department?.name || "Unspecified",
          };
        }
        return {
          ...item,
          departmentName: typeof item.department === "object" && item.department !== null
            ? item.department.name
            : (item.department || "Unspecified")
        };
      });
    },
    staleTime: 60000,
  });

  const jobs = Array.isArray(response) ? response : [];
  const selectedJob = jobs.length > 0 ? jobs.find((j: Job) => j.id === selectedJobId) : null;

  if (selectedJobId && !selectedJob && !isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white flex items-center justify-center p-4">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-2">Job Not Found</h1>
          <Button onClick={() => setLocation("/careers")}>Back to Careers</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white p-4 sm:p-8">
      <div className="max-w-6xl mx-auto">
        {!selectedJobId ? (
          <>
            <div className="text-center mb-12">
              <h1 className="text-4xl font-bold mb-4">Join HRNexus</h1>
              <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
                Be part of our mission to revolutionize HR management with AI-powered solutions
              </p>
            </div>

            {isLoading ? (
              <div className="grid md:grid-cols-2 gap-6">
                {[1, 2, 3, 4].map((i) => (
                  <Card key={i} className="animate-pulse">
                    <CardContent className="p-6 h-48 bg-muted" />
                  </Card>
                ))}
              </div>
            ) : jobs.length === 0 ? (
              <Card className="text-center p-12">
                <p className="text-muted-foreground">No open positions at this time</p>
              </Card>
            ) : (
              <div className="grid md:grid-cols-2 gap-6">
                {jobs.map((job: Job) => (
                  <Card key={job.id} className="hover:shadow-lg transition-shadow cursor-pointer" onClick={() => setLocation(`/careers/${job.id}`)}>
                    <CardHeader>
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <CardTitle className="text-lg">{job.title}</CardTitle>
                          <CardDescription>{job.departmentName || "Unspecified"}</CardDescription>
                        </div>
                        {job.status === "open" && <Badge variant="default">Hiring</Badge>}
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <MapPin className="w-4 h-4" />
                        {job.location || "Remote"}
                      </div>
                      {job.salaryRange && (
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <DollarSign className="w-4 h-4" />
                          {job.salaryRange}
                        </div>
                      )}
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Briefcase className="w-4 h-4" />
                        {job.openings || 1} opening{job.openings !== 1 ? "s" : ""}
                      </div>
                      <Button className="w-full mt-4">View Details</Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </>
        ) : (
          <div>
            <Button variant="outline" className="mb-6" onClick={() => setLocation("/careers")}>
              ← Back to Careers
            </Button>

            <Card>
              <CardHeader>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <CardTitle className="text-2xl">{selectedJob?.title}</CardTitle>
                    <CardDescription className="text-base mt-1">{selectedJob?.departmentName || "Unspecified"}</CardDescription>
                  </div>
                  {selectedJob?.status === "open" && <Badge variant="default" className="text-base">Hiring</Badge>}
                </div>
              </CardHeader>

              <CardContent className="space-y-6">
                <div className="grid sm:grid-cols-3 gap-4">
                  <div>
                    <div className="text-sm text-muted-foreground">Location</div>
                    <div className="font-semibold flex items-center gap-2 mt-1">
                      <MapPin className="w-4 h-4" />
                      {selectedJob?.location || "Remote"}
                    </div>
                  </div>
                  {selectedJob?.salaryRange && (
                    <div>
                      <div className="text-sm text-muted-foreground">Salary Range</div>
                      <div className="font-semibold flex items-center gap-2 mt-1">
                        <DollarSign className="w-4 h-4" />
                        {selectedJob.salaryRange}
                      </div>
                    </div>
                  )}
                  <div>
                    <div className="text-sm text-muted-foreground">Openings</div>
                    <div className="font-semibold mt-1">{selectedJob?.openings || 1}</div>
                  </div>
                </div>

                <div>
                  <h3 className="font-semibold mb-2">About the Role</h3>
                  <p className="text-muted-foreground whitespace-pre-wrap">{selectedJob?.description || "No description available"}</p>
                </div>

                <Button size="lg" className="w-full sm:w-auto">Apply Now</Button>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
