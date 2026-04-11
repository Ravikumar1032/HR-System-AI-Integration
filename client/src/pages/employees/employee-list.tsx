import { useState, useMemo, useCallback, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link } from "wouter";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useDebounce } from "@/hooks/useDebounce";
import {
  Search, Plus, Eye, Edit, Archive, ChevronLeft, ChevronRight,
  Bell, Users, Download, LayoutGrid, List,
} from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import type { Employee, Department } from "@shared/schema";
import "@/styles/premium-theme.css";

type EmployeeWithRelations = Employee & {
  departmentName?: string;
  designationTitle?: string;
};

/* ── Deterministic performance score for 5-bar vis ──────────────────────── */
const getScore = (id: number) => ((id * 47) % 60) + 40;
const getBarLevel = (score: number) => Math.round((score / 100) * 5);

/* ── Department color map (deterministic) ───────────────────────────────── */
const DEPT_COLORS = [
  "#0A6EFA", "#3D8BFF", "#6BA8FF", "#00C48C", "#FFB020",
  "#8A96A8", "#F0384A", "#7C5CFC",
];
const getDeptColor = (deptName?: string) => {
  if (!deptName) return "#8A96A8";
  let hash = 0;
  for (let i = 0; i < deptName.length; i++) hash = deptName.charCodeAt(i) + ((hash << 5) - hash);
  return DEPT_COLORS[Math.abs(hash) % DEPT_COLORS.length];
};

/* ── Status pill class map ──────────────────────────────────────────────── */
const statusPillClass = (s: string) => {
  switch (s) {
    case "active": return "ag-pill-active";
    case "probation": return "ag-pill-probation";
    case "notice_period": return "ag-pill-notice";
    case "exited": return "ag-pill-exited";
    default: return "ag-pill-active";
  }
};

/* ── Empty State SVG ────────────────────────────────────────────────────── */
function EmptyIllustration() {
  return (
    <svg width="160" height="140" viewBox="0 0 160 140" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="30" y="40" width="100" height="70" rx="10" stroke="#C5CDD8" strokeWidth="1.5" strokeDasharray="4 4"/>
      <circle cx="80" cy="55" r="12" stroke="#C5CDD8" strokeWidth="1.5"/>
      <line x1="80" y1="67" x2="80" y2="85" stroke="#C5CDD8" strokeWidth="1.5"/>
      <line x1="65" y1="75" x2="95" y2="75" stroke="#C5CDD8" strokeWidth="1.5"/>
      <circle cx="80" cy="55" r="3" fill="#8A96A8" opacity="0.3"/>
      <rect x="55" y="92" width="50" height="4" rx="2" fill="#C5CDD8" opacity="0.3"/>
      <rect x="60" y="100" width="40" height="3" rx="1.5" fill="#C5CDD8" opacity="0.2"/>
      <circle cx="40" cy="30" r="2" fill="#0A6EFA" opacity="0.2"/>
      <circle cx="120" cy="25" r="1.5" fill="#0A6EFA" opacity="0.15"/>
      <circle cx="135" cy="55" r="1" fill="#C5CDD8" opacity="0.2"/>
    </svg>
  );
}

/* ── 5-bar performance visualizer ───────────────────────────────────────── */
function PerfBars({ score }: { score: number }) {
  const level = getBarLevel(score);
  const heights = [6, 9, 12, 15, 18];
  return (
    <div className="ag-perf-bar">
      {heights.map((h, i) => (
        <span
          key={i}
          className={i < level ? "active" : ""}
          style={{ height: `${h}px` }}
        />
      ))}
    </div>
  );
}

