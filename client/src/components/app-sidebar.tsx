import { Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import {
  LayoutDashboard, Users, Clock, CalendarOff, Wallet, TrendingUp,
  Briefcase, ArrowLeftRight, Settings, Shield, Bell, LogOut,
  ChevronDown, UserMinus, BarChart3, FileText, Building2, Sliders,
  UserCheck, ClipboardList, Target, UserPlus, Globe, Mail, Bot,
} from "lucide-react";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent,
  SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuButton,
  SidebarMenuItem, SidebarMenuSub, SidebarMenuSubButton, SidebarMenuSubItem,
} from "@/components/ui/sidebar";
import {
  Collapsible, CollapsibleContent, CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/use-auth";
import { useBadgeStore } from "@/stores/badge-store";
import { useEffect } from "react";
import { cn } from "@/lib/utils";

const ICON_MAP: Record<string, React.ElementType> = {
  LayoutDashboard, Users, Clock, CalendarOff, Wallet, TrendingUp,
  Briefcase, ArrowLeftRight, Settings, Shield, Bell, UserMinus,
  BarChart3, FileText, Building2, Sliders, UserCheck, ClipboardList,
  Target, UserPlus, Globe, Mail, Bot,
};

interface RouteChild {
  id: number;
  label: string;
  path: string;
  isVisibleInSidebar: boolean;
  orderIndex: number;
}

interface RouteItem {
  id: number;
  key: string;
  label: string;
  icon: string;
  path: string;
  module: string;
  orderIndex: number;
  badgeSource?: string;
  children: RouteChild[];
  canAccess: boolean;
}

interface RoutesResponse {
  routes: RouteItem[];
}

function NavItemDynamic({
  route,
  location,
  badge,
}: {
  route: RouteItem;
  location: string;
  badge?: number;
}) {
  const IconComp = ICON_MAP[route.icon] || LayoutDashboard;
  const visibleChildren = route.children
    .filter((c) => c.isVisibleInSidebar)
    .sort((a, b) => a.orderIndex - b.orderIndex);

  const isActive =
    location === route.path ||
    visibleChildren.some((c) => location.startsWith(c.path));

  if (visibleChildren.length > 0) {
    return (
      <Collapsible defaultOpen={isActive} className="group/collapsible mb-0.5 px-0">
        <SidebarMenuItem>
          <CollapsibleTrigger asChild>
            <SidebarMenuButton
              className={cn(
                "w-full h-9 px-3 flex items-center gap-2.5 rounded-lg transition-all duration-200",
                isActive
                  ? "bg-[rgba(10,110,250,0.08)] text-[#0A6EFA] font-semibold"
                  : "text-[#3D4F65] hover:bg-[rgba(10,110,250,0.04)] hover:text-[#0D1117]"
              )}
              isActive={isActive}
              data-testid={`nav-${route.key}`}
            >
              <IconComp className={cn(
                "w-[18px] h-[18px] shrink-0 transition-colors",
                isActive ? "text-[#0A6EFA]" : "text-[#8A96A8]"
              )} />
              <span className="flex-1 text-[13px] truncate whitespace-nowrap">{route.label}</span>
              {badge && badge > 0 ? (
                <Badge className="ml-auto h-[18px] min-w-[18px] px-1.5 text-[10px] leading-none bg-[#10B981] text-white border-0 rounded-full font-semibold">
                  {badge > 99 ? "99+" : badge}
                </Badge>
              ) : null}
              <ChevronDown className="w-3.5 h-3.5 shrink-0 ml-0.5 text-[#8A96A8] transition-transform group-data-[state=open]/collapsible:rotate-180" />
            </SidebarMenuButton>
          </CollapsibleTrigger>
          <CollapsibleContent className="pl-[30px] space-y-0.5 mt-0.5">
            <SidebarMenuSub className="m-0 p-0 border-none">
              {visibleChildren.map((child) => {
                const isChildActive = location === child.path;
                return (
                  <SidebarMenuSubItem key={child.id} className="p-0 m-0">
                    <SidebarMenuSubButton
                      asChild
                      isActive={isChildActive}
                      className={cn(
                        "h-8 p-0 m-0 gap-0 rounded-md transition-all duration-150",
                        isChildActive
                          ? "text-[#0A6EFA] font-semibold bg-[rgba(10,110,250,0.06)]"
                          : "text-[#8A96A8] hover:text-[#3D4F65] hover:bg-[rgba(10,110,250,0.03)]"
                      )}
                      data-testid={`nav-child-${child.id}`}
                    >
                      <Link href={child.path} className="flex items-center text-[12.5px] w-full">
                        <span className={cn(
                          "w-1 h-1 rounded-full mr-2 transition-colors",
                          isChildActive ? "bg-[#0A6EFA]" : "bg-[#C5CDD8]"
                        )} />
                        <span className="truncate whitespace-nowrap">{child.label}</span>
                      </Link>
                    </SidebarMenuSubButton>
                  </SidebarMenuSubItem>
                );
              })}
            </SidebarMenuSub>
          </CollapsibleContent>
        </SidebarMenuItem>
      </Collapsible>
    );
  }

  return (
    <div className="mb-0.5 pl-[5px]">
      <SidebarMenuItem>
        <SidebarMenuButton
          asChild
          isActive={isActive}
          className={cn(
            "w-full h-9 px-3 flex items-center gap-2.5 rounded-lg transition-all duration-200 group",
            isActive
              ? "bg-[rgba(10,110,250,0.08)] text-[#0A6EFA] font-semibold"
              : "text-[#3D4F65] hover:bg-[rgba(10,110,250,0.04)] hover:text-[#0D1117]"
          )}
          data-testid={`nav-${route.key}`}
        >
          <Link href={route.path}>
            <IconComp className={cn(
              "w-[18px] h-[18px] shrink-0 transition-colors",
              isActive ? "text-[#0A6EFA]" : "text-[#8A96A8] group-hover:text-[#3D4F65]"
            )} />
            <span className="flex-1 text-[13px] truncate whitespace-nowrap">{route.label}</span>
            {badge && badge > 0 ? (
              <Badge className="ml-auto h-[18px] min-w-[18px] px-1.5 text-[10px] leading-none bg-[#10B981] text-white border-0 rounded-full font-semibold">
                {badge > 99 ? "99+" : badge}
              </Badge>
            ) : null}
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </div>
  );
}

function SidebarSkeleton() {
  return (
    <div className="px-3 py-2 space-y-2">
      {[...Array(7)].map((_, i) => (
        <Skeleton key={i} className="h-8 w-full rounded-lg" />
      ))}
    </div>
  );
}

export function AppSidebar() {
  const [location] = useLocation();
  const { user, logout } = useAuth();
  const { badges, startPolling, stopPolling } = useBadgeStore();

  const { data, isLoading } = useQuery<RoutesResponse>({
    queryKey: ["/api/routes/my-routes"],
    staleTime: 5 * 60 * 1000,
  });

  useEffect(() => {
    startPolling();
    return () => stopPolling();
  }, [startPolling, stopPolling]);

  const routes = (data?.routes ?? []).sort((a, b) => a.orderIndex - b.orderIndex);

  const initials = user?.email
    ? user.email.slice(0, 2).toUpperCase()
    : "HR";

  const displayName = (user as any)?.fullName || user?.email || "User";

  return (
    <Sidebar
      className="border-r-0"
      style={{
        background: 'linear-gradient(180deg, #EDF3FF 0%, #E4ECFB 100%)',
      }}
    >
      <SidebarHeader className="px-4 py-4 border-b border-[rgba(10,80,180,0.08)]">
        <div className="flex items-center gap-2.5">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
            style={{
              background: 'linear-gradient(135deg, #0A6EFA, #2563EB)',
              boxShadow: '0 3px 10px rgba(10,110,250,0.30)',
            }}
          >
            <TrendingUp className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0">
            <p className="text-[14px] font-bold text-[#0D1117] leading-none tracking-[-0.02em]">
              HRNexus
            </p>
            <p className="text-[10px] text-[#8A96A8] mt-0.5 truncate font-medium">
              AI-Powered HR Platform
            </p>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent className="scrollbar-thin">
        <SidebarGroup className="p-0 pt-2">
          <SidebarGroupLabel className="pl-[18px] text-[10px] font-semibold text-[#7B8DA4] uppercase tracking-[0.08em] mb-1">
            Navigation
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {isLoading ? (
                <SidebarSkeleton />
              ) : (
                routes.map((route) => (
                  <NavItemDynamic
                    key={route.id}
                    route={route}
                    location={location}
                    badge={route.badgeSource ? badges[route.badgeSource] : undefined}
                  />
                ))
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-[rgba(10,80,180,0.08)] p-3">
        <Link href="/ai-settings">
          <div
            className={cn(
              "flex items-center gap-2.5 px-2.5 py-2 rounded-lg cursor-pointer mb-2 text-[12px] transition-all duration-200",
              location === "/ai-settings"
                ? "bg-[rgba(10,110,250,0.08)] text-[#0A6EFA] font-semibold"
                : "text-[#8A96A8] hover:text-[#0D1117] hover:bg-[rgba(10,110,250,0.04)]"
            )}
            data-testid="link-ai-settings"
          >
            <Bot className="w-4 h-4 shrink-0" />
            <span>AI Settings</span>
          </div>
        </Link>
        <div className="flex items-center gap-2.5 px-1">
          <Avatar className="w-8 h-8 shrink-0">
            <AvatarFallback
              className="text-[11px] font-bold"
              style={{
                background: 'linear-gradient(135deg, #EEF2FF, #DBEAFE)',
                color: '#0A6EFA',
              }}
            >
              {initials}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="text-[12px] font-semibold text-[#0D1117] truncate">{displayName}</p>
            <p className="text-[10px] text-[#8A96A8] truncate">{user?.email}</p>
          </div>
          <button
            onClick={() => logout()}
            className="text-[#8A96A8] hover:text-[#F0384A] transition-colors p-1.5 rounded-md hover:bg-[rgba(240,56,74,0.06)]"
            data-testid="button-logout"
            title="Logout"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
