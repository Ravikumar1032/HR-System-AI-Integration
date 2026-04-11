import { Switch, Route, Redirect } from "wouter";
import { queryClient, tokenStorage } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { CommandPalette } from "@/components/command-palette";
import { useAuth } from "@/hooks/use-auth";
import NotFound from "@/pages/not-found";

// Pages
import LoginPage from "@/pages/auth/login";
import Dashboard from "@/pages/dashboard";
import EmployeeList from "@/pages/employees/employee-list";
import EmployeeNew from "@/pages/employees/employee-new";
import EmployeeView from "@/pages/employees/employee-view";
import EmployeeEdit from "@/pages/employees/employee-edit";
import OrgChartPage from "@/pages/employees/org-chart";
import DepartmentsPage from "@/pages/departments";
import DesignationsPage from "@/pages/designations";
import AttendancePage from "@/pages/attendance";
import LiveAttendancePage from "@/pages/attendance/live-attendance";
import AttendanceReportPage from "@/pages/attendance/attendance-report";
import RegularizationPage from "@/pages/attendance/regularization";
import LeaveRequestsPage from "@/pages/leave/leave-requests";
import LeaveTypesPage from "@/pages/leave/leave-types";
import HolidaysPage from "@/pages/leave/holidays";
import PayrollPage from "@/pages/payroll/payroll-runs";
import RunDetailPage from "@/pages/payroll/run-detail";
import SalaryStructurePage from "@/pages/payroll/salary-structures";
import ComponentsPage from "@/pages/payroll/components";
import EmployeeSalaryPage from "@/pages/payroll/employee-salary";
import TaxDeclarationsPage from "@/pages/payroll/tax-declarations";
import PayrollReportPage from "@/pages/payroll/payroll-report";
import PayslipsPage from "@/pages/payroll/payslips";
import GoalsPage from "@/pages/performance/goals";
import ReviewsPage from "@/pages/performance/reviews";
import JobsPage from "@/pages/recruitment/jobs";
import CandidatesPage from "@/pages/recruitment/candidates";
import InterviewsPage from "@/pages/recruitment/interviews";
import DocumentsPage from "@/pages/documents";
import ImportExportPage from "@/pages/import-export";
import EmailTemplatesPage from "@/pages/email-templates";
import AnalyticsPage from "@/pages/analytics";
import AnalyticsDetailedPage from "@/pages/analytics-detailed";
import CareersPage from "@/pages/careers";
import CareersSettingsPage from "@/pages/careers-settings";
import CareersPreviewPage from "@/pages/careers-preview";
import OffboardingPage from "@/pages/offboarding";
import CompanySettingsPage from "@/pages/settings";
import NotificationsPage from "@/pages/notifications";
import SettingsCompanyPage from "@/pages/settings/company";
import SettingsPayrollPage from "@/pages/settings/payroll";
import SettingsLeavePage from "@/pages/settings/leave";
import SettingsAttendancePage from "@/pages/settings/attendance";
import SettingsNotificationsPage from "@/pages/settings/notifications";
import SettingsBrandingPage from "@/pages/settings/branding";
import AuditLogPage from "@/pages/audit-log";
import AiSettingsPage from "@/pages/ai-settings";
import EmailLogsPage from "@/pages/email-logs";
import { ThemeToggle } from "@/components/theme-toggle";
import { NotificationBell } from "@/components/notification-bell";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Search } from "lucide-react";
import { useEffect, useCallback } from "react";

function CommandButton() {
  const handleClick = useCallback(() => {
    const event = new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true });
    document.dispatchEvent(event);
  }, []);
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleClick}
      className="hidden sm:flex items-center gap-2 h-8 px-3 text-xs border-[rgba(0,0,0,0.08)] bg-[rgba(10,110,250,0.03)] text-[#8A96A8] hover:text-[#0D1117] hover:bg-[rgba(10,110,250,0.06)] hover:border-[rgba(10,110,250,0.15)] transition-all duration-200 rounded-lg"
      data-testid="button-command-palette"
    >
      <Search className="w-3.5 h-3.5" />
      <span className="font-medium">Search…</span>
      <kbd className="ml-2 pointer-events-none inline-flex h-5 items-center gap-1 rounded-md border border-[rgba(0,0,0,0.06)] bg-white/80 px-1.5 font-mono text-[10px] font-medium text-[#8A96A8]">
        <span>⌘</span>K
      </kbd>
    </Button>
  );
}

