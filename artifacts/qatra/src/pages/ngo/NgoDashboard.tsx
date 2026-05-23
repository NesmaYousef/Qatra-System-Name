import { useGetNgoDashboard, getGetNgoDashboardQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertTriangle, Map, Droplets, Building2 } from "lucide-react";
import { Shell } from "@/components/layout/Shell";
import { Badge } from "@/components/ui/badge";

export default function NgoDashboard() {
  const { data: dashboard, isLoading } = useGetNgoDashboard({ query: { queryKey: getGetNgoDashboardQueryKey() } });

  return (
    <Shell role="ngo">
      <div className="space-y-6">
        <h1 className="text-3xl font-bold tracking-tight">NGO Operations</h1>
        
        {isLoading ? (
          <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-4">
              <Skeleton className="h-32" />
              <Skeleton className="h-32" />
              <Skeleton className="h-32" />
              <Skeleton className="h-32" />
            </div>
            <Skeleton className="h-64" />
          </div>
        ) : dashboard ? (
          <>
            <div className="grid gap-4 md:grid-cols-4">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Tasks</CardTitle>
                  <Droplets className="h-4 w-4 text-blue-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{dashboard.taskStats.total}</div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Pending</CardTitle>
                  <Droplets className="h-4 w-4 text-amber-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{dashboard.taskStats.pending}</div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">In Progress</CardTitle>
                  <Droplets className="h-4 w-4 text-purple-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{dashboard.taskStats.inProgress}</div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Delivered</CardTitle>
                  <Droplets className="h-4 w-4 text-green-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{dashboard.taskStats.delivered}</div>
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              <Card className="col-span-2">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><AlertTriangle className="w-5 h-5 text-destructive" /> Critical Zones</CardTitle>
                  <CardDescription>Zones requiring immediate attention based on signals and last delivery</CardDescription>
                </CardHeader>
                <CardContent>
                  {dashboard.zones.length > 0 ? (
                    <div className="space-y-4">
                      {dashboard.zones.map(zone => (
                        <div key={zone.zoneId} className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors">
                          <div>
                            <p className="font-medium">{zone.zoneName}</p>
                            <p className="text-sm text-muted-foreground">Score: {zone.priorityScore.toFixed(1)} • {zone.signalCount} signals</p>
                          </div>
                          <Badge variant={zone.priorityScore > 70 ? "destructive" : "secondary"}>
                            {zone.daysSinceLastDelivery ? `${zone.daysSinceLastDelivery} days ago` : 'No delivery'}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center p-8 text-muted-foreground border border-dashed rounded-lg">
                      No zones configured yet.
                    </div>
                  )}
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><Building2 className="w-5 h-5 text-muted-foreground" /> Top Providers</CardTitle>
                  <CardDescription>Best performing service providers</CardDescription>
                </CardHeader>
                <CardContent>
                  {dashboard.topProviders && dashboard.topProviders.length > 0 ? (
                    <div className="space-y-4">
                      {dashboard.topProviders.map(provider => (
                        <div key={provider.providerId} className="flex flex-col gap-1 p-3 border rounded-md">
                          <span className="font-medium">{provider.companyName}</span>
                          <div className="flex justify-between text-sm text-muted-foreground">
                            <span>{provider.completionRate}% completion</span>
                            <span>{provider.onTimeRate}% on-time</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center p-8 text-muted-foreground">
                      No provider data available.
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </>
        ) : (
          <div>Failed to load dashboard</div>
        )}
      </div>
    </Shell>
  );
}
