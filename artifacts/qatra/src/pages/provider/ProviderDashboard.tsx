import {
  useGetHumanitarianDashboard,
  useGetCommercialDashboard,
  getGetHumanitarianDashboardQueryKey,
  getGetCommercialDashboardQueryKey,
} from "@workspace/api-client-react";
import type { CommercialDashboardTopSubscriptionPlansItem } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Shell } from "@/components/layout/Shell";
import { Truck, MapPin, Package, DollarSign, ShoppingCart, Users, Activity, Clock, CheckCircle } from "lucide-react";
import { useState, useEffect } from "react";

type Mode = "humanitarian" | "commercial" | "both";

const SESSION_KEY = "provider_dashboard_mode";

function useDashboardMode() {
  const [mode, setMode] = useState<Mode>(() => {
    try {
      const stored = sessionStorage.getItem(SESSION_KEY);
      if (stored === "humanitarian" || stored === "commercial" || stored === "both") return stored;
    } catch {}
    return "humanitarian";
  });

  function changeMode(next: Mode) {
    setMode(next);
    try { sessionStorage.setItem(SESSION_KEY, next); } catch {}
  }

  return [mode, changeMode] as const;
}

export default function ProviderDashboard() {
  const [mode, setMode] = useDashboardMode();

  const { data: humanitarian, isLoading: humLoading } = useGetHumanitarianDashboard({
    query: { queryKey: getGetHumanitarianDashboardQueryKey() },
  });
  const { data: commercial, isLoading: comLoading } = useGetCommercialDashboard({
    query: { queryKey: getGetCommercialDashboardQueryKey() },
  });

  const isLoading = (mode === "humanitarian" && humLoading) ||
    (mode === "commercial" && comLoading) ||
    (mode === "both" && (humLoading || comLoading));

  const TOGGLE_MODES: { key: Mode; label: string; testId: string }[] = [
    { key: "humanitarian", label: "Humanitarian", testId: "mode-humanitarian" },
    { key: "commercial", label: "Commercial", testId: "mode-commercial" },
    { key: "both", label: "Both", testId: "mode-both" },
  ];

  return (
    <Shell role="provider">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold tracking-tight">Operations Dashboard</h1>
        </div>

        {/* Mode toggle */}
        <div className="inline-flex rounded-lg border bg-muted p-1 gap-1">
          {TOGGLE_MODES.map(({ key, label, testId }) => (
            <button
              key={key}
              data-testid={testId}
              onClick={() => setMode(key)}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
                mode === key
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="grid gap-4 md:grid-cols-3">
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
          </div>
        ) : (
          <div className="space-y-8">
            {/* Humanitarian section */}
            {(mode === "humanitarian" || mode === "both") && humanitarian && (
              <div className="space-y-3">
                {mode === "both" && (
                  <h2 className="text-base font-semibold text-muted-foreground uppercase tracking-wide">Humanitarian</h2>
                )}
                <div className="grid gap-4 md:grid-cols-3">
                  <Card className="border-l-4 border-l-amber-400">
                    <CardContent className="pt-5">
                      <div className="flex items-center gap-2 mb-1">
                        <Package className="h-4 w-4 text-amber-500" />
                        <span className="text-sm text-muted-foreground">Tasks Delivered</span>
                      </div>
                      <div className="text-3xl font-bold">
                        {humanitarian.taskStats.delivered}
                        <span className="text-base font-normal text-muted-foreground"> / {humanitarian.taskStats.total}</span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">{humanitarian.taskStats.inProgress} in progress</p>
                    </CardContent>
                  </Card>

                  <Card className="border-l-4 border-l-blue-500">
                    <CardContent className="pt-5">
                      <div className="flex items-center gap-2 mb-1">
                        <Truck className="h-4 w-4 text-blue-500" />
                        <span className="text-sm text-muted-foreground">Driver Utilization</span>
                      </div>
                      <div className="text-3xl font-bold">
                        {humanitarian.driverStats.active}
                        <span className="text-base font-normal text-muted-foreground"> / {humanitarian.driverStats.total}</span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">{humanitarian.driverStats.idle} idle</p>
                    </CardContent>
                  </Card>

                  <Card className="border-l-4 border-l-purple-500">
                    <CardContent className="pt-5">
                      <div className="flex items-center gap-2 mb-1">
                        <MapPin className="h-4 w-4 text-purple-500" />
                        <span className="text-sm text-muted-foreground">Zones Covered</span>
                      </div>
                      <div className="text-3xl font-bold">{humanitarian.zoneStats.covered}</div>
                      <p className="text-xs text-muted-foreground mt-1">{humanitarian.zoneStats.highPriority} high priority</p>
                    </CardContent>
                  </Card>

                  <Card className="border-l-4 border-l-green-500">
                    <CardContent className="pt-5">
                      <div className="flex items-center gap-2 mb-1">
                        <CheckCircle className="h-4 w-4 text-green-500" />
                        <span className="text-sm text-muted-foreground">Pending</span>
                      </div>
                      <div className="text-3xl font-bold">{humanitarian.taskStats.pending}</div>
                      <p className="text-xs text-muted-foreground mt-1">awaiting acknowledgement</p>
                    </CardContent>
                  </Card>

                  <Card className="border-l-4 border-l-indigo-500">
                    <CardContent className="pt-5">
                      <div className="flex items-center gap-2 mb-1">
                        <Activity className="h-4 w-4 text-indigo-500" />
                        <span className="text-sm text-muted-foreground">Total Drivers</span>
                      </div>
                      <div className="text-3xl font-bold">{humanitarian.driverStats.total}</div>
                      <p className="text-xs text-muted-foreground mt-1">in your fleet</p>
                    </CardContent>
                  </Card>
                </div>
              </div>
            )}

            {/* Commercial section */}
            {(mode === "commercial" || mode === "both") && commercial && (
              <div className="space-y-3">
                {mode === "both" && (
                  <h2 className="text-base font-semibold text-muted-foreground uppercase tracking-wide">Commercial</h2>
                )}
                <div className="grid gap-4 md:grid-cols-3">
                  <Card className="border-l-4 border-l-emerald-500">
                    <CardContent className="pt-5">
                      <div className="flex items-center gap-2 mb-1">
                        <DollarSign className="h-4 w-4 text-emerald-600" />
                        <span className="text-sm text-muted-foreground">Revenue</span>
                      </div>
                      <div className="text-3xl font-bold">${(commercial.revenueTotal ?? 0).toLocaleString()}</div>
                      <p className="text-xs text-muted-foreground mt-1">
                        ${(commercial.pendingDisbursement ?? 0).toLocaleString()} pending disbursement
                      </p>
                    </CardContent>
                  </Card>

                  <Card className="border-l-4 border-l-blue-500">
                    <CardContent className="pt-5">
                      <div className="flex items-center gap-2 mb-1">
                        <ShoppingCart className="h-4 w-4 text-blue-500" />
                        <span className="text-sm text-muted-foreground">Orders</span>
                      </div>
                      <div className="text-3xl font-bold">{commercial.ordersThisMonth ?? 0}</div>
                      <p className="text-xs text-muted-foreground mt-1">this month</p>
                    </CardContent>
                  </Card>

                  <Card className="border-l-4 border-l-purple-500">
                    <CardContent className="pt-5">
                      <div className="flex items-center gap-2 mb-1">
                        <Users className="h-4 w-4 text-purple-500" />
                        <span className="text-sm text-muted-foreground">Active Subscriptions</span>
                      </div>
                      <div className="text-3xl font-bold">{commercial.activeSubscriptions ?? 0}</div>
                      <p className="text-xs text-muted-foreground mt-1">recurring customers</p>
                    </CardContent>
                  </Card>

                  <Card className="border-l-4 border-l-amber-400">
                    <CardContent className="pt-5">
                      <div className="flex items-center gap-2 mb-1">
                        <Clock className="h-4 w-4 text-amber-500" />
                        <span className="text-sm text-muted-foreground">Platform Fee</span>
                      </div>
                      <div className="text-3xl font-bold">${(commercial.platformFeeTotal ?? 0).toLocaleString()}</div>
                      <p className="text-xs text-muted-foreground mt-1">5% of revenue</p>
                    </CardContent>
                  </Card>

                  {commercial.topSubscriptionPlans && commercial.topSubscriptionPlans.length > 0 && (
                    <Card className="border-l-4 border-l-rose-400 md:col-span-2">
                      <CardContent className="pt-5">
                        <div className="flex items-center gap-2 mb-3">
                          <Users className="h-4 w-4 text-rose-500" />
                          <span className="text-sm font-medium">Top Subscription Plans</span>
                        </div>
                        <div className="space-y-1.5">
                          {commercial.topSubscriptionPlans.map((plan: CommercialDashboardTopSubscriptionPlansItem) => (
                            <div key={plan.planName} className="flex items-center justify-between text-sm">
                              <span className="text-muted-foreground">{plan.planName}</span>
                              <span className="font-semibold">{plan.subscriberCount} subscribers</span>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </div>
              </div>
            )}

            {!humanitarian && !commercial && (
              <div className="text-center py-16 text-muted-foreground">
                <p>No data available</p>
              </div>
            )}
          </div>
        )}
      </div>
    </Shell>
  );
}
