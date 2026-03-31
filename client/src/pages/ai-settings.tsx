import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Bot, Key, Settings2, CheckCircle2, AlertCircle, Pencil, Loader2, Sparkles } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { AiIntegration } from "@shared/schema";

type AiIntegrationView = AiIntegration & { hasKey: boolean };

const GEMINI_MODELS = [
  { value: "gemini-2.0-flash", label: "Gemini 2.0 Flash (Latest, Recommended)" },
  { value: "gemini-2.0-flash-lite", label: "Gemini 2.0 Flash Lite (Fastest)" },
  { value: "gemini-1.5-flash", label: "Gemini 1.5 Flash (Stable)" },
  { value: "gemini-1.5-pro", label: "Gemini 1.5 Pro (High Quality)" },
];

const PROVIDER_COLORS: Record<string, string> = {
  google: "bg-blue-50 text-blue-700 border-blue-200",
  openai: "bg-green-50 text-green-700 border-green-200",
};

export default function AiSettingsPage() {
  const { toast } = useToast();
  const [editItem, setEditItem] = useState<AiIntegrationView | null>(null);
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [modelInput, setModelInput] = useState("");
  const [descriptionInput, setDescriptionInput] = useState("");

  const { data: integrations = [], isLoading } = useQuery<AiIntegrationView[]>({
    queryKey: ["/api/ai-integrations"],
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, payload }: { id: number; payload: Record<string, unknown> }) => {
      const res = await apiRequest("PUT", `/api/ai-integrations/${id}`, payload);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/ai-integrations"] });
      toast({ title: "AI configuration updated successfully" });
      setEditItem(null);
    },
    onError: (e: Error) => toast({ title: "Failed to update", description: e.message, variant: "destructive" }),
  });

  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: number; isActive: boolean }) => {
      const res = await apiRequest("PUT", `/api/ai-integrations/${id}`, { isActive });
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/ai-integrations"] }),
    onError: (e: Error) => toast({ title: "Failed", description: e.message, variant: "destructive" }),
  });

  function openEdit(item: AiIntegrationView) {
    setEditItem(item);
    setApiKeyInput("");
    setModelInput(item.model);
    setDescriptionInput(item.description ?? "");
  }

  function handleSave() {
    if (!editItem) return;
    const payload: Record<string, unknown> = { model: modelInput, description: descriptionInput };
    if (apiKeyInput.trim()) payload.apiKey = apiKeyInput.trim();
    updateMutation.mutate({ id: editItem.id, payload });
  }

  return (
    <div className="p-6 max-w-4xl">
      <PageHeader
        title="AI Settings"
        description="Manage API keys and configurations for AI-powered features"
      />

      <div className="mb-6 p-4 rounded-lg border bg-muted/40 flex items-start gap-3">
        <Sparkles className="w-5 h-5 text-primary mt-0.5 shrink-0" />
        <div className="text-sm text-muted-foreground">
          <p className="font-medium text-foreground mb-1">How it works</p>
          <p>Each AI feature below uses its own API key. Get a free Google Gemini API key from{" "}
            <a href="https://aistudio.google.com/api-keys" target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2">
              Google AI Studio
            </a>. API keys are stored securely in the database and masked on display.
          </p>
        </div>
      </div>

      <div className="grid gap-4">
        {isLoading ? (
          [...Array(2)].map((_, i) => (
            <Card key={i}><CardContent className="p-6"><Skeleton className="h-24 w-full" /></CardContent></Card>
          ))
        ) : integrations.map((ai) => (
          <Card key={ai.id} className="relative">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <Bot className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <CardTitle className="text-base flex items-center gap-2">
                      {ai.featureName}
                      <span className={`text-xs font-normal px-2 py-0.5 rounded-full border capitalize ${PROVIDER_COLORS[ai.provider] ?? "bg-gray-50 text-gray-700"}`}>
                        {ai.provider}
                      </span>
                    </CardTitle>
                    <CardDescription className="mt-0.5">{ai.description}</CardDescription>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <Switch
                    checked={ai.isActive}
                    onCheckedChange={(checked) => toggleActiveMutation.mutate({ id: ai.id, isActive: checked })}
                    data-testid={`toggle-ai-${ai.featureKey}`}
                    disabled={!ai.hasKey}
                  />
                  <Button variant="outline" size="sm" onClick={() => openEdit(ai)} data-testid={`button-edit-ai-${ai.featureKey}`}>
                    <Pencil className="w-3.5 h-3.5 mr-1" />Configure
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="flex flex-wrap items-center gap-4 text-sm">
                <div className="flex items-center gap-2">
                  <Key className="w-3.5 h-3.5 text-muted-foreground" />
                  {ai.hasKey ? (
                    <span className="font-mono text-muted-foreground">{ai.apiKey}</span>
                  ) : (
                    <span className="text-amber-600 font-medium">No API key configured</span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <Settings2 className="w-3.5 h-3.5" />
                  <span>Model: <span className="font-medium text-foreground">{ai.model}</span></span>
                </div>
                <div className="flex items-center gap-1.5">
                  {ai.isActive && ai.hasKey ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-green-600" />
                      <span className="text-green-700 font-medium">Active</span>
                    </>
                  ) : (
                    <>
                      <AlertCircle className="w-3.5 h-3.5 text-amber-500" />
                      <span className="text-amber-600 font-medium">
                        {!ai.hasKey ? "API key required" : "Inactive"}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Edit Dialog */}
      <Dialog open={!!editItem} onOpenChange={(o) => !o && setEditItem(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Bot className="w-4 h-4 text-primary" />
              Configure — {editItem?.featureName}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label className="text-sm font-medium mb-1.5 block">
                API Key {editItem?.hasKey && <Badge variant="secondary" className="ml-1 text-xs">Currently set</Badge>}
              </Label>
              <Input
                type="password"
                placeholder={editItem?.hasKey ? "Enter new key to replace existing..." : "Paste your API key here..."}
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                data-testid="input-api-key"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Get a free key from{" "}
                <a href="https://aistudio.google.com/api-keys" target="_blank" rel="noopener noreferrer" className="text-primary underline">
                  Google AI Studio
                </a>
              </p>
            </div>
            <div>
              <Label className="text-sm font-medium mb-1.5 block">Model</Label>
              <Select value={modelInput} onValueChange={setModelInput}>
                <SelectTrigger data-testid="select-model">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {GEMINI_MODELS.map((m) => (
                    <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-sm font-medium mb-1.5 block">Description</Label>
              <Textarea
                value={descriptionInput}
                onChange={(e) => setDescriptionInput(e.target.value)}
                rows={2}
                placeholder="Describe what this AI feature does..."
                data-testid="input-description"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditItem(null)}>Cancel</Button>
            <Button onClick={handleSave} disabled={updateMutation.isPending} data-testid="button-save-ai-config">
              {updateMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : null}
              Save Configuration
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
