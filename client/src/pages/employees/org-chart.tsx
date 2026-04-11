import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import {
  useState, useMemo, useCallback, useRef, useEffect,
  type MouseEvent as ReactMouseEvent, type TouchEvent as ReactTouchEvent,
} from "react";
import {
  ChevronRight,
  ChevronDown,
  Users,
  Building2,
  Search,
  ArrowLeft,
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut,
  Crosshair,
  Loader2,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

/* ═══════════════════════════════════════════════════════════════════════════
   TYPES
   ═══════════════════════════════════════════════════════════════════════════ */

interface OrgNode {
  id: number;
  empId: string;
  fullName: string;
  firstName: string;
  lastName: string;
  designation: string | null;
  department: string | null;
  profilePhotoUrl: string | null;
  managerId: number | null;
  status: string;
  children: OrgNode[];
}

interface DeptCluster {
  name: string;
  count: number;
  members: OrgNode[];
  headCount: { active: number; total: number };
}

/* ═══════════════════════════════════════════════════════════════════════════
   CONSTANTS
   ═══════════════════════════════════════════════════════════════════════════ */

const DEPT_COLORS: Record<string, { bg: string; border: string; text: string; accent: string }> = {
  Engineering:         { bg: "bg-blue-50",    border: "border-blue-200",    text: "text-blue-700",    accent: "bg-blue-500" },
  "Human Resources":   { bg: "bg-purple-50",  border: "border-purple-200",  text: "text-purple-700",  accent: "bg-purple-500" },
  Finance:             { bg: "bg-emerald-50", border: "border-emerald-200", text: "text-emerald-700", accent: "bg-emerald-500" },
  Design:              { bg: "bg-pink-50",    border: "border-pink-200",    text: "text-pink-700",    accent: "bg-pink-500" },
  "Sales & Marketing": { bg: "bg-amber-50",   border: "border-amber-200",   text: "text-amber-700",   accent: "bg-amber-500" },
  Operations:          { bg: "bg-cyan-50",    border: "border-cyan-200",    text: "text-cyan-700",    accent: "bg-cyan-500" },
};
const DEFAULT_DEPT = { bg: "bg-slate-50", border: "border-slate-200", text: "text-slate-700", accent: "bg-slate-500" };

function getDeptColor(dept?: string | null) {
  if (!dept) return DEFAULT_DEPT;
  return DEPT_COLORS[dept] ?? DEFAULT_DEPT;
}

function getInitials(first?: string, last?: string) {
  return `${(first ?? "")[0] ?? ""}${(last ?? "")[0] ?? ""}`.toUpperCase() || "??";
}

/* ═══════════════════════════════════════════════════════════════════════════
   HOOKS
   ═══════════════════════════════════════════════════════════════════════════ */

/** Debounce a value */
function useDebounce<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(t);
  }, [value, delayMs]);
  return debounced;
}

