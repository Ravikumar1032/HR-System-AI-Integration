import { useEffect, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Save, Loader2, Bell } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

const EVENTS = [
  { key: "leave_submitted", label: "Leave Submitted", category: "Leave" },
  { key: "leave_approved", label: "Leave Approved", category: "Leave" },
  { key: "leave_rejected", label: "Leave Rejected", category: "Leave" },
  { key: "payroll_processed", label: "Payroll Processed", category: "Payroll" },
  { key: "payslip_released", label: "Payslip Released", category: "Payroll" },
  { key: "candidate_applied", label: "Candidate Applied", category: "Recruitment" },
  { key: "offer_sent", label: "Offer Letter Sent", category: "Recruitment" },
  { key: "document_expiring", label: "Document Expiring", category: "Documents" },
  { key: "probation_ending", label: "Probation Ending", category: "HR" },
  { key: "birthday", label: "Employee Birthday", category: "HR" },
  { key: "work_anniversary", label: "Work Anniversary", category: "HR" },
];

const CHANNELS = [
  { key: "inapp", label: "In-App" },
  { key: "email", label: "Email" },
];

type Prefs = Record<string, Record<string, boolean>>;

const categoryColors: Record<string, string> = {
  Leave: "bg-blue-100 text-blue-700",
  Payroll: "bg-green-100 text-green-700",
  Recruitment: "bg-purple-100 text-purple-700",
  Documents: "bg-orange-100 text-orange-700",
  HR: "bg-pink-100 text-pink-700",
};

export default function SettingsNotificationsPage() {
  const { toast } = useToast();
  const [prefs, setPrefs] = useState<Prefs>({});

  const { data: raw = {}, isLoading } = useQuery<Record<string, any>>({
    queryKey: ["/api/settings/notifications"],
  });

  useEffect(() => {
    const initial: Prefs = {};
    for (const ev of EVENTS) {
      initial[ev.key] = {};
      for (const ch of CHANNELS) {
        const key = `${ev.key}_${ch.key}`;
        initial[ev.key][ch.key] = raw[key] !== false && raw[key] !== "false";
      }
    }
    setPrefs(initial);
  }, [raw]);

  const toggle = (event: string, channel: string) => {
    setPrefs(p => ({ ...p, [event]: { ...p[event], [channel]: !p[event]?.[channel] } }));
  };

  const save = useMutation({
    mutationFn: async () => {
      const payload: Record<string, boolean> = {};
      for (const ev of EVENTS) {
        for (const ch of CHANNELS) {
          payload[`${ev.key}_${ch.key}`] = prefs[ev.key]?.[ch.key] ?? true;
        }
      }
      const res = await apiRequest("PUT", "/api/settings/notifications", payload);
      return res.json();
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["/api/settings/notifications"] }); toast({ title: "Notification preferences saved" }); },
    onError: () => toast({ title: "Failed to save", variant: "destructive" }),
  });

  if (isLoading) return <div className="p-6 space-y-4"><Skeleton className="h-8 w-64" /><Skeleton className="h-96 w-full" /></div>;

  const categories = [...new Set(EVENTS.map(e => e.category))];

  return (
    <div className="p-6 max-w-3xl space-y-6">
      <PageHeader title="Notification Preferences" description="Control which events trigger in-app and email notifications">
        <Bell className="w-5 h-5 text-muted-foreground" />
      </PageHeader>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Event Notification Matrix</CardTitle>
          <CardDescription>Toggle which channels are active for each event type</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-3 pr-4 font-medium text-muted-foreground w-full">Event</th>
                  {CHANNELS.map(ch => (
                    <th key={ch.key} className="text-center py-3 px-6 font-medium text-muted-foreground whitespace-nowrap">{ch.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {categories.map(cat => (
                  <>
                    <tr key={`cat-${cat}`}>
                      <td colSpan={CHANNELS.length + 1} className="pt-4 pb-1">
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${categoryColors[cat] || "bg-gray-100 text-gray-600"}`}>{cat}</span>
                      </td>
                    </tr>
                    {EVENTS.filter(e => e.category === cat).map(ev => (
                      <tr key={ev.key} className="border-b last:border-0 hover:bg-muted/30 transition-colors">
                        <td className="py-3 pr-4">{ev.label}</td>
                        {CHANNELS.map(ch => (
                          <td key={ch.key} className="py-3 px-6 text-center">
                            <Switch
                              checked={prefs[ev.key]?.[ch.key] ?? true}
                              onCheckedChange={() => toggle(ev.key, ch.key)}
                              aria-label={`${ev.label} ${ch.label}`}
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center gap-2">
        <Button onClick={() => save.mutate()} disabled={save.isPending}>
          {save.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</> : <><Save className="w-4 h-4 mr-2" />Save Preferences</>}
        </Button>
        <Button variant="outline" onClick={() => {
          const reset: Prefs = {};
          for (const ev of EVENTS) { reset[ev.key] = {}; for (const ch of CHANNELS) reset[ev.key][ch.key] = true; }
          setPrefs(reset);
        }}>
          Enable All
        </Button>
        <Button variant="outline" onClick={() => {
          const reset: Prefs = {};
          for (const ev of EVENTS) { reset[ev.key] = {}; for (const ch of CHANNELS) reset[ev.key][ch.key] = false; }
          setPrefs(reset);
        }}>
          Disable All
        </Button>
      </div>
    </div>
  );
}
