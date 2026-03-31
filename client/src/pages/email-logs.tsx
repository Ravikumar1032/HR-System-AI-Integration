import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Tooltip, TooltipContent, TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Mail, Search, Eye, Trash2, RefreshCw, CheckCircle2,
  XCircle, Clock, Send, AlertTriangle,
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import type { EmailLog } from "@shared/schema";

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  sent: {
    label: "Sent",
    color: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
    icon: <CheckCircle2 className="w-3.5 h-3.5" />,
  },
  failed: {
    label: "Failed",
    color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
    icon: <XCircle className="w-3.5 h-3.5" />,
  },
  queued: {
    label: "Queued",
    color: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400",
    icon: <Clock className="w-3.5 h-3.5" />,
  },
};

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] ?? {
    label: status,
    color: "bg-gray-100 text-gray-700",
    icon: <Mail className="w-3.5 h-3.5" />,
  };
  return (
    <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-medium ${cfg.color}`}>
      {cfg.icon}
      {cfg.label}
    </span>
  );
}

function StatCard({ label, value, icon, color }: { label: string; value: number; icon: React.ReactNode; color: string }) {
  return (
    <Card>
      <CardContent className="pt-5 pb-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className={`text-3xl font-bold mt-0.5 ${color}`}>{value}</p>
          </div>
          <div className={`rounded-full p-2.5 ${color.replace("text-", "bg-").replace("600", "100").replace("700", "100")} dark:bg-opacity-20`}>
            {icon}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function EmailLogsPage() {
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [previewLog, setPreviewLog] = useState<EmailLog | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const params = new URLSearchParams();
  if (statusFilter !== "all") params.set("status", statusFilter);
  if (search) params.set("search", search);
  if (startDate) params.set("startDate", startDate);
  if (endDate) params.set("endDate", endDate);

  const { data: logs = [], isLoading, refetch } = useQuery<EmailLog[]>({
    queryKey: ["/api/email-logs", statusFilter, search, startDate, endDate],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/email-logs?${params.toString()}`);
      return Array.isArray(res) ? res : [];
    },
  });

  const { data: templates = [] } = useQuery({
    queryKey: ["/api/email-templates"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/email-templates");
      return Array.isArray(res) ? res : [];
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/email-logs/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/email-logs"] });
      toast({ title: "Email log deleted" });
      setDeletingId(null);
    },
    onError: () => {
      toast({ title: "Failed to delete log", variant: "destructive" });
    },
  });

  const stats = useMemo(() => ({
    total: logs.length,
    sent: logs.filter(l => l.status === "sent").length,
    failed: logs.filter(l => l.status === "failed").length,
    queued: logs.filter(l => l.status === "queued").length,
  }), [logs]);

  const templateMap = useMemo(() => {
    const map: Record<number, string> = {};
    templates.forEach((t: any) => { map[t.id] = t.name; });
    return map;
  }, [templates]);

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Email Log"
        description="Track all outbound emails sent from the system"
        action={
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="w-4 h-4 mr-2" />
            Refresh
          </Button>
        }
      />

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Emails" value={stats.total} icon={<Send className="w-5 h-5 text-blue-600" />} color="text-blue-600" />
        <StatCard label="Sent" value={stats.sent} icon={<CheckCircle2 className="w-5 h-5 text-green-600" />} color="text-green-600" />
        <StatCard label="Failed" value={stats.failed} icon={<XCircle className="w-5 h-5 text-red-600" />} color="text-red-600" />
        <StatCard label="Queued" value={stats.queued} icon={<Clock className="w-5 h-5 text-yellow-600" />} color="text-yellow-600" />
      </div>

      {/* Filters */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Filters</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-52">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search recipient or subject..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-36">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="sent">Sent</SelectItem>
                <SelectItem value="failed">Failed</SelectItem>
                <SelectItem value="queued">Queued</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex items-center gap-2">
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-40"
                placeholder="From date"
              />
              <span className="text-muted-foreground text-sm">to</span>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-40"
                placeholder="To date"
              />
            </div>
            {(search || statusFilter !== "all" || startDate || endDate) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("all");
                  setStartDate("");
                  setEndDate("");
                }}
              >
                Clear filters
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12">#</TableHead>
                <TableHead>Recipient</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead>Template</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Sent At</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                [...Array(6)].map((_, i) => (
                  <TableRow key={i}>
                    {[...Array(8)].map((__, j) => (
                      <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>
                    ))}
                  </TableRow>
                ))
              ) : logs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-16">
                    <div className="flex flex-col items-center gap-2 text-muted-foreground">
                      <Mail className="w-10 h-10 opacity-30" />
                      <p className="text-sm font-medium">No email logs found</p>
                      <p className="text-xs">Emails sent from the system will appear here</p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                logs.map((log, idx) => (
                  <TableRow key={log.id} className="group">
                    <TableCell className="text-xs text-muted-foreground font-mono">{idx + 1}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center text-xs font-semibold text-primary shrink-0">
                          {log.toEmail?.[0]?.toUpperCase() ?? "?"}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate max-w-48">{log.toEmail}</p>
                          {Array.isArray(log.ccEmails) && log.ccEmails.length > 0 && (
                            <p className="text-xs text-muted-foreground">
                              CC: {(log.ccEmails as string[]).join(", ")}
                            </p>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <p className="text-sm max-w-64 truncate" title={log.subject}>{log.subject}</p>
                    </TableCell>
                    <TableCell>
                      {log.templateId && templateMap[log.templateId] ? (
                        <Badge variant="outline" className="text-xs">
                          {templateMap[log.templateId]}
                        </Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        <StatusBadge status={log.status} />
                        {log.status === "failed" && log.errorMessage && (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <div className="flex items-center gap-1 text-xs text-red-500 cursor-help">
                                <AlertTriangle className="w-3 h-3" />
                                <span className="truncate max-w-32">Error</span>
                              </div>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-64 text-xs">
                              {log.errorMessage}
                            </TooltipContent>
                          </Tooltip>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      {log.sentAt
                        ? format(new Date(log.sentAt), "MMM d, yyyy HH:mm")
                        : <span className="text-muted-foreground/50">—</span>}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      <Tooltip>
                        <TooltipTrigger>
                          {formatDistanceToNow(new Date(log.createdAt), { addSuffix: true })}
                        </TooltipTrigger>
                        <TooltipContent>
                          {format(new Date(log.createdAt), "MMM d, yyyy HH:mm:ss")}
                        </TooltipContent>
                      </Tooltip>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() => setPreviewLog(log)}
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Preview email</TooltipContent>
                        </Tooltip>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-destructive hover:text-destructive hover:bg-destructive/10"
                              onClick={() => setDeletingId(log.id)}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Delete log</TooltipContent>
                        </Tooltip>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          {logs.length > 0 && (
            <div className="px-4 py-3 border-t text-xs text-muted-foreground flex items-center justify-between">
              <span>Showing {logs.length} email log{logs.length !== 1 ? "s" : ""}</span>
              {logs.length >= 200 && (
                <span className="text-yellow-600 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  Showing first 200 results — use filters to narrow down
                </span>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Preview Dialog */}
      <Dialog open={!!previewLog} onOpenChange={(open) => !open && setPreviewLog(null)}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Mail className="w-4 h-4" />
              Email Preview
            </DialogTitle>
            <DialogDescription className="space-y-1 text-left">
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                <span><strong>To:</strong> {previewLog?.toEmail}</span>
                <span><strong>Subject:</strong> {previewLog?.subject}</span>
                <span><strong>Status:</strong> <StatusBadge status={previewLog?.status ?? ""} /></span>
              </div>
              {previewLog?.sentAt && (
                <p className="text-xs text-muted-foreground">
                  Sent: {format(new Date(previewLog.sentAt), "MMMM d, yyyy 'at' HH:mm:ss")}
                </p>
              )}
              {previewLog?.errorMessage && (
                <p className="text-xs text-red-500 mt-1">
                  Error: {previewLog.errorMessage}
                </p>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="flex-1 overflow-auto rounded-md border bg-white mt-2">
            {previewLog?.bodyHtml ? (
              <iframe
                srcDoc={previewLog.bodyHtml}
                className="w-full h-full min-h-80"
                title="Email Preview"
                sandbox="allow-same-origin"
              />
            ) : (
              <div className="flex items-center justify-center h-40 text-muted-foreground text-sm">
                No HTML body available
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={deletingId !== null} onOpenChange={(open) => !open && setDeletingId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Email Log</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this email log entry? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => deletingId && deleteMutation.mutate(deletingId)}
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
