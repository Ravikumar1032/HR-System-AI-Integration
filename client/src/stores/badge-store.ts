import { create } from "zustand";
import { getAuthHeaders } from "@/lib/queryClient";

interface BadgeState {
  badges: Record<string, number>;
  setBadge: (source: string, count: number) => void;
  fetchBadge: (source: string) => Promise<void>;
  startPolling: () => void;
  stopPolling: () => void;
}

let pollInterval: ReturnType<typeof setInterval> | null = null;

const BADGE_SOURCES = [
  "/api/leave/pending-count",
  "/api/recruitment/pending-count",
  "/api/notifications/count",
];

export const useBadgeStore = create<BadgeState>((set, get) => ({
  badges: {},
  setBadge: (source, count) =>
    set((state) => ({ badges: { ...state.badges, [source]: count } })),
  fetchBadge: async (source) => {
    try {
      const res = await fetch(source, { headers: getAuthHeaders() });
      if (res.ok) {
        const data = await res.json();
        const count = data.count ?? data.pending ?? data.unread ?? 0;
        get().setBadge(source, count);
      }
    } catch {
      // ignore
    }
  },
  startPolling: () => {
    if (pollInterval) return;
    const fetchAll = () => BADGE_SOURCES.forEach((s) => get().fetchBadge(s));
    fetchAll();
    pollInterval = setInterval(fetchAll, 60_000);
  },
  stopPolling: () => {
    if (pollInterval) { clearInterval(pollInterval); pollInterval = null; }
  },
}));
