import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/page-header";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Save, Plus, Trash2, Eye, AlertCircle, GripVertical } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";

interface CareersSettings {
  id?: number;
  companyId?: number;
  isPublicCareersEnabled: boolean;
  isMaintenanceMode: boolean;
  hideAllJobs: boolean;
  enableInternalReferral: boolean;
  enableInternalJobs: boolean;
  notificationEmail: string;
  enableNotifications: boolean;
  companyLogoUrl: string;
  companyAbout: string;
  pageHeaderBanner: string;
  primaryColor: string;
  secondaryColor: string;
  customFields: string[];
  requiredFields: string[];
  customQuestions: { question: string; type: string }[];
  fileUploadSettings: { maxSize: number; allowedTypes: string[] };
  pipelineStages: string[];
}

const DEFAULT_SETTINGS: CareersSettings = {
  isPublicCareersEnabled: true,
  isMaintenanceMode: false,
  hideAllJobs: false,
  enableInternalReferral: true,
  enableInternalJobs: true,
  notificationEmail: "",
  enableNotifications: true,
  companyLogoUrl: "",
  companyAbout: "",
  pageHeaderBanner: "",
  primaryColor: "#3b82f6",
  secondaryColor: "#f5f5f5",
  customFields: ["resume", "coverLetter", "linkedIn", "portfolio"],
  requiredFields: ["resume"],
  customQuestions: [],
  fileUploadSettings: { maxSize: 5, allowedTypes: ["pdf", "doc", "docx"] },
  pipelineStages: ["Applied", "Screening", "Interview", "Offer"],
};

const AVAILABLE_FIELDS = [
  { id: "resume", label: "Resume / CV" },
  { id: "coverLetter", label: "Cover Letter" },
  { id: "linkedIn", label: "LinkedIn Profile URL" },
  { id: "portfolio", label: "Portfolio URL" },
  { id: "currentCtc", label: "Current CTC" },
  { id: "expectedCtc", label: "Expected CTC" },
  { id: "noticePeriod", label: "Notice Period" },
  { id: "experience", label: "Years of Experience" },
];

