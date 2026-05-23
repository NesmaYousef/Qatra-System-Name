import { useGetDriverDashboard, getGetDriverDashboardQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Shell } from "@/components/layout/Shell";
import { Navigation, Clock, CheckCircle, Package } from "lucide-react";
import { Link } from "wouter";

export default function DriverDashboard() {
  const { data: dashboard, isLoading } = useGetDriverDashboard({ query: { queryKey: getGetDriverDashboardQueryKey() } });

  return (
    <Shell role="driver">
      <div className="space-y-6">
        <h1 className="text-3xl font-bold tracking-tight">Driver Dashboard</h1>
        
        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-48" />
            <div className="grid gap-4 md:grid-cols-2">
              <Skeleton className="h-32" />
              <Skeleton className="h-32" />
            </div>
          </div>
        ) : dashboard ? (
          <div className="grid gap-6">
            <Card className="border-l-4 border-l-primary">
              <CardHeader>
                <CardTitle>Current Task</CardTitle>
                <CardDescription>Your currently assigned route</CardDescription>
              </CardHeader>
              <CardContent>
                {dashboard.activeTask ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xl font-bold">{dashboard.activeTask.zoneName || "Unknown Zone"}</p>
                        <p className="text-muted-foreground text-sm flex items-center gap-1 mt-1">
                          <Package className="w-4 h-4" /> {dashboard.activeTask.quantityLiters}L • {dashboard.activeTask.taskType}
                        </p>
                      </div>
                      <Button asChild size="lg">
                        <Link href={`/driver/tasks/${dashboard.activeTask.id}`}>
                          <Navigation className="mr-2 h-4 w-4" /> View Route
                        </Link>
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-6 text-muted-foreground border-2 border-dashed rounded-lg">
                    <p>No active tasks right now.</p>
                    <Button variant="link" asChild className="mt-2">
                      <Link href="/driver/tasks">Check invitations</Link>
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Completed Today</CardTitle>
                  <CheckCircle className="h-4 w-4 text-green-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold">{dashboard.completedToday}</div>
                  <p className="text-xs text-muted-foreground mt-1">Total completed: {dashboard.completedTotal}</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">On-time Rate</CardTitle>
                  <Clock className="h-4 w-4 text-blue-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold">{dashboard.onTimeRate}%</div>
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