function ProtectedLayout() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="space-y-3 w-64 text-center">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center mx-auto">
            <Skeleton className="w-5 h-5" />
          </div>
          <Skeleton className="h-6 w-32 mx-auto" />
          <Skeleton className="h-4 w-48 mx-auto" />
        </div>
      </div>
    );
  }

  if (!user) {
    return <Redirect to="/login" />;
  }

  return (
    <SidebarProvider
      style={
        {
          "--sidebar-width": "16rem",
          "--sidebar-width-icon": "3.25rem",
        } as React.CSSProperties
      }
    >
      <div className="flex h-screen w-full overflow-hidden" style={{ background: '#F0F4FA' }}>
        <AppSidebar />
        <div className="flex flex-col flex-1 min-w-0">
          <header
            className="flex items-center justify-between px-4 py-2.5 shrink-0 gap-2"
            style={{
              background: 'rgba(240,244,255,0.88)',
              backdropFilter: 'blur(16px)',
              WebkitBackdropFilter: 'blur(16px)',
              borderBottom: '1px solid rgba(10,80,180,0.06)',
            }}
          >
            <div className="flex items-center gap-2">
              <SidebarTrigger data-testid="button-sidebar-toggle" />
              <CommandButton />
            </div>
            <div className="flex items-center gap-1.5">
              <NotificationBell />
              <ThemeToggle />
            </div>
          </header>
          <main className="flex-1 overflow-y-auto scrollbar-thin" style={{ background: '#F0F4FA' }}>
            <Switch>
              <Route path="/">
                <Redirect to="/dashboard" />
              </Route>
              <Route path="/dashboard" component={Dashboard} />
              <Route path="/employees" component={EmployeeList} />
              <Route path="/employees/new" component={EmployeeNew} />
              <Route path="/employees/org-chart" component={OrgChartPage} />
              <Route path="/employees/:id/edit" component={EmployeeEdit} />
              <Route path="/employees/:id" component={EmployeeView} />
              <Route path="/departments" component={DepartmentsPage} />
              <Route path="/designations" component={DesignationsPage} />
              <Route path="/attendance" component={LiveAttendancePage} />
              <Route path="/attendance/report" component={AttendanceReportPage} />
              <Route path="/attendance/regularize" component={RegularizationPage} />
              <Route path="/leave" component={LeaveRequestsPage} />
              <Route path="/leave/request" component={LeaveRequestsPage} />
              <Route path="/leave/approvals" component={LeaveRequestsPage} />
              <Route path="/leave/calendar" component={LeaveRequestsPage} />
              <Route path="/leave/types" component={LeaveTypesPage} />
              <Route path="/leave/holidays" component={HolidaysPage} />
              <Route path="/leave/report" component={LeaveRequestsPage} />
              <Route path="/payroll" component={PayrollPage} />
              <Route path="/payroll/run/new" component={PayrollPage} />
              <Route path="/payroll/run/:id" component={RunDetailPage} />
              <Route path="/payroll/structures" component={SalaryStructurePage} />
              <Route path="/payroll/salary" component={SalaryStructurePage} />
              <Route path="/payroll/components" component={ComponentsPage} />
              <Route path="/payroll/employee-salary" component={EmployeeSalaryPage} />
              <Route path="/payroll/tax-declarations" component={TaxDeclarationsPage} />
              <Route path="/payroll/payslips" component={PayslipsPage} />
              <Route path="/payroll/report" component={PayrollReportPage} />
              <Route path="/performance" component={GoalsPage} />
              <Route path="/performance/goals" component={GoalsPage} />
              <Route path="/performance/reviews" component={ReviewsPage} />
              <Route path="/performance/calibration" component={ReviewsPage} />
              <Route path="/recruitment" component={JobsPage} />
              <Route path="/recruitment/jobs/new" component={JobsPage} />
              <Route path="/recruitment/jobs/:id" component={JobsPage} />
              <Route path="/recruitment/candidates" component={CandidatesPage} />
              <Route path="/recruitment/candidates/:id" component={CandidatesPage} />
              <Route path="/recruitment/interviews" component={InterviewsPage} />
              <Route path="/recruitment/offers" component={CandidatesPage} />
              <Route path="/import-export" component={ImportExportPage} />
              <Route path="/import-export/new" component={ImportExportPage} />
              <Route path="/import-export/templates" component={DocumentsPage} />
              <Route path="/documents" component={DocumentsPage} />
              <Route path="/analytics" component={AnalyticsPage} />
              <Route path="/analytics/headcount" component={AnalyticsDetailedPage} />
              <Route path="/analytics/attrition" component={AnalyticsDetailedPage} />
              <Route path="/analytics/payroll-trends" component={AnalyticsDetailedPage} />
              <Route path="/analytics/recruitment-funnel" component={AnalyticsDetailedPage} />
              <Route path="/offboarding" component={OffboardingPage} />
              <Route path="/settings" component={CompanySettingsPage} />
              <Route path="/settings/company" component={SettingsCompanyPage} />
              <Route path="/settings/payroll" component={SettingsPayrollPage} />
              <Route path="/settings/leave" component={SettingsLeavePage} />
              <Route path="/settings/attendance" component={SettingsAttendancePage} />
              <Route path="/settings/notifications" component={SettingsNotificationsPage} />
              <Route path="/settings/branding" component={SettingsBrandingPage} />
              <Route path="/settings/roles" component={CompanySettingsPage} />
              <Route path="/settings/permissions" component={CompanySettingsPage} />
              <Route path="/email-templates" component={EmailTemplatesPage} />
              <Route path="/email-logs" component={EmailLogsPage} />
              <Route path="/notifications" component={NotificationsPage} />
              <Route path="/audit" component={AuditLogPage} />
              <Route path="/ai-settings" component={AiSettingsPage} />
              <Route component={NotFound} />
            </Switch>
          </main>
        </div>
      </div>
      <CommandPalette />
    </SidebarProvider>
  );
}

function Router() {
  const hasToken = !!tokenStorage.getAccess();
  return (
    <Switch>
      <Route path="/login" component={LoginPage} />
      <Route path="/careers$" component={CareersPage} />
      <Route path="/careers/:id(\d+)$" component={CareersPage} />
      {hasToken && <Route path="/careers/settings" component={CareersSettingsPage} />}
      {hasToken && <Route path="/careers/preview" component={CareersPreviewPage} />}
      
      {/* Fallback route handles everything not matched above */}
      <Route>
        {hasToken ? <ProtectedLayout /> : <Redirect to="/login" />}
      </Route>
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
