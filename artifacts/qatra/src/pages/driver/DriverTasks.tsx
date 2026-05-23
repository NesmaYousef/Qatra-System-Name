import {
  useListDriverTasks,
  useAcceptDriverTask,
  useRejectDriverTask,
  getListDriverTasksQueryKey,
} from "@workspace/api-client-react";
import { Shell } from "@/components/layout/Shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { ClipboardList, Calendar, Droplets, CheckCircle, XCircle, ChevronRight } from "lucide-react";

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700",
  invitation_pending: "bg-blue-100 text-blue-700",
  in_progress: "bg-purple-100 text-purple-700",
  delivered: "bg-green-100 text-green-700",
  rejected: "bg-gray-100 text-gray-600",
};

export default function DriverTasks() {
  const queryClient = useQueryClient();
  const { data: tasks, isLoading } = useListDriverTasks(undefined, { query: { queryKey: getListDriverTasksQueryKey() } });
  const accept = useAcceptDriverTask();
  const rejectTask = useRejectDriverTask();

  function handleAccept(taskId: string) {
    accept.mutate({ taskId }, {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getListDriverTasksQueryKey() }),
    });
  }

  function handleReject(taskId: string) {
    rejectTask.mutate({ taskId }, {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getListDriverTasksQueryKey() }),
    });
  }

  const activeTasks = (tasks ?? []).filter(t => t.status === "in_progress");
  const invitations = (tasks ?? []).filter(t => t.status === "invitation_pending");
  const pendingTasks = (tasks ?? []).filter(t => t.status === "pending");
  const history = (tasks ?? []).filter(t => t.status === "delivered" || t.status === "rejected");

  function TaskCard({ task, showActions }: { task: any; showActions?: boolean }) {
    return (
      <Card data-testid="task-card" className={`border-l-4 ${task.status === "in_progress" ? "border-l-purple-500" : task.status === "invitation_pending" ? "border-l-blue-500" : task.status === "delivered" ? "border-l-green-500" : "border-l-gray-300"}`}>
        <CardContent className="pt-4 flex items-start justify-between gap-3">
          <div className="space-y-1 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold">{task.zoneName ?? "Zone"}</span>
              <Badge variant="outline" className="text-xs">{task.taskType}</Badge>
              <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_COLORS[task.status] ?? ""}`}>{task.status}</span>
            </div>
            <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
              {task.quantityLiters && <span className="flex items-center gap-1"><Droplets className="h-3.5 w-3.5" />{task.quantityLiters} L</span>}
              {task.scheduledAt && <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" />{new Date(task.scheduledAt).toLocaleDateString()}</span>}
              {task.providerName && <span>{task.providerName}</span>}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {showActions && task.status === "invitation_pending" && (
              <>
                <Button size="sm" onClick={() => handleAccept(task.id)} disabled={accept.isPending} data-testid={`accept-btn-${task.id}`}>
                  <CheckCircle className="h-4 w-4 mr-1" />Accept
                </Button>
                <Button size="sm" variant="destructive" onClick={() => handleReject(task.id)} disabled={rejectTask.isPending} data-testid={`reject-btn-${task.id}`}>
                  <XCircle className="h-4 w-4 mr-1" />Reject
                </Button>
              </>
            )}
            {(task.status === "in_progress" || task.status === "pending") && (
              <Link href={`/driver/tasks/${task.id}`} data-testid={`task-detail-link-${task.id}`}>
                <Button size="sm" variant="outline"><ChevronRight className="h-4 w-4" /></Button>
              </Link>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (isLoading) {
    return (
      <Shell role="driver">
        <div className="space-y-3">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24" />)}</div>
      </Shell>
    );
  }

  return (
    <Shell role="driver">
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-tight">My Tasks</h1>

        {activeTasks.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-base font-semibold text-purple-700">Active</h2>
            {activeTasks.map(t => <TaskCard key={t.id} task={t} />)}
          </div>
        )}

        {invitations.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-base font-semibold text-blue-700">Invitations</h2>
            {invitations.map(t => <TaskCard key={t.id} task={t} showActions />)}
          </div>
        )}

        {pendingTasks.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-base font-semibold">Pending</h2>
            {pendingTasks.map(t => <TaskCard key={t.id} task={t} />)}
          </div>
        )}

        {history.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-base font-semibold text-muted-foreground">History</h2>
            {history.map(t => <TaskCard key={t.id} task={t} />)}
          </div>
        )}

        {!tasks?.length && (
          <div className="text-center py-20 text-muted-foreground">
            <ClipboardList className="mx-auto h-10 w-10 mb-3 opacity-40" />
            <p>No tasks assigned yet</p>
          </div>
        )}
      </div>
    </Shell>
  );
}
