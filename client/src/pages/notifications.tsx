import { useQuery, useMutation } from "@tanstack/react-query";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Bell, CheckCheck } from "lucide-react";
import { format } from "date-fns";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface Notification {
  id: number;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  link?: string;
  createdAt: string;
}

const typeColors: Record<string, string> = {
  leave: "bg-blue-500", payroll: "bg-green-500", attendance: "bg-orange-500",
  performance: "bg-purple-500", recruitment: "bg-pink-500", system: "bg-gray-500",
};

export default function NotificationsPage() {
  const { data: notifications = [], isLoading } = useQuery<Notification[]>({
    queryKey: ["/api/notifications"],
  });

  const markAllMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/notifications/mark-all-read"),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/notifications"] }),
  });

  const markOneMutation = useMutation({
    mutationFn: (id: number) => apiRequest("PATCH", `/api/notifications/${id}/read`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/notifications"] }),
  });

  const unread = notifications.filter(n => !n.isRead).length;

  return (
    <div className="p-6 max-w-3xl">
      <PageHeader title="Notifications" description={`${unread} unread`}>
        {unread > 0 && (
          <Button variant="outline" size="sm" onClick={() => markAllMutation.mutate()} data-testid="button-mark-all-read">
            <CheckCheck className="w-4 h-4 mr-2" />Mark all read
          </Button>
        )}
      </PageHeader>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="space-y-0 divide-y">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="flex gap-4 p-4">
                  <Skeleton className="w-2.5 h-2.5 rounded-full mt-1 flex-shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-64" />
                    <Skeleton className="h-3 w-20" />
                  </div>
                </div>
              ))}
            </div>
          ) : notifications.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <Bell className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p>No notifications</p>
            </div>
          ) : (
            <div className="divide-y">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={cn("flex gap-4 p-4 cursor-pointer hover-elevate", !n.isRead && "bg-primary/5")}
                  onClick={() => !n.isRead && markOneMutation.mutate(n.id)}
                  data-testid={`notification-${n.id}`}
                >
                  <div className={cn("w-2.5 h-2.5 rounded-full mt-1.5 flex-shrink-0", typeColors[n.type] ?? "bg-gray-500")} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-medium text-sm">{n.title}</p>
                      {!n.isRead && <Badge className="text-[10px] px-1.5 py-0 flex-shrink-0">New</Badge>}
                    </div>
                    <p className="text-sm text-muted-foreground mt-0.5">{n.message}</p>
                    <p className="text-xs text-muted-foreground mt-1.5">
                      {format(new Date(n.createdAt), "MMM d, yyyy 'at' h:mm a")}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