/* ── Skeleton Row ───────────────────────────────────────────────────────── */
function SkeletonRow() {
  return (
    <div className="ag-row flex items-center gap-4 p-4" style={{ opacity: 0.6 }}>
      <div className="ag-skeleton" style={{ width: 40, height: 40, borderRadius: "50%" }} />
      <div className="flex-1 space-y-2">
        <div className="ag-skeleton" style={{ height: 12, width: "40%" }} />
        <div className="ag-skeleton" style={{ height: 8, width: "25%" }} />
      </div>
      <div className="ag-skeleton hidden md:block" style={{ height: 10, width: 80 }} />
      <div className="ag-skeleton hidden md:block" style={{ height: 10, width: 60 }} />
      <div className="ag-skeleton hidden md:block" style={{ height: 20, width: 70, borderRadius: 100 }} />
      <div className="ag-skeleton hidden md:block" style={{ height: 16, width: 30 }} />
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════ */
export default function EmployeeList() {
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [deptFilter, setDeptFilter] = useState<string>("all");
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const { data: employees = [], isLoading } = useQuery<EmployeeWithRelations[]>({
    queryKey: ["/api/employees"],
  });

  const { data: departments = [] } = useQuery<Department[]>({
    queryKey: ["/api/departments"],
  });

  const archiveMutation = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/employees/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/employees"] });
      toast({ title: "Employee archived" });
    },
    onError: () => {
      toast({ title: "Archive failed", variant: "destructive" });
    },
  });

  /* ── Filtering ────────────────────────────────────────────────────────── */
  const filtered = useMemo(() => {
    return employees.filter((e) => {
      const q = debouncedSearch.toLowerCase();
      const matchSearch =
        !q ||
        `${e.firstName} ${e.lastName}`.toLowerCase().includes(q) ||
        e.empId.toLowerCase().includes(q) ||
        e.email.toLowerCase().includes(q);
      const matchStatus = statusFilter === "all" || e.status === statusFilter;
      const matchDept = deptFilter === "all" || e.departmentId?.toString() === deptFilter;
      return matchSearch && matchStatus && matchDept;
    });
  }, [employees, debouncedSearch, statusFilter, deptFilter]);

  /* ── Pagination ───────────────────────────────────────────────────────── */
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);
  const showing = {
    from: filtered.length === 0 ? 0 : (page - 1) * pageSize + 1,
    to: Math.min(page * pageSize, filtered.length),
    total: filtered.length,
  };

  // Reset page when filters change
  const handleSearchChange = useCallback((v: string) => { setSearch(v); setPage(1); }, []);
  const handleStatusChange = useCallback((v: string) => { setStatusFilter(v); setPage(1); }, []);
  const handleDeptChange = useCallback((v: string) => { setDeptFilter(v); setPage(1); }, []);

  const handleExport = async () => {
    const res = await apiRequest("GET", "/api/employees/export");
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `employees-${format(new Date(), "yyyy-MM-dd")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const statusOptions = [
    { value: "all", label: "All" },
    { value: "active", label: "Active" },
    { value: "probation", label: "Probation" },
    { value: "notice_period", label: "Notice" },
    { value: "exited", label: "Exited" },
  ];

  return (
    <div className="ag-module" style={{ position: "relative", zIndex: 1 }}>
      <div className="p-4 md:p-6 lg:p-8 ag-fadeUp">

        {/* ═══ HEADER ═══════════════════════════════════════════════════════ */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <h1 className="ag-heading ag-heading-xl">Employees</h1>
            <span className="ag-code" style={{ fontSize: "var(--ag-fs-10)" }}>
              {filtered.length} / {employees.length}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button className="ag-btn ag-btn-ghost ag-btn-icon" onClick={handleExport} title="Export CSV" data-testid="button-export-employees">
              <Download size={15} />
            </button>
            <Link href="/employees/new">
              <button className="ag-btn ag-btn-primary" data-testid="button-add-employee">
                <Plus size={14} />
                <span className="hidden sm:inline">Add Employee</span>
              </button>
            </Link>
          </div>
        </div>

        {/* ═══ FILTER BAR ═══════════════════════════════════════════════════ */}
        <div className="flex flex-wrap items-center gap-3 mb-6">
          {/* Search */}
          <div className="relative flex-1 min-w-[200px] max-w-[400px]">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2"
              style={{ color: "var(--ag-muted)" }}
            />
            <input
              className="ag-input"
              style={{ paddingLeft: 32 }}
              placeholder="Search name, ID, email..."
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
              data-testid="input-search-employees"
            />
          </div>

          {/* Status toggle chips */}
          <div className="flex gap-1.5 flex-wrap">
            {statusOptions.map((opt) => (
              <button
                key={opt.value}
                className={cn("ag-chip", statusFilter === opt.value && "active")}
                onClick={() => handleStatusChange(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Department select */}
          <select
            className="ag-select"
            value={deptFilter}
            onChange={(e) => handleDeptChange(e.target.value)}
            data-testid="select-dept-filter"
          >
            <option value="all">All Depts</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id.toString()}>{d.name}</option>
            ))}
          </select>

          {/* View toggle */}
          <div className="flex" style={{ border: "1px solid var(--ag-border)", borderRadius: "var(--ag-radius-md)" }}>
            <button
              className={cn("ag-btn ag-btn-ghost ag-btn-icon", viewMode === "table" && "active")}
              onClick={() => setViewMode("table")}
              style={{
                borderRadius: "var(--ag-radius-md) 0 0 var(--ag-radius-md)",
                background: viewMode === "table" ? "var(--ag-elevated)" : undefined,
                color: viewMode === "table" ? "var(--ag-accent)" : undefined,
              }}
              data-testid="button-view-table"
            >
              <List size={14} />
            </button>
            <button
              className={cn("ag-btn ag-btn-ghost ag-btn-icon")}
              onClick={() => setViewMode("grid")}
              style={{
                borderRadius: "0 var(--ag-radius-md) var(--ag-radius-md) 0",
                borderLeft: "1px solid var(--ag-border)",
                background: viewMode === "grid" ? "var(--ag-elevated)" : undefined,
                color: viewMode === "grid" ? "var(--ag-accent)" : undefined,
              }}
              data-testid="button-view-grid"
            >
              <LayoutGrid size={14} />
            </button>
          </div>
        </div>

        {/* ═══ DATA TABLE VIEW ═════════════════════════════════════════════ */}
        {viewMode === "table" && (
          <div>
            {/* Table header */}
            <div className="ag-table-header hidden md:flex mb-2">
              <div style={{ width: "30%" }}>Employee</div>
              <div style={{ width: "18%" }}>Department</div>
              <div style={{ width: "18%" }}>Role</div>
              <div style={{ width: "12%" }}>Status</div>
              <div style={{ width: "10%" }}>Perf</div>
              <div style={{ width: "12%", textAlign: "right" }}>Actions</div>
            </div>

            {/* Rows */}
            <div className="space-y-2">
              {isLoading ? (
                [...Array(pageSize)].map((_, i) => <SkeletonRow key={i} />)
              ) : paged.length === 0 ? (
                /* ═══ EMPTY STATE ═══════════════════════════════════════════ */
                <div className="ag-empty">
                  <EmptyIllustration />
                  <h3 className="ag-heading ag-heading-md" style={{ marginBottom: 8 }}>
                    No employees found
                  </h3>
                  <p style={{ color: "var(--ag-muted)", fontSize: "var(--ag-fs-12)", maxWidth: 300, marginBottom: 20 }}>
                    {employees.length === 0
                      ? "Get started by adding your first employee to the directory."
                      : "Try adjusting your search or filter criteria."}
                  </p>
                  {employees.length === 0 && (
                    <Link href="/employees/new">
                      <button className="ag-btn ag-btn-primary">
                        <Plus size={14} />
                        Add First Employee
                      </button>
                    </Link>
                  )}
                </div>
              ) : (
                paged.map((emp) => {
                  const score = getScore(emp.id);
                  const deptColor = getDeptColor(emp.departmentName);
                  return (
                    <div
                      key={emp.id}
                      className="ag-row group flex flex-col md:flex-row md:items-center p-3 md:p-4 gap-3 md:gap-0"
                      data-testid={`employee-row-${emp.id}`}
                    >
                      {/* Avatar + Name */}
                      <div className="flex items-center gap-3" style={{ width: "30%" }}>
                        <div className="ag-avatar" style={{ width: 36, height: 36, fontSize: "var(--ag-fs-12)" }}>
                          {emp.profilePhotoUrl ? (
                            <img src={emp.profilePhotoUrl} alt="" />
                          ) : (
                            <>{emp.firstName[0]}{emp.lastName[0]}</>
                          )}
                        </div>
                        <div className="min-w-0">
                          <Link href={`/employees/${emp.id}`}>
                            <span
                              className="block font-semibold truncate transition-colors"
                              style={{
                                fontFamily: "var(--ag-font-heading)",
                                fontSize: "var(--ag-fs-13)",
                                color: "var(--ag-text)",
                                cursor: "pointer",
                              }}
                            >
                              {emp.firstName} {emp.lastName}
                            </span>
                          </Link>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="ag-code">{emp.empId}</span>
                            <span className="hidden lg:inline truncate" style={{ color: "var(--ag-muted)", fontSize: "var(--ag-fs-10)" }}>
                              {emp.email}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Department */}
                      <div className="hidden md:flex items-center gap-2" style={{ width: "18%" }}>
                        <span className="ag-dept-dot" style={{ background: deptColor }} />
                        <span style={{ fontSize: "var(--ag-fs-12)", color: "var(--ag-text)" }}>
                          {emp.departmentName ?? "\u2014"}
                        </span>
                      </div>

                      {/* Role */}
                      <div className="hidden md:block" style={{ width: "18%", fontSize: "var(--ag-fs-12)", color: "var(--ag-muted)" }}>
                        {emp.designationTitle ?? "\u2014"}
                      </div>

                      {/* Status */}
                      <div className="hidden md:block" style={{ width: "12%" }}>
                        <span className={cn("ag-pill", statusPillClass(emp.status))}>
                          {emp.status.replace("_", " ")}
                        </span>
                      </div>

                      {/* Performance bars */}
                      <div className="hidden md:block" style={{ width: "10%" }}>
                        <PerfBars score={score} />
                      </div>

                      {/* Hover-reveal actions */}
                      <div className="ag-actions flex items-center justify-end gap-1" style={{ width: "12%" }}>
                        <Link href={`/employees/${emp.id}`}>
                          <button className="ag-btn ag-btn-ghost ag-btn-icon" title="View" data-testid={`view-employee-${emp.id}`}>
                            <Eye size={14} />
                          </button>
                        </Link>
                        <Link href={`/employees/${emp.id}/edit`}>
                          <button className="ag-btn ag-btn-ghost ag-btn-icon" title="Edit" data-testid={`edit-employee-${emp.id}`}>
                            <Edit size={14} />
                          </button>
                        </Link>
                        <button
                          className="ag-btn ag-btn-ghost ag-btn-icon"
                          title="Archive"
                          onClick={() => archiveMutation.mutate(emp.id)}
                          data-testid={`archive-employee-${emp.id}`}
                          style={{ color: "var(--ag-danger)" }}
                        >
                          <Archive size={14} />
                        </button>
                      </div>

                      {/* Mobile: extra info */}
                      <div className="flex md:hidden items-center justify-between w-full mt-1">
                        <div className="flex items-center gap-2">
                          <span className="ag-dept-dot" style={{ background: deptColor }} />
                          <span style={{ fontSize: "var(--ag-fs-10)", color: "var(--ag-muted)" }}>{emp.departmentName}</span>
                        </div>
                        <span className={cn("ag-pill", statusPillClass(emp.status))}>
                          {emp.status.replace("_", " ")}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* ═══ PAGINATION ═══════════════════════════════════════════════ */}
            {filtered.length > 0 && (
              <div className="flex flex-col sm:flex-row items-center justify-between mt-6 gap-4">
                <div style={{ color: "var(--ag-muted)", fontSize: "var(--ag-fs-12)", fontFamily: "var(--ag-font-mono)" }}>
                  Showing {showing.from}\u2013{showing.to} of {showing.total}
                </div>

                <div className="flex items-center gap-3">
                  {/* Page size selector */}
                  <select
                    className="ag-select"
                    value={pageSize}
                    onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
                  >
                    {[10, 20, 50].map((n) => (
                      <option key={n} value={n}>{n} / page</option>
                    ))}
                  </select>

                  {/* Page pills */}
                  <div className="ag-pagination">
                    <button
                      className="ag-page-pill"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      style={{ opacity: page <= 1 ? 0.3 : 1 }}
                    >
                      <ChevronLeft size={14} />
                    </button>
                    {Array.from({ length: totalPages }, (_, i) => i + 1)
                      .filter((p) => {
                        if (totalPages <= 7) return true;
                        if (p === 1 || p === totalPages) return true;
                        if (Math.abs(p - page) <= 1) return true;
                        return false;
                      })
                      .reduce<(number | "...")[]>((acc, curr, idx, arr) => {
                        if (idx > 0 && curr - (arr[idx - 1]) > 1) acc.push("...");
                        acc.push(curr);
                        return acc;
                      }, [])
                      .map((p, idx) =>
                        p === "..." ? (
                          <span key={`dots-${idx}`} style={{ color: "var(--ag-muted)", padding: "0 4px" }}>...</span>
                        ) : (
                          <button
                            key={p}
                            className={cn("ag-page-pill", page === p && "active")}
                            onClick={() => setPage(p)}
                          >
                            {p}
                          </button>
                        )
                      )}
                    <button
                      className="ag-page-pill"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      style={{ opacity: page >= totalPages ? 0.3 : 1 }}
                    >
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ═══ GRID / CARD VIEW ═════════════════════════════════════════════ */}
        {viewMode === "grid" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {isLoading ? (
              [...Array(8)].map((_, i) => (
                <div key={i} className="ag-surface p-5 space-y-3">
                  <div className="ag-skeleton" style={{ width: 48, height: 48, borderRadius: "50%" }} />
                  <div className="ag-skeleton" style={{ height: 12, width: "60%" }} />
                  <div className="ag-skeleton" style={{ height: 8, width: "40%" }} />
                </div>
              ))
            ) : paged.length === 0 ? (
              <div className="col-span-full ag-empty">
                <EmptyIllustration />
                <h3 className="ag-heading ag-heading-md" style={{ marginBottom: 8 }}>No employees found</h3>
                <p style={{ color: "var(--ag-muted)", fontSize: "var(--ag-fs-12)" }}>
                  Try adjusting your filters.
                </p>
              </div>
            ) : (
              paged.map((emp) => {
                const score = getScore(emp.id);
                const deptColor = getDeptColor(emp.departmentName);
                return (
                  <Link key={emp.id} href={`/employees/${emp.id}`}>
                    <div
                      className="ag-row p-4 cursor-pointer group"
                      data-testid={`employee-card-${emp.id}`}
                    >
                      <div className="flex items-start justify-between mb-3">
                        <div className="ag-avatar" style={{ width: 44, height: 44 }}>
                          {emp.profilePhotoUrl ? (
                            <img src={emp.profilePhotoUrl} alt="" />
                          ) : (
                            <>{emp.firstName[0]}{emp.lastName[0]}</>
                          )}
                        </div>
                        <span className={cn("ag-pill", statusPillClass(emp.status))}>
                          {emp.status.replace("_", " ")}
                        </span>
                      </div>

                      <h3
                        className="ag-heading ag-heading-sm"
                        style={{ marginBottom: 2, transition: "color 250ms" }}
                      >
                        {emp.firstName} {emp.lastName}
                      </h3>
                      <p style={{ fontSize: "var(--ag-fs-10)", color: "var(--ag-muted)", marginBottom: 2 }}>
                        {emp.designationTitle ?? "No designation"}
                      </p>
                      <div className="flex items-center gap-1.5 mb-3">
                        <span className="ag-dept-dot" style={{ background: deptColor }} />
                        <span style={{ fontSize: "var(--ag-fs-10)", color: deptColor }}>
                          {emp.departmentName ?? "Unassigned"}
                        </span>
                      </div>

                      <div
                        className="flex items-center justify-between pt-3"
                        style={{ borderTop: "1px solid var(--ag-border)" }}
                      >
                        <span className="ag-code">{emp.empId}</span>
                        <PerfBars score={score} />
                      </div>
                    </div>
                  </Link>
                );
              })
            )}
          </div>
        )}

        {/* Grid pagination */}
        {viewMode === "grid" && filtered.length > 0 && (
          <div className="flex items-center justify-center mt-6 gap-3">
            <div className="ag-pagination">
              <button
                className="ag-page-pill"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                style={{ opacity: page <= 1 ? 0.3 : 1 }}
              >
                <ChevronLeft size={14} />
              </button>
              {Array.from({ length: totalPages }, (_, i) => (
                <button
                  key={i + 1}
                  className={cn("ag-page-pill", page === i + 1 && "active")}
                  onClick={() => setPage(i + 1)}
                >
                  {i + 1}
                </button>
              ))}
              <button
                className="ag-page-pill"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                style={{ opacity: page >= totalPages ? 0.3 : 1 }}
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
