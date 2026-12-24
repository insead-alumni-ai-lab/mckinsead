import { useConvexAuth, useQuery } from "convex/react";
import { useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useLanguage } from "@/i18n";
import { safeNextPath, withNext } from "@/lib/returnPath";
import { api } from "../../convex/_generated/api";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarProvider,
} from "./ui/sidebar";
import { Skeleton } from "./ui/skeleton";

function AppSkeleton() {
  const { t } = useLanguage();
  return (
    <SidebarProvider>
      <span className="sr-only" role="status">
        {t("common.loading")}
      </span>
      <Sidebar>
        <SidebarHeader className="border-b border-sidebar-border">
          <div className="flex items-center gap-2.5 px-2 py-1">
            <Skeleton className="size-8 rounded-lg" />
            <Skeleton className="h-5 w-16" />
          </div>
        </SidebarHeader>
        <SidebarContent>
          <div className="p-2">
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuSkeleton showIcon />
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuSkeleton showIcon />
              </SidebarMenuItem>
            </SidebarMenu>
          </div>
        </SidebarContent>
        <SidebarFooter className="border-t border-sidebar-border">
          <div className="flex items-center gap-3 p-2">
            <Skeleton className="size-8 rounded-full" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-3 w-32" />
            </div>
          </div>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset>
        <header className="flex h-14 items-center gap-2 border-b px-4">
          <Skeleton className="size-7 rounded-md" />
          <div className="flex-1" />
        </header>
        <main className="flex-1 p-4 lg:p-6 space-y-6">
          <Skeleton className="h-8 w-48" />
          <div className="grid gap-4 md:grid-cols-3">
            <Skeleton className="h-32 rounded-lg" />
            <Skeleton className="h-32 rounded-lg" />
            <Skeleton className="h-32 rounded-lg" />
          </div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}

export function ProtectedRoute() {
  const { t } = useLanguage();
  const { isAuthenticated, isLoading } = useConvexAuth();
  const location = useLocation();
  const [timedOut, setTimedOut] = useState(false);
  const profile = useQuery(
    api.subscriptions.profile,
    isAuthenticated ? {} : "skip",
  );

  const bootLoading = isLoading || (isAuthenticated && profile === undefined);
  useEffect(() => {
    if (!bootLoading) {
      setTimedOut(false);
      return;
    }
    const timer = setTimeout(() => setTimedOut(true), 12000);
    return () => clearTimeout(timer);
  }, [bootLoading]);

  if (bootLoading) {
    if (timedOut) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
          <p className="max-w-md text-sm text-muted-foreground">
            {t("common.loadingTimeout")}
          </p>
          <button
            type="button"
            className="rounded-lg bg-primary px-4 py-2 text-primary-foreground"
            onClick={() => window.location.reload()}
          >
            {t("common.reload")}
          </button>
        </div>
      );
    }
    return <AppSkeleton />;
  }

  if (!isAuthenticated) {
    const next = safeNextPath(location.pathname + location.search);
    return <Navigate to={withNext("/login", next)} replace />;
  }

  // Redirect to onboarding if not completed (but don't redirect if already there)
  const isOnboardingRoute = location.pathname === "/onboarding";
  if (!profile?.onboardingComplete && !isOnboardingRoute) {
    const next = safeNextPath(location.pathname + location.search);
    return <Navigate to={withNext("/onboarding", next)} replace />;
  }

  return <Outlet />;
}
