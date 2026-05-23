import {
  useListDriverTasks,
  useStartDriverTask,
  useSubmitDeliveryProof,
  getListDriverTasksQueryKey,
  getGetDriverDashboardQueryKey,
} from "@workspace/api-client-react";
import { Shell } from "@/components/layout/Shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ProofCapture } from "@/components/driver/ProofCapture";
import { useGpsStreaming } from "@/hooks/useGpsStreaming";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { enqueue } from "@/lib/offline-queue";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation, useParams } from "wouter";
import { ArrowLeft, Play, MapPin, Droplets, Calendar, Camera, WifiOff, Navigation } from "lucide-react";

export default function DriverTaskDetail() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const isOnline = useOnlineStatus();

  const { data: tasks, isLoading } = useListDriverTasks(undefined, {
    query: { queryKey: getListDriverTasksQueryKey() },
  });
  const task = tasks?.find(t => t.id === id);

  const isActive = task?.status === "in_progress";
  useGpsStreaming(id ?? null, isActive);

  const startTask = useStartDriverTask();
  const submitProof = useSubmitDeliveryProof();

  function handleStart() {
    startTask.mutate({ taskId: id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListDriverTasksQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDriverDashboardQueryKey() });
      },
    });
  }

  async function handleProofSubmit(data: { photoUrl: string; signatureUrl?: string; notes?: string }) {
    if (!isOnline) {
      await enqueue("proof", { taskId: id, ...data });
      queryClient.invalidateQueries({ queryKey: getListDriverTasksQueryKey() });
      setLocation("/driver/tasks");
      return;
    }
    submitProof.mutate(
      { taskId: id, data },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListDriverTasksQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetDriverDashboardQueryKey() });
          setLocation("/driver/tasks");
        },
      },
    );
  }

  if (isLoading) {
    return (
      <Shell role="driver">
        <div className="space-y-4 max-w-xl">
          <Skeleton className="h-48" />
          <Skeleton className="h-36" />
        </div>
      </Shell>
    );
  }

  if (!task) {
    return (
      <Shell role="driver">
        <div className="max-w-xl">
          <Button variant="ghost" size="sm" onClick={() => setLocation("/driver/tasks")} className="mb-4">
            <ArrowLeft className="h-4 w-4 mr-1" />Back
          </Button>
          <p className="text-muted-foreground">Task not found</p>
        </div>
      </Shell>
    );
  }

  const statusColor: Record<string, string> = {
    pending: "border-l-amber-400",
    in_progress: "border-l-purple-500",
    delivered: "border-l-green-500",
  };

  return (
    <Shell role="driver">
      <div className="space-y-6 max-w-xl">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => setLocation("/driver/tasks")} data-testid="back-btn">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Task Detail</h1>
            {!isOnline && (
              <p className="text-xs text-amber-600 flex items-center gap-1 mt-0.5">
                <WifiOff className="h-3 w-3" />Offline — changes will sync when reconnected
              </p>
            )}
          </div>
        </div>

        <Card className={`border-l-4 ${statusColor[task.status] ?? "border-l-gray-300"}`}>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">{task.zoneName ?? "Zone"}</CardTitle>
              <Badge
                variant={task.status === "in_progress" ? "secondary" : "default"}
                className={task.status === "in_progress" ? "bg-purple-100 text-purple-700" : ""}
              >
                {task.status.replace("_", " ")}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
              <Badge variant="outline" className="text-xs">{task.taskType}</Badge>
              {task.quantityLiters != null && (
                <span className="flex items-center gap-1">
                  <Droplets className="h-3.5 w-3.5" />{task.quantityLiters} L
                </span>
              )}
              {task.scheduledAt && (
                <span className="flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" />{new Date(task.scheduledAt).toLocaleString()}
                </span>
              )}
              {task.providerName && (
                <span className="flex items-center gap-1">
                  <Navigation className="h-3.5 w-3.5" />{task.providerName}
                </span>
              )}
            </div>

            {task.routeData && (
              <div className="bg-muted/50 rounded-lg p-3 text-sm">
                <div className="flex items-center gap-2 mb-2 font-medium">
                  <MapPin className="h-4 w-4 text-primary" />Route
                </div>
                <div className="space-y-1">
                  {(task.routeData as { stops?: { name: string; priority?: number }[] }).stops?.map((stop, i) => (
                    <div key={i} className="flex items-center gap-2 text-xs">
                      <span className="h-5 w-5 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold shrink-0">{i + 1}</span>
                      <span>{stop.name}</span>
                      {stop.priority != null && <span className="text-muted-foreground ml-auto">Priority {stop.priority}</span>}
                    </div>
                  )) ?? (
                    <pre className="text-xs text-muted-foreground whitespace-pre-wrap overflow-auto">
                      {JSON.stringify(task.routeData, null, 2)}
                    </pre>
                  )}
                </div>
              </div>
            )}

            {task.status === "pending" && (
              <Button
                onClick={handleStart}
                disabled={startTask.isPending}
                className="w-full mt-2"
                data-testid="start-task-btn"
              >
                <Play className="h-4 w-4 mr-2" />
                {startTask.isPending ? "Starting…" : "Start Task"}
              </Button>
            )}

            {task.status === "in_progress" && (
              <div className="flex items-center gap-2 text-xs text-purple-600 bg-purple-50 rounded-lg px-3 py-2">
                <span className="h-2 w-2 rounded-full bg-purple-500 animate-pulse" />
                GPS tracking active · broadcasting every 10 s
              </div>
            )}
          </CardContent>
        </Card>

        {task.status === "in_progress" && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Camera className="h-4 w-4" />Submit Delivery Proof
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ProofCapture
                onSubmit={handleProofSubmit}
                isSubmitting={submitProof.isPending}
              />
              {!isOnline && (
                <p className="text-xs text-amber-600 flex items-center gap-1 mt-3">
                  <WifiOff className="h-3 w-3" />Proof will be queued and uploaded on reconnect
                </p>
              )}
            </CardContent>
          </Card>
        )}

        {task.status === "delivered" && (
          <Card className="border-green-200 bg-green-50">
            <CardContent className="pt-4 text-center text-green-700 text-sm font-medium">
              ✓ Delivery proof submitted — task complete
            </CardContent>
          </Card>
        )}
      </div>
    </Shell>
  );
}
