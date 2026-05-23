import { useGetDistributionTask, getGetDistributionTaskQueryKey } from "@workspace/api-client-react";
import { Shell } from "@/components/layout/Shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocation, useParams } from "wouter";
import { ArrowLeft, Calendar, Droplets, Users } from "lucide-react";

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700",
  in_progress: "bg-blue-100 text-blue-700",
  delivered: "bg-green-100 text-green-700",
  cancelled: "bg-gray-100 text-gray-600",
};

export default function NgoTaskDetail() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const { data: task, isLoading } = useGetDistributionTask(id, { query: { enabled: !!id, queryKey: getGetDistributionTaskQueryKey(id) } });

  return (
    <Shell role="ngo">
      <div className="space-y-6 max-w-2xl">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => setLocation("/ngo/tasks")} data-testid="back-btn">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <h1 className="text-2xl font-bold tracking-tight">Task Detail</h1>
        </div>

        {isLoading ? (
          <div className="space-y-4"><Skeleton className="h-48" /></div>
        ) : task ? (
          <div className="space-y-4">
            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">{task.zoneName ?? "Zone"}</CardTitle>
                  <span className={`text-xs font-medium px-2 py-1 rounded-full ${STATUS_COLORS[task.status] ?? ""}`}>{task.status}</span>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div className="flex items-center gap-2">
                    <Droplets className="h-4 w-4 text-blue-500" />
                    <span>{Number(task.quantityLiters).toLocaleString()} liters</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <span>{new Date(task.scheduledAt).toLocaleString()}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-muted-foreground" />
                    <span>{task.assignedProviderIds?.length ?? 0} providers assigned</span>
                  </div>
                </div>
                {task.notes && (
                  <div className="text-sm bg-muted/50 rounded-md p-3">
                    <p className="text-muted-foreground">{task.notes}</p>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="text-base">Delivery Progress</CardTitle></CardHeader>
              <CardContent>
                <div className="flex items-center gap-4">
                  <div className="text-3xl font-bold">{task.deliveredCount ?? 0}</div>
                  <div className="text-muted-foreground">/ {task.totalCount ?? 0} deliveries completed</div>
                </div>
                <div className="mt-3 bg-muted rounded-full h-2">
                  <div
                    className="bg-green-500 h-2 rounded-full transition-all"
                    style={{ width: `${task.totalCount ? ((task.deliveredCount ?? 0) / task.totalCount) * 100 : 0}%` }}
                  />
                </div>
              </CardContent>
            </Card>
          </div>
        ) : (
          <p className="text-muted-foreground">Task not found</p>
        )}
      </div>
    </Shell>
  );
}
