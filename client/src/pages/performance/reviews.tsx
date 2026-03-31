import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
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
import {
  Tabs, TabsList, TabsTrigger,
} from "@/components/ui/tabs";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription,
} from "@/components/ui/sheet";
import { useForm } from "react-hook-form";
import { Plus, Star, Loader2, ClipboardList, Download, User } from "lucide-react";
import { format } from "date-fns";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import type { Review, Employee, Department } from "@shared/schema";

type ReviewWithDetails = Review & { employeeName?: string; reviewerName?: string; };

const statusColors: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  pending: "secondary", self_submitted: "outline", manager_reviewed: "default", completed: "default",
};

function StarRating({ value, onClick, interactive = false }: { value: number | null | string, onClick?: (v: number) => void, interactive?: boolean }) {
  const rating = Number(value ?? 0);
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((s) => (
        <Star 
          key={s} 
          className={`w-3.5 h-3.5 ${s <= rating ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground/30"} ${interactive ? "cursor-pointer hover:scale-110 transition-transform" : ""}`}
          onClick={() => interactive && onClick?.(s)}
        />
      ))}
      {!interactive && <span className="text-xs ml-1 text-muted-foreground">{rating > 0 ? rating.toFixed(1) : "—"}</span>}
    </div>
  );
}

