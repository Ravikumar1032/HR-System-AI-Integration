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
      <Collapsible defaultOpen={isActive} className="group/collapsible">
        <SidebarMenuItem>
          <CollapsibleTrigger asChild>
            <SidebarMenuButton
              className="w-full"
              isActive={isActive}
              data-testid={`nav-${route.key}`}
            >
              <IconComp className="w-4 h-4 shrink-0" />
              <span className="flex-1">{route.label}</span>
              {badge && badge > 0 ? (
                <Badge className="ml-auto h-4 min-w-[16px] px-1 text-[10px] leading-none bg-primary text-primary-foreground">
                  {badge > 99 ? "99+" : badge}
                </Badge>
              ) : null}
              <ChevronDown className="w-3.5 h-3.5 shrink-0 ml-1 transition-transform group-data-[state=open]/collapsible:rotate-180" />
            </SidebarMenuButton>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <SidebarMenuSub>
              {visibleChildren.map((child) => (
                <SidebarMenuSubItem key={child.id}>
                  <SidebarMenuSubButton
                    asChild
                    isActive={location === child.path}
                    data-testid={`nav-child-${child.id}`}
                  >
                    <Link href={child.path}>{child.label}</Link>
                  </SidebarMenuSubButton>
                </SidebarMenuSubItem>
              ))}
            </SidebarMenuSub>
          </CollapsibleContent>
        </SidebarMenuItem>
      </Collapsible>
    );
  }

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        asChild
        isActive={isActive}
        data-testid={`nav-${route.key}`}
      >
        <Link href={route.path}>
          <IconComp className="w-4 h-4 shrink-0" />
          <span className="flex-1">{route.label}</span>
          {badge && badge > 0 ? (
            <Badge className="ml-auto h-4 min-w-[16px] px-1 text-[10px] leading-none bg-primary text-primary-foreground">
              {badge > 99 ? "99+" : badge}
            </Badge>
          ) : null}
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

function SidebarSkeleton() {
  return (
    <div className="px-3 py-2 space-y-1.5">
      {[...Array(7)].map((_, i) => (
        <Skeleton key={i} className="h-8 w-full rounded-md" />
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
    <Sidebar>
      <SidebarHeader className="px-4 py-3.5 border-b border-sidebar-border">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-sidebar-primary flex items-center justify-center shrink-0">
            <TrendingUp className="w-4 h-4 text-sidebar-primary-foreground" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-sidebar-foreground leading-none">HRNexus</p>
            <p className="text-[10px] text-sidebar-foreground/50 mt-0.5 truncate">AI-Powered HR Platform</p>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent className="scrollbar-thin">
        <SidebarGroup>
          <SidebarGroupLabel>Navigation</SidebarGroupLabel>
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

      <SidebarFooter className="border-t border-sidebar-border p-3">
        <Link href="/ai-settings">
          <div className={`flex items-center gap-2.5 px-2 py-1.5 rounded-md cursor-pointer mb-2 text-xs transition-colors ${location === "/ai-settings" ? "bg-sidebar-accent text-sidebar-foreground" : "text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent/50"}`} data-testid="link-ai-settings">
            <Bot className="w-3.5 h-3.5 shrink-0" />
            <span>AI Settings</span>
          </div>
        </Link>
        <div className="flex items-center gap-2.5">
          <Avatar className="w-8 h-8 shrink-0">
            <AvatarFallback className="bg-sidebar-primary text-sidebar-primary-foreground text-xs font-bold">
              {initials}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-sidebar-foreground truncate">{displayName}</p>
            <p className="text-[10px] text-sidebar-foreground/50 truncate">{user?.email}</p>
          </div>
          <button
            onClick={() => logout()}
            className="text-sidebar-foreground/50 hover:text-sidebar-foreground transition-colors p-1.5 rounded-md hover:bg-sidebar-accent"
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