/** Pan + Zoom hook (mouse & touch) */
function usePanZoom() {
  const [transform, setTransform] = useState({ x: 0, y: 0, scale: 1 });
  const isDragging = useRef(false);
  const lastPos = useRef({ x: 0, y: 0 });
  const lastPinchDist = useRef(0);

  const onMouseDown = useCallback((e: ReactMouseEvent) => {
    if (e.button !== 0) return;
    isDragging.current = true;
    lastPos.current = { x: e.clientX, y: e.clientY };
  }, []);

  const onMouseMove = useCallback((e: ReactMouseEvent) => {
    if (!isDragging.current) return;
    const dx = e.clientX - lastPos.current.x;
    const dy = e.clientY - lastPos.current.y;
    lastPos.current = { x: e.clientX, y: e.clientY };
    setTransform((t) => ({ ...t, x: t.x + dx, y: t.y + dy }));
  }, []);

  const onMouseUp = useCallback(() => {
    isDragging.current = false;
  }, []);

  const onWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.08 : 0.08;
    setTransform((t) => ({
      ...t,
      scale: Math.max(0.2, Math.min(2.5, t.scale + delta)),
    }));
  }, []);

  const onTouchStart = useCallback((e: ReactTouchEvent) => {
    if (e.touches.length === 1) {
      isDragging.current = true;
      lastPos.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    } else if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      lastPinchDist.current = Math.hypot(dx, dy);
    }
  }, []);

  const onTouchMove = useCallback((e: ReactTouchEvent) => {
    if (e.touches.length === 1 && isDragging.current) {
      const dx = e.touches[0].clientX - lastPos.current.x;
      const dy = e.touches[0].clientY - lastPos.current.y;
      lastPos.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      setTransform((t) => ({ ...t, x: t.x + dx, y: t.y + dy }));
    } else if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      if (lastPinchDist.current > 0) {
        const scaleDelta = (dist - lastPinchDist.current) * 0.005;
        setTransform((t) => ({
          ...t,
          scale: Math.max(0.2, Math.min(2.5, t.scale + scaleDelta)),
        }));
      }
      lastPinchDist.current = dist;
    }
  }, []);

  const onTouchEnd = useCallback(() => {
    isDragging.current = false;
    lastPinchDist.current = 0;
  }, []);

  const zoomIn = useCallback(() => {
    setTransform((t) => ({ ...t, scale: Math.min(2.5, t.scale + 0.15) }));
  }, []);

  const zoomOut = useCallback(() => {
    setTransform((t) => ({ ...t, scale: Math.max(0.2, t.scale - 0.15) }));
  }, []);

  const resetView = useCallback(() => {
    setTransform({ x: 0, y: 0, scale: 1 });
  }, []);

  const centerOn = useCallback((x: number, y: number) => {
    setTransform((t) => ({ x: -x + 400, y: -y + 200, scale: Math.max(t.scale, 0.8) }));
  }, []);

  return {
    transform, setTransform,
    handlers: { onMouseDown, onMouseMove, onMouseUp, onWheel, onTouchStart, onTouchMove, onTouchEnd },
    zoomIn, zoomOut, resetView, centerOn,
  };
}

/* ═══════════════════════════════════════════════════════════════════════════
   TREE UTILITIES
   ═══════════════════════════════════════════════════════════════════════════ */

/** Flatten tree to array */
function flattenTree(nodes: OrgNode[]): OrgNode[] {
  const result: OrgNode[] = [];
  const walk = (n: OrgNode) => { result.push(n); n.children.forEach(walk); };
  nodes.forEach(walk);
  return result;
}

/** Find ancestor path to a specific node */
function findPath(roots: OrgNode[], targetId: number): number[] {
  const search = (nodes: OrgNode[], path: number[]): number[] | null => {
    for (const n of nodes) {
      const newPath = [...path, n.id];
      if (n.id === targetId) return newPath;
      const found = search(n.children, newPath);
      if (found) return found;
    }
    return null;
  };
  return search(roots, []) ?? [];
}

/** Get max depth of tree */
function getMaxDepth(nodes: OrgNode[], depth = 1): number {
  return nodes.reduce((max, n) => Math.max(max, getMaxDepth(n.children, depth + 1)), depth);
}

/** Build department clusters from flat list */
function buildClusters(allNodes: OrgNode[]): DeptCluster[] {
  const map = new Map<string, OrgNode[]>();
  for (const n of allNodes) {
    const dept = n.department ?? "Unassigned";
    if (!map.has(dept)) map.set(dept, []);
    map.get(dept)!.push(n);
  }
  return Array.from(map.entries())
    .map(([name, members]) => ({
      name,
      count: members.length,
      members,
      headCount: {
        active: members.filter((m) => (m.status ?? "active") === "active").length,
        total: members.length,
      },
    }))
    .sort((a, b) => b.count - a.count);
}

/* ═══════════════════════════════════════════════════════════════════════════
   SUB-COMPONENTS
   ═══════════════════════════════════════════════════════════════════════════ */

/* ── Status Dot ─────────────────────────────────────────────────────────── */
function StatusDot({ status }: { status?: string }) {
  const s = (status ?? "active").toLowerCase();
  const color =
    s === "active"    ? "bg-emerald-500" :
    s === "probation" ? "bg-amber-500" :
    s === "notice"    ? "bg-orange-500" :
                        "bg-slate-400";
  return <span className={cn("inline-block w-2 h-2 rounded-full shrink-0", color)} title={status ?? "active"} />;
}

/* ── Stat Card ──────────────────────────────────────────────────────────── */
function StatCard({ label, value, icon: Icon, color }: {
  label: string;
  value: string | number;
  icon: React.ElementType;
  color: string;
}) {
  return (
    <div className="flex items-center gap-3 bg-white border border-slate-200 rounded-xl px-4 py-3 shadow-sm">
      <div className={cn("w-9 h-9 rounded-lg flex items-center justify-center", color)}>
        <Icon className="w-4 h-4 text-white" />
      </div>
      <div>
        <p className="text-lg font-bold text-slate-800 leading-tight">{value}</p>
        <p className="text-[11px] text-slate-500">{label}</p>
      </div>
    </div>
  );
}