export default function ReviewsPage() {
  const { toast } = useToast();
  const [location, setLocation] = useLocation();
  const [open, setOpen] = useState(false);
  const [selectedReview, setSelectedReview] = useState<ReviewWithDetails | null>(null);
  const [editingFinalRatingId, setEditingFinalRatingId] = useState<number | null>(null);

  const activeTab = location === "/performance/calibration" ? "calibration" : "reviews";

  const { data: reviews = [], isLoading: isLoadingReviews } = useQuery<ReviewWithDetails[]>({ 
    queryKey: ["/api/reviews"] 
  });
  
  const { data: employees = [], isLoading: isLoadingEmployees } = useQuery<(Employee & { department?: Department })[]>({ 
    queryKey: ["/api/employees"] 
  });

  const form = useForm({
    defaultValues: { employeeId: "", reviewerId: "", cycle: "", period: "quarterly", dueDate: "" },
  });

  const createMutation = useMutation({
    mutationFn: async (data: Record<string, string>) => {
      const res = await apiRequest("POST", "/api/reviews", {
        ...data,
        employeeId: parseInt(data.employeeId),
        reviewerId: data.reviewerId ? parseInt(data.reviewerId) : null,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reviews"] });
      toast({ title: "Review cycle created" });
      setOpen(false); form.reset();
    },
    onError: () => toast({ title: "Failed", variant: "destructive" }),
  });

  const updateFinalRatingMutation = useMutation({
    mutationFn: async ({ id, rating }: { id: number, rating: number }) => {
      const res = await apiRequest("PATCH", `/api/reviews/${id}`, { finalRating: rating });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reviews"] });
      setEditingFinalRatingId(null);
      toast({ title: "Rating updated" });
    },
    onError: () => toast({ title: "Failed to update rating", variant: "destructive" }),
  });

  const exportCalibration = () => {
    const headers = ["Employee Name", "Department", "Self Rating", "Manager Rating", "Final Rating"];
    const rows = employees?.map(emp => {
      const review = reviews?.find(r => r.employeeId === emp.id);
      return [
        `${emp.firstName} ${emp.lastName}`,
        emp.department?.name || "N/A",
        review?.selfRating || "0",
        review?.managerRating || "0",
        review?.finalRating || "0"
      ].join(",");
    });
    
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `calibration_export_${format(new Date(), "yyyy-MM-dd")}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="p-6">
      <PageHeader title="Performance Reviews" description={`${reviews?.length ?? 0} reviews`}>
        <div className="flex gap-2">
          {activeTab === "calibration" && (
            <Button variant="outline" size="sm" onClick={exportCalibration}>
              <Download className="w-4 h-4 mr-2" /> Export
            </Button>
          )}
          <Button size="sm" onClick={() => setOpen(true)} data-testid="button-create-review">
            <Plus className="w-4 h-4 mr-2" />Create Review
          </Button>
        </div>
      </PageHeader>

      <Tabs value={activeTab} onValueChange={(v) => setLocation(v === "reviews" ? "/performance/reviews" : "/performance/calibration")} className="mb-6">
        <TabsList>
          <TabsTrigger value="reviews">Reviews</TabsTrigger>
          <TabsTrigger value="calibration">Calibration</TabsTrigger>
        </TabsList>
      </Tabs>

      {activeTab === "reviews" ? (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Cycle</TableHead>
                  <TableHead>Self Rating</TableHead>
                  <TableHead>Manager Rating</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Due Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoadingReviews ? (
                  [...Array(4)].map((_, i) => <TableRow key={i}>{[...Array(6)].map((__, j) => <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>)}</TableRow>)
                ) : (reviews?.length ?? 0) === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-12">
                      <ClipboardList className="w-10 h-10 mx-auto mb-2 opacity-30 text-muted-foreground" />
                      <p className="text-muted-foreground">No reviews yet</p>
                    </TableCell>
                  </TableRow>
                ) : reviews?.map((r) => (
                  <TableRow key={r.id} className="cursor-pointer hover:bg-muted/50" onClick={() => setSelectedReview(r)}>
                    <TableCell className="font-medium text-sm">{r.employeeName ?? `Employee #${r.employeeId}`}</TableCell>
                    <TableCell><code className="text-xs bg-muted px-1.5 py-0.5 rounded font-mono">{r.reviewCycleId ?? "—"}</code></TableCell>
                    <TableCell><StarRating value={r.selfRating} /></TableCell>
                    <TableCell><StarRating value={r.managerRating} /></TableCell>
                    <TableCell><Badge variant={statusColors[r.status] || "default"} className="text-xs capitalize">{r.status?.replace("_", " ")}</Badge></TableCell>
                    <TableCell className="text-sm text-muted-foreground">{r.submittedAt ? format(new Date(r.submittedAt), "MMM d, yyyy") : "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee Name</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Self Rating</TableHead>
                  <TableHead>Manager Rating</TableHead>
                  <TableHead>Final Rating</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoadingEmployees || isLoadingReviews ? (
                  [...Array(4)].map((_, i) => <TableRow key={i}>{[...Array(5)].map((__, j) => <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>)}</TableRow>)
                ) : (employees?.length ?? 0) === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-12">
                      <User className="w-10 h-10 mx-auto mb-2 opacity-30 text-muted-foreground" />
                      <p className="text-muted-foreground">No employees found</p>
                    </TableCell>
                  </TableRow>
                ) : employees?.map((emp) => {
                  const review = reviews?.find(r => r.employeeId === emp.id);
                  return (
                    <TableRow key={emp.id}>
                      <TableCell className="font-medium">{emp.firstName} {emp.lastName}</TableCell>
                      <TableCell>{emp.department?.name || "N/A"}</TableCell>
                      <TableCell><StarRating value={review?.selfRating} /></TableCell>
                      <TableCell><StarRating value={review?.managerRating} /></TableCell>
                      <TableCell>
                        {editingFinalRatingId === emp.id ? (
                          <div className="flex items-center gap-2">
                            <StarRating 
                              value={review?.finalRating} 
                              interactive 
                              onClick={(v) => {
                                if (review) {
                                  updateFinalRatingMutation.mutate({ id: review.id, rating: v });
                                }
                              }} 
                            />
                            <Button variant="ghost" size="sm" onClick={() => setEditingFinalRatingId(null)}>Cancel</Button>
                          </div>
                        ) : (
                          <div 
                            className="cursor-pointer hover:bg-muted p-1 rounded inline-block min-w-[80px]"
                            onClick={() => review && setEditingFinalRatingId(emp.id)}
                          >
                            <StarRating value={review?.finalRating} />
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Review Detail Drawer */}
      <Sheet open={!!selectedReview} onOpenChange={(open) => !open && setSelectedReview(null)}>
        <SheetContent className="sm:max-w-md">
          <SheetHeader>
            <SheetTitle>Review Details</SheetTitle>
            <SheetDescription>
              {selectedReview?.employeeName} - {selectedReview?.reviewCycleId}
            </SheetDescription>
          </SheetHeader>
          {selectedReview && (
            <div className="space-y-6 mt-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Self Rating</p>
                  <StarRating value={selectedReview.selfRating} />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Manager Rating</p>
                  <StarRating value={selectedReview.managerRating} />
                </div>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Self Remarks</p>
                <div className="mt-1 p-3 bg-muted rounded text-sm italic">
                  {selectedReview.selfComments || "No remarks"}
                </div>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Manager Remarks</p>
                <div className="mt-1 p-3 bg-muted rounded text-sm italic">
                  {selectedReview.managerComments || "No remarks"}
                </div>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Status</p>
                <Badge variant={statusColors[selectedReview.status] || "default"} className="mt-1 capitalize">
                  {selectedReview.status?.replace("_", " ")}
                </Badge>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Create Review Cycle</DialogTitle></DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit((d) => createMutation.mutate(d))} className="space-y-4">
              <FormField control={form.control} name="employeeId" render={({ field }) => (
                <FormItem>
                  <FormLabel>Employee</FormLabel>
                  <Select value={field.value || ""} onValueChange={field.onChange}>
                    <FormControl><SelectTrigger><SelectValue placeholder="Select employee" /></SelectTrigger></FormControl>
                    <SelectContent>{employees?.map(e => <SelectItem key={e.id} value={e.id?.toString() || ""}>{e.firstName} {e.lastName}</SelectItem>)}</SelectContent>
                  </Select>
                </FormItem>
              )} />
              <FormField control={form.control} name="cycle" render={({ field }) => (
                <FormItem><FormLabel>Cycle Name *</FormLabel><FormControl><Input {...field} value={field.value || ""} placeholder="e.g. Q1 2025" /></FormControl></FormItem>
              )} />
              <div className="grid grid-cols-2 gap-3">
                <FormField control={form.control} name="period" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Period</FormLabel>
                    <Select value={field.value || ""} onValueChange={field.onChange}>
                      <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="quarterly">Quarterly</SelectItem>
                        <SelectItem value="half_yearly">Half-yearly</SelectItem>
                        <SelectItem value="annual">Annual</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )} />
                <FormField control={form.control} name="dueDate" render={({ field }) => (
                  <FormItem><FormLabel>Due Date</FormLabel><FormControl><Input {...field} value={field.value || ""} type="date" /></FormControl></FormItem>
                )} />
              </div>
              <DialogFooter>
                <Button variant="outline" type="button" onClick={() => setOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Create"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
