import { useGetHumanitarianDashboard, getGetHumanitarianDashboardQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Shell } from "@/components/layout/Shell";
import { Truck, MapPin, CheckCircle, Package } from "lucide-react";

export default function ProviderDashboard() {
  const { data: dashboard, isLoading } = useGetHumanitarianDashboard({ query: { queryKey: getGetHumanitarianDashboardQueryKey() } });

  return (
    <Shell role="provider">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold tracking-tight">Humanitarian Operations</h1>
        </div>
        
        {isLoading ? (
          <div className="grid gap-4 md:grid-cols-3">
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
          </div>
        ) : dashboard ? (
          <div className="grid gap-6">
            <div className="grid gap-4 md:grid-cols-3">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Tasks Delivered</CardTitle>
                  <Package className="h-4 w-4 text-green-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{dashboard.taskStats.delivered} / {dashboard.taskStats.total}</div>
                  <p className="text-xs text-muted-foreground mt-1">{dashboard.taskStats.inProgress} in progress</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Driver Utilization</CardTitle>
                  <Truck className="h-4 w-4 text-blue-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{dashboard.driverStats.active} / {dashboard.driverStats.total}</div>
                  <p className="text-xs text-muted-foreground mt-1">{dashboard.driverStats.idle} idle</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Zones Covered</CardTitle>
                  <MapPin className="h-4 w-4 text-purple-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{dashboard.zoneStats.covered}</div>
                  <p className="text-xs text-muted-foreground mt-1">{dashboard.zoneStats.highPriority} high priority</p>
                </CardContent>
              </Card>
            </div>
          </div>
        ) : (
          <div>Failed to load dashboard</div>
        )}
      </div>
    </Shell>
  );
}