export default function CareersSettingsPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [newQuestion, setNewQuestion] = useState("");
  const [newStage, setNewStage] = useState("");
  const [newAllowedType, setNewAllowedType] = useState("");
  const [settings, setSettings] = useState<CareersSettings>(DEFAULT_SETTINGS);

  const { isLoading } = useQuery({
    queryKey: ["careers-settings"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/careers-settings");
      return res.json() as Promise<CareersSettings>;
    },
    select: (data) => {
      if (data && Object.keys(data).length > 1) {
        setSettings({ ...DEFAULT_SETTINGS, ...data });
      }
      return data;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (data: CareersSettings) => {
      return apiRequest("PUT", "/api/careers-settings", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["careers-settings"] });
      toast({ title: "Saved", description: "Careers settings saved successfully." });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message ?? "Failed to save settings.", variant: "destructive" });
    },
  });

  const toggleField = (fieldId: string) => {
    const has = settings.customFields.includes(fieldId);
    setSettings({
      ...settings,
      customFields: has
        ? settings.customFields.filter((f) => f !== fieldId)
        : [...settings.customFields, fieldId],
      requiredFields: has
        ? settings.requiredFields.filter((f) => f !== fieldId)
        : settings.requiredFields,
    });
  };

  const toggleRequired = (fieldId: string) => {
    if (!settings.customFields.includes(fieldId)) return;
    const isRequired = settings.requiredFields.includes(fieldId);
    setSettings({
      ...settings,
      requiredFields: isRequired
        ? settings.requiredFields.filter((f) => f !== fieldId)
        : [...settings.requiredFields, fieldId],
    });
  };

  const addCustomQuestion = () => {
    if (!newQuestion.trim()) return;
    setSettings({
      ...settings,
      customQuestions: [
        ...settings.customQuestions,
        { question: newQuestion.trim(), type: "text" },
      ],
    });
    setNewQuestion("");
  };

  const removeQuestion = (idx: number) => {
    setSettings({
      ...settings,
      customQuestions: settings.customQuestions.filter((_, i) => i !== idx),
    });
  };

  const updateQuestionType = (idx: number, type: string) => {
    const updated = [...settings.customQuestions];
    updated[idx] = { ...updated[idx], type };
    setSettings({ ...settings, customQuestions: updated });
  };

  const addStage = () => {
    if (!newStage.trim()) return;
    if (settings.pipelineStages.includes(newStage.trim())) {
      toast({ description: "Stage already exists.", variant: "destructive" });
      return;
    }
    setSettings({ ...settings, pipelineStages: [...settings.pipelineStages, newStage.trim()] });
    setNewStage("");
  };

  const removeStage = (idx: number) => {
    setSettings({
      ...settings,
      pipelineStages: settings.pipelineStages.filter((_, i) => i !== idx),
    });
  };

  const addAllowedType = () => {
    const t = newAllowedType.trim().toLowerCase().replace(/^\./, "");
    if (!t) return;
    if (settings.fileUploadSettings.allowedTypes.includes(t)) return;
    setSettings({
      ...settings,
      fileUploadSettings: {
        ...settings.fileUploadSettings,
        allowedTypes: [...settings.fileUploadSettings.allowedTypes, t],
      },
    });
    setNewAllowedType("");
  };

  const removeAllowedType = (t: string) => {
    setSettings({
      ...settings,
      fileUploadSettings: {
        ...settings.fileUploadSettings,
        allowedTypes: settings.fileUploadSettings.allowedTypes.filter((x) => x !== t),
      },
    });
  };

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="animate-pulse space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-48 bg-muted rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-4xl space-y-6">
      <PageHeader
        title="Careers Portal Settings"
        description="Manage your public hiring page, application form, and hiring pipeline"
      >
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setLocation("/careers/preview")}>
            <Eye className="w-4 h-4 mr-2" />
            Preview Portal
          </Button>
          <Button variant="outline" size="sm" onClick={() => setLocation("/recruitment")}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
        </div>
      </PageHeader>

      {/* ── 1. PUBLIC PAGE CONTROLS ─────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle>Public Careers Page</CardTitle>
          <CardDescription>Control portal access and job visibility for external candidates</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {[
            { id: "public", label: "Enable Public Careers Portal", desc: "Allow external candidates to view and apply to jobs", key: "isPublicCareersEnabled" as const },
            { id: "maintenance", label: "Maintenance Mode", desc: "Show a maintenance notice instead of jobs", key: "isMaintenanceMode" as const },
            { id: "hide-jobs", label: "Temporarily Hide All Jobs", desc: "Keep portal active but hide all listings", key: "hideAllJobs" as const },
            { id: "referral", label: "Enable Internal Referrals", desc: "Let employees refer candidates for open roles", key: "enableInternalReferral" as const },
            { id: "internal", label: "Show Internal-Only Positions", desc: "Display positions marked as internal on the portal", key: "enableInternalJobs" as const },
          ].map(({ id, label, desc, key }) => (
            <div key={id} className="flex items-center justify-between py-1">
              <div>
                <Label htmlFor={id} className="font-medium cursor-pointer">{label}</Label>
                <p className="text-xs text-muted-foreground mt-0.5">{desc}</p>
              </div>
              <Switch
                id={id}
                checked={!!settings[key]}
                onCheckedChange={(checked) => setSettings({ ...settings, [key]: checked })}
              />
            </div>
          ))}
        </CardContent>
      </Card>

      {/* ── 2. NOTIFICATIONS ────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle>Notifications</CardTitle>
          <CardDescription>Choose who gets notified when a candidate applies</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between py-1">
            <div>
              <Label htmlFor="notify-toggle" className="font-medium cursor-pointer">Enable Application Notifications</Label>
              <p className="text-xs text-muted-foreground mt-0.5">Send an email when a candidate submits an application</p>
            </div>
            <Switch
              id="notify-toggle"
              checked={settings.enableNotifications}
              onCheckedChange={(checked) => setSettings({ ...settings, enableNotifications: checked })}
            />
          </div>
          <div>
            <Label htmlFor="notify-email">Notification Recipient Email</Label>
            <Input
              id="notify-email"
              type="email"
              placeholder="careers@company.com"
              value={settings.notificationEmail}
              onChange={(e) => setSettings({ ...settings, notificationEmail: e.target.value })}
              className="mt-1"
            />
            <p className="text-xs text-muted-foreground mt-1">
              Separate multiple emails with commas. Leave blank to use the company default email.
            </p>
          </div>
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              Email template content (application received, rejection, offer) can be configured in{" "}
              <button
                className="underline font-medium"
                onClick={() => setLocation("/email-templates")}
              >
                Email Templates
              </button>
              .
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>

      {/* ── 3. BRANDING ─────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle>Branding & Appearance</CardTitle>
          <CardDescription>Customize how your company appears to candidates</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="logo">Company Logo URL</Label>
            <Input
              id="logo"
              placeholder="https://your-cdn.com/logo.png"
              value={settings.companyLogoUrl}
              onChange={(e) => setSettings({ ...settings, companyLogoUrl: e.target.value })}
              className="mt-1"
            />
          </div>
          <div>
            <Label htmlFor="banner">Careers Page Header / Banner Text</Label>
            <Input
              id="banner"
              placeholder="e.g. Join our team and shape the future"
              value={settings.pageHeaderBanner}
              onChange={(e) => setSettings({ ...settings, pageHeaderBanner: e.target.value })}
              className="mt-1"
            />
          </div>
          <div>
            <Label htmlFor="about">About Company (shown on careers page)</Label>
            <Textarea
              id="about"
              placeholder="Tell candidates what makes your company a great place to work..."
              value={settings.companyAbout}
              onChange={(e) => setSettings({ ...settings, companyAbout: e.target.value })}
              rows={4}
              className="mt-1"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="primary-color">Primary Color</Label>
              <div className="flex gap-2 mt-1">
                <input
                  id="primary-color"
                  type="color"
                  value={settings.primaryColor}
                  onChange={(e) => setSettings({ ...settings, primaryColor: e.target.value })}
                  className="h-10 w-14 p-1 border rounded cursor-pointer"
                />
                <Input
                  value={settings.primaryColor}
                  onChange={(e) => setSettings({ ...settings, primaryColor: e.target.value })}
                  maxLength={7}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="secondary-color">Secondary / Background Color</Label>
              <div className="flex gap-2 mt-1">
                <input
                  id="secondary-color"
                  type="color"
                  value={settings.secondaryColor}
                  onChange={(e) => setSettings({ ...settings, secondaryColor: e.target.value })}
                  className="h-10 w-14 p-1 border rounded cursor-pointer"
                />
                <Input
                  value={settings.secondaryColor}
                  onChange={(e) => setSettings({ ...settings, secondaryColor: e.target.value })}
                  maxLength={7}
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ── 4. APPLICATION FORM ─────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle>Application Form Settings</CardTitle>
          <CardDescription>Toggle fields, mark required, and add custom questions</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <h4 className="text-sm font-semibold mb-3">Standard Fields</h4>
            <div className="border rounded-lg divide-y">
              {AVAILABLE_FIELDS.map(({ id, label }) => {
                const enabled = settings.customFields.includes(id);
                const required = settings.requiredFields.includes(id);
                return (
                  <div key={id} className="flex items-center justify-between px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Switch
                        checked={enabled}
                        onCheckedChange={() => toggleField(id)}
                        id={`field-${id}`}
                      />
                      <Label htmlFor={`field-${id}`} className="cursor-pointer">
                        {label}
                      </Label>
                    </div>
                    <div className="flex items-center gap-2">
                      {enabled && (
                        <button
                          onClick={() => toggleRequired(id)}
                          className={`text-xs px-2 py-0.5 rounded-full border transition-colors ${
                            required
                              ? "bg-red-50 border-red-200 text-red-700"
                              : "bg-muted border-muted-foreground/20 text-muted-foreground"
                          }`}
                        >
                          {required ? "Required" : "Optional"}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <Separator />

          <div>
            <h4 className="text-sm font-semibold mb-3">Custom Questions</h4>
            <div className="flex gap-2 mb-3">
              <Input
                placeholder="Enter your question..."
                value={newQuestion}
                onChange={(e) => setNewQuestion(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addCustomQuestion()}
              />
              <Button onClick={addCustomQuestion} size="sm" variant="outline">
                <Plus className="w-4 h-4" />
              </Button>
            </div>
            {settings.customQuestions.length > 0 ? (
              <div className="border rounded-lg divide-y">
                {settings.customQuestions.map((q, idx) => (
                  <div key={idx} className="flex items-center gap-3 px-4 py-3">
                    <GripVertical className="w-4 h-4 text-muted-foreground shrink-0" />
                    <span className="flex-1 text-sm">{q.question}</span>
                    <select
                      value={q.type}
                      onChange={(e) => updateQuestionType(idx, e.target.value)}
                      className="text-xs border rounded px-2 py-1 bg-background"
                    >
                      <option value="text">Text</option>
                      <option value="textarea">Paragraph</option>
                      <option value="boolean">Yes/No</option>
                      <option value="select">Dropdown</option>
                    </select>
                    <Button variant="ghost" size="sm" onClick={() => removeQuestion(idx)}>
                      <Trash2 className="w-4 h-4 text-muted-foreground" />
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">No custom questions yet.</p>
            )}
          </div>

          <Separator />

          <div>
            <h4 className="text-sm font-semibold mb-3">File Upload Settings</h4>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="max-size">Max File Size (MB)</Label>
                <Input
                  id="max-size"
                  type="number"
                  min={1}
                  max={50}
                  value={settings.fileUploadSettings.maxSize}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      fileUploadSettings: {
                        ...settings.fileUploadSettings,
                        maxSize: parseInt(e.target.value) || 5,
                      },
                    })
                  }
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Allowed File Types</Label>
                <div className="flex gap-2 mt-1">
                  <Input
                    placeholder="e.g. pdf"
                    value={newAllowedType}
                    onChange={(e) => setNewAllowedType(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && addAllowedType()}
                  />
                  <Button size="sm" variant="outline" onClick={addAllowedType}>
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
                <div className="flex flex-wrap gap-1 mt-2">
                  {settings.fileUploadSettings.allowedTypes.map((t) => (
                    <Badge key={t} variant="secondary" className="gap-1">
                      .{t}
                      <button onClick={() => removeAllowedType(t)}>
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ── 5. HIRING WORKFLOW ──────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle>Hiring Pipeline Stages</CardTitle>
          <CardDescription>Define the stages candidates move through in your hiring process</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input
              placeholder="Add a stage name..."
              value={newStage}
              onChange={(e) => setNewStage(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addStage()}
            />
            <Button onClick={addStage} size="sm" variant="outline">
              <Plus className="w-4 h-4" />
            </Button>
          </div>
          <div className="border rounded-lg divide-y">
            {settings.pipelineStages.map((stage, idx) => (
              <div key={idx} className="flex items-center gap-3 px-4 py-3">
                <GripVertical className="w-4 h-4 text-muted-foreground shrink-0" />
                <span className="flex-1 text-sm font-medium">{stage}</span>
                <Badge variant="outline" className="text-xs">Step {idx + 1}</Badge>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => removeStage(idx)}
                  disabled={settings.pipelineStages.length <= 2}
                >
                  <Trash2 className="w-4 h-4 text-muted-foreground" />
                </Button>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">Minimum 2 stages required.</p>
        </CardContent>
      </Card>

      {/* ── SAVE ACTIONS ────────────────────────────────────── */}
      <div className="flex gap-3 pb-6">
        <Button onClick={() => saveMutation.mutate(settings)} disabled={saveMutation.isPending} className="gap-2">
          <Save className="w-4 h-4" />
          {saveMutation.isPending ? "Saving..." : "Save All Settings"}
        </Button>
        <Button variant="outline" onClick={() => setLocation("/careers/preview")}>
          <Eye className="w-4 h-4 mr-2" />
          Preview Portal
        </Button>
        <Button variant="ghost" onClick={() => setLocation("/recruitment")}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
