import { useEffect, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Save, Loader2, Palette, RotateCcw } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

const DEFAULT_PRIMARY = "#3b82f6";
const DEFAULT_SECONDARY = "#10b981";

const SWATCHES_PRIMARY = ["#3b82f6","#6366f1","#8b5cf6","#ec4899","#ef4444","#f59e0b","#0ea5e9","#14b8a6","#64748b","#1e293b"];
const SWATCHES_SECONDARY = ["#10b981","#22c55e","#84cc16","#f59e0b","#fb923c","#f43f5e","#a855f7","#06b6d4","#64748b","#0284c7"];

export default function SettingsBrandingPage() {
  const { toast } = useToast();

  const { data: company, isLoading: cLoading } = useQuery<any>({ queryKey: ["/api/company-settings"] });
  const { data: brandRaw = {}, isLoading: bLoading } = useQuery<any>({
    queryKey: ["/api/settings/branding"],
  });

  const [companyName, setCompanyName] = useState("HRNexus");
  const [primaryColor, setPrimaryColor] = useState(DEFAULT_PRIMARY);
  const [secondaryColor, setSecondaryColor] = useState(DEFAULT_SECONDARY);

  useEffect(() => {
    if (company) setCompanyName(company.name ?? "HRNexus");
  }, [company]);

  useEffect(() => {
    if (brandRaw.primaryColor) setPrimaryColor(brandRaw.primaryColor);
    else if (company?.primaryColor) setPrimaryColor(company.primaryColor ?? DEFAULT_PRIMARY);
    if (brandRaw.secondaryColor) setSecondaryColor(brandRaw.secondaryColor ?? DEFAULT_SECONDARY);
  }, [brandRaw, company]);

  const saving = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await Promise.all([
        apiRequest("PUT", "/api/company-settings", { name: companyName, primaryColor }),
        apiRequest("PUT", "/api/settings/branding", { primaryColor, secondaryColor }),
      ]);
      queryClient.invalidateQueries({ queryKey: ["/api/company-settings"] });
      queryClient.invalidateQueries({ queryKey: ["/api/settings/branding"] });
      toast({ title: "Branding settings saved" });
    } catch {
      toast({ title: "Failed to save", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  const isLoading = cLoading || bLoading;
  if (isLoading) return <div className="p-6 space-y-4"><Skeleton className="h-8 w-64" /><Skeleton className="h-96 w-full" /></div>;

  return (
    <div className="p-6 max-w-5xl space-y-6">
      <PageHeader title="Branding" description="Customize your platform's visual identity">
        <Palette className="w-5 h-5 text-muted-foreground" />
      </PageHeader>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle className="text-base">Company Display Name</CardTitle></CardHeader>
            <CardContent>
              <div className="space-y-2">
                <Label htmlFor="company-name">Display Name</Label>
                <Input id="company-name" value={companyName} onChange={e => setCompanyName(e.target.value)} placeholder="Your Company Name" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Brand Colors</CardTitle>
              <CardDescription>Applied to the sidebar, buttons, and active elements</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <Label>Primary Color</Label>
                <div className="flex items-center gap-3">
                  <input type="color" value={primaryColor} onChange={e => setPrimaryColor(e.target.value)}
                    className="w-12 h-10 cursor-pointer rounded-md border border-input p-0.5 bg-transparent" />
                  <Input value={primaryColor} onChange={e => setPrimaryColor(e.target.value)}
                    placeholder="#3b82f6" className="font-mono max-w-[160px]" />
                  <div className="w-8 h-8 rounded-full border" style={{ background: primaryColor }} />
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {SWATCHES_PRIMARY.map(c => (
                    <button key={c} type="button" onClick={() => setPrimaryColor(c)}
                      className="w-7 h-7 rounded-full border-2 transition-transform hover:scale-110 focus:outline-none"
                      style={{ background: c, borderColor: primaryColor === c ? "#1e293b" : "transparent" }} />
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label>Secondary / Accent Color</Label>
                <div className="flex items-center gap-3">
                  <input type="color" value={secondaryColor} onChange={e => setSecondaryColor(e.target.value)}
                    className="w-12 h-10 cursor-pointer rounded-md border border-input p-0.5 bg-transparent" />
                  <Input value={secondaryColor} onChange={e => setSecondaryColor(e.target.value)}
                    placeholder="#10b981" className="font-mono max-w-[160px]" />
                  <div className="w-8 h-8 rounded-full border" style={{ background: secondaryColor }} />
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {SWATCHES_SECONDARY.map(c => (
                    <button key={c} type="button" onClick={() => setSecondaryColor(c)}
                      className="w-7 h-7 rounded-full border-2 transition-transform hover:scale-110 focus:outline-none"
                      style={{ background: c, borderColor: secondaryColor === c ? "#1e293b" : "transparent" }} />
                  ))}
                </div>
              </div>

              <Button type="button" variant="outline" size="sm"
                onClick={() => { setPrimaryColor(DEFAULT_PRIMARY); setSecondaryColor(DEFAULT_SECONDARY); }}>
                <RotateCcw className="w-3.5 h-3.5 mr-2" />Reset to Defaults
              </Button>
            </CardContent>
          </Card>

          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</> : <><Save className="w-4 h-4 mr-2" />Save Branding</>}
          </Button>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Live Preview</CardTitle>
              <CardDescription>How your sidebar and header will look with these colors</CardDescription>
            </CardHeader>
            <CardContent className="p-0 overflow-hidden rounded-b-xl">
              <div className="flex h-80">
                <div className="w-52 flex flex-col h-full" style={{ background: primaryColor }}>
                  <div className="px-4 py-4 flex items-center gap-2 border-b border-white/10">
                    <div className="w-7 h-7 rounded-lg flex items-center justify-center text-white font-bold text-sm"
                      style={{ background: secondaryColor }}>
                      {companyName?.[0]?.toUpperCase() ?? "H"}
                    </div>
                    <span className="text-white font-semibold text-sm truncate">{companyName || "Company"}</span>
                  </div>
                  <nav className="flex-1 p-2 space-y-0.5">
                    {["Dashboard", "Employees", "Leave", "Payroll", "Settings"].map((item, i) => (
                      <div key={item}
                        className="flex items-center gap-2 px-3 py-2 rounded-md text-sm cursor-default"
                        style={{
                          background: i === 0 ? `${secondaryColor}40` : "transparent",
                          color: i === 0 ? "white" : "rgba(255,255,255,0.65)",
                          fontWeight: i === 0 ? 600 : 400,
                        }}>
                        <div className="w-3 h-3 rounded-sm" style={{ background: i === 0 ? secondaryColor : "rgba(255,255,255,0.4)" }} />
                        {item}
                      </div>
                    ))}
                  </nav>
                </div>
                <div className="flex-1 bg-background flex flex-col">
                  <div className="h-12 border-b flex items-center px-4 gap-2">
                    <div className="text-sm font-semibold" style={{ color: primaryColor }}>Dashboard</div>
                    <div className="ml-auto flex items-center gap-2">
                      <div className="w-5 h-5 rounded-full border-2" style={{ borderColor: primaryColor }} />
                      <div className="w-5 h-5 rounded-full" style={{ background: primaryColor }} />
                    </div>
                  </div>
                  <div className="flex-1 p-4 space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      {["Headcount", "Leave", "Payroll", "Tasks"].map((label, i) => (
                        <div key={label} className="rounded-lg border p-3">
                          <p className="text-[10px] text-muted-foreground mb-1.5">{label}</p>
                          <div className="h-1.5 rounded-full" style={{ background: i % 2 === 0 ? `${primaryColor}44` : `${secondaryColor}44`, width: `${60 + i * 10}%` }} />
                        </div>
                      ))}
                    </div>
                    <div className="rounded-lg p-3 flex items-center gap-2" style={{ background: `${primaryColor}0d` }}>
                      <div className="w-2 h-2 rounded-full" style={{ background: secondaryColor }} />
                      <div className="h-1.5 rounded-full flex-1" style={{ background: `${primaryColor}22` }} />
                      <div className="w-12 h-4 rounded text-[9px] flex items-center justify-center text-white" style={{ background: primaryColor }}>
                        Action
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