/* ── Horizontal Tree Node ───────────────────────────────────────────────── */
function TreeNode({
  node,
  expandedIds,
  toggleExpand,
  onNavigate,
  highlightId,
  highlightPath,
  depth = 0,
}: {
  node: OrgNode;
  expandedIds: Set<number>;
  toggleExpand: (id: number) => void;
  onNavigate: (id: number) => void;
  highlightId: number | null;
  highlightPath: Set<number>;
  depth?: number;
}) {
  const hasChildren = node.children.length > 0;
  const isExpanded = expandedIds.has(node.id);
  const isHighlighted = node.id === highlightId;
  const isOnPath = highlightPath.has(node.id);
  const dept = getDeptColor(node.department);

  return (
    <div className="flex items-start" data-node-id={node.id}>
      {/* ── This node's card ───────────────────── */}
      <div className="flex flex-col items-start">
        <div
          className={cn(
            "group relative w-[200px] rounded-xl border bg-white transition-all duration-200 cursor-pointer",
            "hover:shadow-lg hover:-translate-y-0.5",
            isHighlighted
              ? "ring-2 ring-emerald-500 shadow-lg shadow-emerald-100 scale-105"
              : isOnPath
                ? "ring-1 ring-emerald-300 shadow-md"
                : "shadow-sm",
            dept.border,
          )}
          onClick={() => onNavigate(node.id)}
        >
          {/* Accent bar */}
          <div className={cn("h-1 rounded-t-xl", dept.accent)} />

          <div className="p-3">
            {/* Avatar + info */}
            <div className="flex items-center gap-2 mb-1.5">
              {node.profilePhotoUrl ? (
                <img
                  src={node.profilePhotoUrl}
                  alt=""
                  className="w-8 h-8 rounded-full object-cover shrink-0"
                />
              ) : (
                <div className={cn("w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0", dept.bg, dept.text)}>
                  {getInitials(node.firstName, node.lastName)}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1">
                  <p className="text-[13px] font-semibold text-slate-800 truncate leading-tight">
                    {node.fullName}
                  </p>
                  <StatusDot status={node.status} />
                </div>
                <p className="text-[10px] text-slate-500 truncate leading-tight">
                  {node.designation ?? "—"}
                </p>
              </div>
            </div>

            {/* Dept + ID */}
            <div className="flex items-center gap-1.5 mt-1">
              <span className={cn("inline-flex items-center gap-0.5 text-[9px] font-medium px-1.5 py-0.5 rounded-md", dept.bg, dept.text)}>
                <Building2 className="w-2 h-2" />
                {node.department ?? "N/A"}
              </span>
              <span className="text-[9px] text-slate-400 font-mono">{node.empId}</span>
            </div>
          </div>

          {/* Expand toggle */}
          {hasChildren && (
            <button
              onClick={(e) => { e.stopPropagation(); toggleExpand(node.id); }}
              className={cn(
                "absolute top-1/2 -right-3.5 -translate-y-1/2 z-10",
                "w-7 h-7 rounded-full border bg-white shadow-sm",
                "flex items-center justify-center",
                "text-slate-500 hover:text-emerald-600 hover:border-emerald-300",
                "transition-all duration-200",
              )}
              title={`${node.children.length} report${node.children.length > 1 ? "s" : ""}`}
            >
              {isExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
              <span className="absolute -top-1.5 -right-1 text-[8px] font-bold text-white bg-emerald-500 rounded-full w-3.5 h-3.5 flex items-center justify-center leading-none">
                {node.children.length}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* ── Children (horizontal) ──────────────── */}
      {hasChildren && isExpanded && (
        <div className="flex items-center ml-2">
          {/* Horizontal connector line */}
          <div className="w-6 h-px bg-slate-200 shrink-0" />

          <div className="flex flex-col gap-2 relative">
            {/* Vertical connector */}
            {node.children.length > 1 && (
              <div
                className="absolute left-0 top-4 bottom-4 w-px bg-slate-200"
                style={{ transform: "translateX(-1px)" }}
              />
            )}

            {node.children.map((child, i) => (
              <div key={child.id} className="flex items-center">
                {/* connector from vertical line into child */}
                <div className="w-4 h-px bg-slate-200 shrink-0" />
                <TreeNode
                  node={child}
                  expandedIds={expandedIds}
                  toggleExpand={toggleExpand}
                  onNavigate={onNavigate}
                  highlightId={highlightId}
                  highlightPath={highlightPath}
                  depth={depth + 1}
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Department Cluster Card ────────────────────────────────────────────── */
function ClusterCard({
  cluster,
  isSelected,
  onSelect,
}: {
  cluster: DeptCluster;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const dept = getDeptColor(cluster.name);
  return (
    <button
      onClick={onSelect}
      className={cn(
        "flex items-center gap-3 w-full rounded-xl border p-3 text-left transition-all duration-200",
        "hover:shadow-md hover:-translate-y-0.5",
        isSelected
          ? cn("ring-2 ring-offset-1 shadow-md", dept.border, "ring-current", dept.text)
          : cn("bg-white", dept.border, "shadow-sm"),
      )}
    >
      <div className={cn("w-10 h-10 rounded-lg flex items-center justify-center shrink-0", dept.accent)}>
        <Building2 className="w-5 h-5 text-white" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-slate-800 truncate">{cluster.name}</p>
        <p className="text-[11px] text-slate-500">
          {cluster.headCount.active} active · {cluster.headCount.total} total
        </p>
      </div>
      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
    </button>
  );
}

/* ── Search result item ─────────────────────────────────────────────────── */
function SearchResult({
  node,
  onSelect,
}: {
  node: OrgNode;
  onSelect: () => void;
}) {
  const dept = getDeptColor(node.department);
  return (
    <button
      onClick={onSelect}
      className="flex items-center gap-2.5 w-full px-3 py-2 text-left rounded-lg hover:bg-slate-50 transition-colors"
    >
      <div className={cn("w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0", dept.bg, dept.text)}>
        {getInitials(node.firstName, node.lastName)}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-slate-800 truncate">{node.fullName}</p>
        <p className="text-[10px] text-slate-500 truncate">
          {node.designation ?? "—"} · {node.department ?? "Unassigned"}
        </p>
      </div>
      <span className="text-[10px] text-slate-400 font-mono shrink-0">{node.empId}</span>
    </button>
  );
}

/* ── Mini-map ───────────────────────────────────────────────────────────── */
function MiniMap({
  transform,
  containerRef,
  onResetView,
}: {
  transform: { x: number; y: number; scale: number };
  containerRef: React.RefObject<HTMLDivElement | null>;
  onResetView: () => void;
}) {
  const w = 160;
  const h = 100;
  // Show a proportional viewport rectangle
  const viewW = Math.max(20, w / (transform.scale * 2));
  const viewH = Math.max(12, h / (transform.scale * 2));
  const viewX = Math.max(0, Math.min(w - viewW, w / 2 - (transform.x / 8)));
  const viewY = Math.max(0, Math.min(h - viewH, h / 2 - (transform.y / 8)));

  return (
    <div className="absolute bottom-4 right-4 z-20">
      <div
        className="relative rounded-lg border border-slate-200 bg-white/90 backdrop-blur-sm shadow-md overflow-hidden cursor-pointer"
        style={{ width: w, height: h }}
        onClick={onResetView}
        title="Click to reset view"
      >
        {/* Fake layout dots */}
        <div className="absolute inset-2 flex items-center justify-center">
          <div className="w-2 h-2 rounded-full bg-emerald-300" />
          <div className="w-8 h-px bg-slate-200 mx-1" />
          <div className="flex flex-col gap-1">
            <div className="w-1.5 h-1.5 rounded-full bg-blue-300" />
            <div className="w-1.5 h-1.5 rounded-full bg-purple-300" />
            <div className="w-1.5 h-1.5 rounded-full bg-amber-300" />
          </div>
        </div>

        {/* Viewport rectangle */}
        <div
          className="absolute border-2 border-emerald-500/60 bg-emerald-500/10 rounded-sm transition-all duration-150"
          style={{
            left: viewX,
            top: viewY,
            width: viewW,
            height: viewH,
          }}
        />

        {/* Zoom label */}
        <span className="absolute bottom-1 right-1.5 text-[8px] font-mono text-slate-400">
          {Math.round(transform.scale * 100)}%
        </span>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   MAIN PAGE COMPONENT
   ═══════════════════════════════════════════════════════════════════════════ */

export default function OrgChartPage() {
  const [, navigate] = useLocation();
  const canvasRef = useRef<HTMLDivElement>(null);

  /* ── State ──────────────────────────────────────────────────────────────── */
  const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set());
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDept, setSelectedDept] = useState<string | null>(null);
  const [highlightId, setHighlightId] = useState<number | null>(null);
  const [showSearch, setShowSearch] = useState(false);
  const [viewMode, setViewMode] = useState<"clusters" | "tree">("clusters");

  const debouncedSearch = useDebounce(searchQuery, 300);
  const panZoom = usePanZoom();

  /* ── Data ────────────────────────────────────────────────────────────────── */
  const { data: orgTree = [], isLoading } = useQuery<OrgNode[]>({
    queryKey: ["/api/employees/org-chart"],
  });

  /* ── Derived ─────────────────────────────────────────────────────────────── */
  const allNodes = useMemo(() => flattenTree(orgTree), [orgTree]);

  const clusters = useMemo(() => buildClusters(allNodes), [allNodes]);

  const stats = useMemo(() => ({
    total: allNodes.length,
    active: allNodes.filter((n) => (n.status ?? "active") === "active").length,
    departments: new Set(allNodes.map((n) => n.department).filter(Boolean)).size,
    maxDepth: getMaxDepth(orgTree),
  }), [allNodes, orgTree]);

  // Filtered stats (cluster mode)
  const filteredStats = useMemo(() => {
    if (!selectedDept) return stats;
    const filtered = allNodes.filter((n) => n.department === selectedDept);
    return {
      total: filtered.length,
      active: filtered.filter((n) => (n.status ?? "active") === "active").length,
      departments: 1,
      maxDepth: stats.maxDepth,
    };
  }, [selectedDept, allNodes, stats]);

  // Search results
  const searchResults = useMemo(() => {
    if (!debouncedSearch || debouncedSearch.length < 2) return [];
    const q = debouncedSearch.toLowerCase();
    return allNodes
      .filter((n) =>
        n.fullName.toLowerCase().includes(q) ||
        n.empId.toLowerCase().includes(q) ||
        (n.designation ?? "").toLowerCase().includes(q)
      )
      .slice(0, 15);
  }, [debouncedSearch, allNodes]);

  // Highlighted path (ancestor chain)
  const highlightPath = useMemo(() => {
    if (!highlightId) return new Set<number>();
    return new Set(findPath(orgTree, highlightId));
  }, [highlightId, orgTree]);

  // Tree roots to show (filtered by dept or full)
  const visibleRoots = useMemo(() => {
    if (!selectedDept) return orgTree;
    // Show only the subtree nodes belonging to this department
    // Find root nodes that lead to selected-dept members
    const deptMemberIds = new Set(
      allNodes.filter((n) => n.department === selectedDept).map((n) => n.id)
    );

    // We show the org tree but filter each level to only include paths that lead to dept members
    const filterTree = (nodes: OrgNode[]): OrgNode[] => {
      return nodes
        .map((n) => {
          const filteredChildren = filterTree(n.children);
          if (deptMemberIds.has(n.id) || filteredChildren.length > 0) {
            return { ...n, children: filteredChildren };
          }
          return null;
        })
        .filter(Boolean) as OrgNode[];
    };

    return filterTree(orgTree);
  }, [selectedDept, orgTree, allNodes]);

  /* ── Actions ─────────────────────────────────────────────────────────────── */
  const toggleExpand = useCallback((id: number) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const expandAll = useCallback(() => {
    const allIds = new Set<number>();
    const collect = (nodes: OrgNode[]) => {
      nodes.forEach((n) => {
        if (n.children.length > 0) allIds.add(n.id);
        collect(n.children);
      });
    };
    collect(visibleRoots);
    setExpandedIds(allIds);
  }, [visibleRoots]);

  const collapseAll = useCallback(() => {
    setExpandedIds(new Set());
  }, []);

  /** Search → select → expand path → center */
  const selectSearchResult = useCallback((node: OrgNode) => {
    setViewMode("tree");
    setHighlightId(node.id);
    setShowSearch(false);
    setSearchQuery("");

    // Expand the entire ancestor path
    const path = findPath(orgTree, node.id);
    setExpandedIds((prev) => {
      const next = new Set(prev);
      // expand all ancestors (not the node itself unless it has children)
      path.forEach((id) => next.add(id));
      return next;
    });

    // Center on node after a short delay to let the DOM render
    setTimeout(() => {
      const el = document.querySelector(`[data-node-id="${node.id}"]`);
      if (el) {
        const rect = el.getBoundingClientRect();
        panZoom.centerOn(rect.left, rect.top);
      }
    }, 200);
  }, [orgTree, panZoom]);

  const selectCluster = useCallback((deptName: string) => {
    setSelectedDept(deptName);
    setViewMode("tree");
    setHighlightId(null);

    // Auto-expand first 2 levels
    const ids = new Set<number>();
    const expand = (nodes: OrgNode[], level: number) => {
      if (level > 1) return;
      nodes.forEach((n) => {
        if (n.children.length > 0) ids.add(n.id);
        expand(n.children, level + 1);
      });
    };
    expand(visibleRoots, 0);
    setExpandedIds(ids);
    panZoom.resetView();
  }, [visibleRoots, panZoom]);

  const backToClusters = useCallback(() => {
    setViewMode("clusters");
    setSelectedDept(null);
    setHighlightId(null);
    setExpandedIds(new Set());
    panZoom.resetView();
  }, [panZoom]);

  /* ── Loading ─────────────────────────────────────────────────────────────── */
  if (isLoading) {
    return (
      <div className="p-8 flex flex-col items-center justify-center h-full min-h-[400px]">
        <Loader2 className="w-8 h-8 text-emerald-500 animate-spin mb-3" />
        <p className="text-sm text-slate-500 font-medium">Loading organization data…</p>
      </div>
    );
  }

  const displayStats = viewMode === "clusters" ? stats : filteredStats;

  /* ═══════════════════════════════════════════════════════════════════════════
     RENDER
     ═══════════════════════════════════════════════════════════════════════════ */
  return (
    <div className="flex flex-col h-full min-h-0">
      {/* ── Header ────────────────────────────────────────────────────────── */}
      <div className="px-6 pt-5 pb-3 shrink-0 border-b border-slate-100">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => viewMode === "tree" && selectedDept ? backToClusters() : navigate("/employees")}
              className="p-2 rounded-lg hover:bg-slate-100 transition-colors text-slate-500"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1
                className="text-xl font-bold text-slate-800 tracking-tight"
                style={{ fontFamily: "'Syne', sans-serif" }}
              >
                {viewMode === "clusters"
                  ? "Organizational Chart"
                  : selectedDept
                    ? `${selectedDept} Department`
                    : "Full Organization Tree"}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {viewMode === "clusters"
                  ? `${stats.total} people across ${stats.departments} departments`
                  : selectedDept
                    ? `Showing ${filteredStats.total} members`
                    : `${stats.total} members · ${stats.departments} depts · ${stats.maxDepth} levels`}
              </p>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-1.5">
            {/* Search toggle */}
            <div className="relative">
              <button
                onClick={() => setShowSearch(!showSearch)}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors",
                  showSearch
                    ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                    : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                )}
              >
                <Search className="w-3.5 h-3.5" />
                Find Person
              </button>

              {/* Search dropdown */}
              {showSearch && (
                <div className="absolute right-0 top-full mt-1 w-[320px] bg-white border border-slate-200 rounded-xl shadow-xl z-50 overflow-hidden">
                  <div className="flex items-center gap-2 px-3 py-2 border-b border-slate-100">
                    <Search className="w-4 h-4 text-slate-400" />
                    <input
                      autoFocus
                      type="text"
                      placeholder="Search by name, ID, or role…"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="flex-1 text-sm bg-transparent outline-none placeholder:text-slate-400"
                    />
                    {searchQuery && (
                      <button onClick={() => setSearchQuery("")} className="text-slate-400 hover:text-slate-600">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="max-h-[280px] overflow-y-auto">
                    {searchResults.length > 0 ? (
                      searchResults.map((n) => (
                        <SearchResult key={n.id} node={n} onSelect={() => selectSearchResult(n)} />
                      ))
                    ) : debouncedSearch.length >= 2 ? (
                      <p className="text-xs text-slate-400 text-center py-6">No matches found</p>
                    ) : (
                      <p className="text-xs text-slate-400 text-center py-6">Type at least 2 characters</p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {viewMode === "tree" && (
              <>
                <button
                  onClick={expandAll}
                  className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  <Maximize2 className="w-3 h-3" />
                  Expand
                </button>
                <button
                  onClick={collapseAll}
                  className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  <Minimize2 className="w-3 h-3" />
                  Collapse
                </button>

                <div className="w-px h-5 bg-slate-200 mx-1" />

                <button onClick={panZoom.zoomIn}
                  className="p-1.5 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors">
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button onClick={panZoom.zoomOut}
                  className="p-1.5 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors">
                  <ZoomOut className="w-4 h-4" />
                </button>
                <button onClick={panZoom.resetView}
                  className="p-1.5 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
                  title="Fit to screen">
                  <Crosshair className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
          <StatCard label="Total Employees" value={displayStats.total} icon={Users} color="bg-blue-500" />
          <StatCard label="Active" value={displayStats.active} icon={Users} color="bg-emerald-500" />
          <StatCard label="Departments" value={displayStats.departments} icon={Building2} color="bg-purple-500" />
          <StatCard label="Hierarchy Depth" value={`${displayStats.maxDepth} levels`} icon={ChevronDown} color="bg-amber-500" />
        </div>
      </div>

      {/* ── Body ──────────────────────────────────────────────────────────── */}
      <div className="flex-1 min-h-0 relative overflow-hidden">
        {viewMode === "clusters" ? (
          /* ── Cluster View ──────────────────────────────────────────── */
          <div className="p-6 overflow-y-auto h-full">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-700">Department Clusters</h2>
              <button
                onClick={() => { setViewMode("tree"); setSelectedDept(null); panZoom.resetView(); }}
                className="text-xs text-emerald-600 hover:text-emerald-700 font-medium transition-colors"
              >
                View Full Tree →
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {clusters.map((c) => (
                <ClusterCard
                  key={c.name}
                  cluster={c}
                  isSelected={selectedDept === c.name}
                  onSelect={() => selectCluster(c.name)}
                />
              ))}
            </div>

            {/* Quick summary */}
            <div className="mt-6 p-4 rounded-xl border border-slate-100 bg-slate-50/50">
              <p className="text-xs text-slate-500 mb-2 font-medium">💡 How to use</p>
              <ul className="text-xs text-slate-500 space-y-1">
                <li>• Click a department to explore its reporting chain</li>
                <li>• Use <strong>Find Person</strong> to search and jump to any employee's position</li>
                <li>• Click <strong>View Full Tree</strong> to see the complete hierarchy</li>
              </ul>
            </div>
          </div>
        ) : (
          /* ── Tree View (pan/zoom canvas) ───────────────────────── */
          <div
            ref={canvasRef}
            className="w-full h-full cursor-grab active:cursor-grabbing select-none"
            onMouseDown={panZoom.handlers.onMouseDown}
            onMouseMove={panZoom.handlers.onMouseMove}
            onMouseUp={panZoom.handlers.onMouseUp}
            onMouseLeave={panZoom.handlers.onMouseUp}
            onWheel={panZoom.handlers.onWheel}
            onTouchStart={panZoom.handlers.onTouchStart}
            onTouchMove={panZoom.handlers.onTouchMove}
            onTouchEnd={panZoom.handlers.onTouchEnd}
            style={{ touchAction: "none" }}
          >
            <div
              className="inline-block p-12 origin-top-left transition-transform duration-75"
              style={{
                transform: `translate(${panZoom.transform.x}px, ${panZoom.transform.y}px) scale(${panZoom.transform.scale})`,
              }}
            >
              {visibleRoots.length === 0 ? (
                <div className="text-center py-16">
                  <Users className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                  <p className="text-slate-500 font-medium">No organizational data</p>
                  <p className="text-sm text-slate-400 mt-1">
                    Add employees with manager relationships to build the chart
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-8">
                  {visibleRoots.map((root) => (
                    <TreeNode
                      key={root.id}
                      node={root}
                      expandedIds={expandedIds}
                      toggleExpand={toggleExpand}
                      onNavigate={(id) => navigate(`/employees/${id}`)}
                      highlightId={highlightId}
                      highlightPath={highlightPath}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Mini-map (tree view only) */}
        {viewMode === "tree" && (
          <MiniMap
            transform={panZoom.transform}
            containerRef={canvasRef}
            onResetView={panZoom.resetView}
          />
        )}
      </div>
    </div>
  );
}
