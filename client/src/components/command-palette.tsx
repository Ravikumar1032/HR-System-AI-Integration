import { useState, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import {
  CommandDialog, CommandEmpty, CommandGroup, CommandInput,
  CommandItem, CommandList, CommandSeparator,
} from "@/components/ui/command";
import {
  LayoutDashboard, Users, Clock, CalendarOff, Wallet, TrendingUp,
  Briefcase, ArrowLeftRight, Settings, Shield, Bell, UserMinus,
  BarChart3, FileText, UserPlus, Zap, User,
} from "lucide-react";

interface Employee {
  id: number;
  empId: string;
  firstName?: string;
  lastName?: string;
  designationName?: string;
  departmentName?: string;
}

interface Candidate {
  id: number;
  firstName?: string;
  lastName?: string;
  currentStage?: string;
  name?: string;
}

const PAGES = [
  { title: "Dashboard", path: "/dashboard", icon: LayoutDashboard, group: "Pages" },
  { title: "All Employees", path: "/employees", icon: Users, group: "Pages" },
  { title: "Add Employee", path: "/employees/new", icon: UserPlus, group: "Pages" },
  { title: "Attendance", path: "/attendance", icon: Clock, group: "Pages" },
  { title: "Leave Requests", path: "/leave", icon: CalendarOff, group: "Pages" },
  { title: "Leave Approvals", path: "/leave/approvals", icon: CalendarOff, group: "Pages" },
  { title: "Payroll", path: "/payroll", icon: Wallet, group: "Pages" },
  { title: "Payslips", path: "/payroll/payslips", icon: Wallet, group: "Pages" },
  { title: "Goals & OKRs", path: "/performance/goals", icon: TrendingUp, group: "Pages" },
  { title: "Performance Reviews", path: "/performance/reviews", icon: TrendingUp, group: "Pages" },
  { title: "Job Postings", path: "/recruitment", icon: Briefcase, group: "Pages" },
  { title: "Candidates", path: "/recruitment/candidates", icon: UserPlus, group: "Pages" },
  { title: "Analytics", path: "/analytics", icon: BarChart3, group: "Pages" },
  { title: "Documents", path: "/documents", icon: FileText, group: "Pages" },
  { title: "Offboarding", path: "/offboarding", icon: UserMinus, group: "Pages" },
  { title: "Notifications", path: "/notifications", icon: Bell, group: "Pages" },
  { title: "Company Settings", path: "/settings", icon: Settings, group: "Pages" },
  { title: "Audit Log", path: "/audit", icon: Shield, group: "Pages" },
  { title: "Import & Export", path: "/import-export", icon: ArrowLeftRight, group: "Pages" },
];

const QUICK_ACTIONS = [
  { title: "Add New Employee", path: "/employees/new", icon: UserPlus },
  { title: "Apply Leave", path: "/leave/request", icon: CalendarOff },
  { title: "Post New Job", path: "/recruitment/jobs/new", icon: Briefcase },
  { title: "Run Payroll", path: "/payroll/run/new", icon: Wallet },
  { title: "Company Settings", path: "/settings", icon: Settings },
];

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [, navigate] = useLocation();

  const { data: empData } = useQuery<{ employees: Employee[] }>({
    queryKey: ["/api/employees"],
    staleTime: 5 * 60 * 1000,
    enabled: open,
  });

  const { data: candData } = useQuery<{ candidates: Candidate[] }>({
    queryKey: ["/api/recruitment/candidates"],
    staleTime: 5 * 60 * 1000,
    enabled: open,
  });

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, []);

  const go = useCallback((path: string) => {
    navigate(path);
    setOpen(false);
    setQuery("");
  }, [navigate]);

  const q = query.toLowerCase().trim();

  const filteredPages = PAGES.filter(
    (p) => !q || p.title.toLowerCase().includes(q)
  ).slice(0, 6);

  const filteredActions = QUICK_ACTIONS.filter(
    (a) => !q || a.title.toLowerCase().includes(q)
  ).slice(0, 4);

  const employees = (empData?.employees ?? [])
    .filter((e) => {
      if (!q) return true;
      const fullName = `${e.firstName || ""} ${e.lastName || ""}`.toLowerCase();
      return fullName.includes(q) || (e.empId || "").toLowerCase().includes(q);
    })
    .slice(0, 5);

  const candidatesFiltered = (candData?.candidates ?? [])
    .filter((c) => {
      if (!q) return false;
      const fullName = `${c.firstName || c.name || ""} ${c.lastName || ""}`.toLowerCase();
      return fullName.includes(q);
    })
    .slice(0, 4);

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput
        placeholder="Search pages, employees, candidates... (Ctrl+K)"
        value={query}
        onValueChange={setQuery}
        data-testid="input-command-search"
      />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>

        {filteredActions.length > 0 && (
          <CommandGroup heading="Quick Actions">
            {filteredActions.map((action) => (
              <CommandItem
                key={action.path}
                onSelect={() => go(action.path)}
                data-testid={`cmd-action-${action.path}`}
              >
                <Zap className="mr-2 w-4 h-4 text-primary" />
                {action.title}
              </CommandItem>
            ))}
          </CommandGroup>
        )}

        {filteredPages.length > 0 && (
          <>
            {filteredActions.length > 0 && <CommandSeparator />}
            <CommandGroup heading="Pages">
              {filteredPages.map((page) => (
                <CommandItem
                  key={page.path}
                  onSelect={() => go(page.path)}
                  data-testid={`cmd-page-${page.path}`}
                >
                  <page.icon className="mr-2 w-4 h-4 text-muted-foreground" />
                  {page.title}
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        {employees.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Employees">
              {employees.map((emp) => (
                <CommandItem
                  key={emp.id}
                  onSelect={() => go(`/employees/${emp.id}`)}
                  data-testid={`cmd-emp-${emp.id}`}
                >
                  <User className="mr-2 w-4 h-4 text-muted-foreground" />
                  <span>{emp.firstName} {emp.lastName}</span>
                  <span className="ml-2 text-xs text-muted-foreground">{emp.empId}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        {candidatesFiltered.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Candidates">
              {candidatesFiltered.map((c) => (
                <CommandItem
                  key={c.id}
                  onSelect={() => go(`/recruitment/candidates/${c.id}`)}
                  data-testid={`cmd-cand-${c.id}`}
                >
                  <UserPlus className="mr-2 w-4 h-4 text-muted-foreground" />
                  <span>{c.firstName || c.name} {c.lastName || ""}</span>
                  <span className="ml-2 text-xs text-muted-foreground capitalize">
                    {c.currentStage?.replace(/_/g, " ")}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}
      </CommandList>
    </CommandDialog>
  );
}
