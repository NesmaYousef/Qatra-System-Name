import {
  useGetHumanitarianDashboard,
  useListProviderNgoTasks,
  useAcknowledgeNgoTask,
  useAssignDriverToTask,
  useInviteIndependentDriver,
  useListProviderDrivers,
  getGetHumanitarianDashboardQueryKey,
  getListProviderNgoTasksQueryKey,
  getListProviderDriversQueryKey,
} from "@workspace/api-client-react";
import { Shell } from "@/components/layout/Shell";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useQueryClient } from "@tanstack/react-query";
import { Activity, Truck, CheckCircle, Clock, Droplets, Calendar, UserPlus } from "lucide-react";
import { useState } from "react";

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700 border-amber-200",
  acknowledged: "bg-blue-100 text-blue-700 border-blue-200",
  in_progress: "bg-purple-100 text-purple-700 border-purple-200",
  delivered: "bg-green-100 text-green-700 border-green-200",
};

type ActionMode = "assign" | "invite" | null;

export default function ProviderHumanitarian() {
  const queryClient = useQueryClient();
  const { data: dashboard, isLoading: dashLoading } = useGetHumanitarianDashboard({ query: { queryKey: getGetHumanitarianDashboardQueryKey() } });
  const { data: tasks, isLoading: tasksLoading } = useListProviderNgoTasks(undefined, { query: { queryKey: getListProviderNgoTasksQueryKey() } });
  const { data: drivers } = useListProviderDrivers({ status: "active" }, { query: { queryKey: getListProviderDriversQueryKey({ status: "active" }) } });
  const acknowledge = useAcknowledgeNgoTask();
  const assignDriver = useAssignDriverToTask();
  const inviteDriver = useInviteIndependentDriver();

  const [taskAction, setTaskAction] = useState<{ taskId: string; mode: ActionMode } | null>(null);
  const [driverSelections, setDriverSelections] = useState<Record<string, string>>({});
  const [inviteIdentifiers, setInviteIdentifiers] = useState<Record<string, string>>({});
  const [inviteSuccess, setInviteSuccess] = useState<Record<string, boolean>>({});

  function handleAcknowledge(taskId: string) {
    acknowledge.mutate({ taskId }, {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getListProviderNgoTasksQueryKey() }),
    });
  }

  function handleAssign(taskId: string) {
    const driverId = driverSelections[taskId];
    if (!driverId) return;
    assignDriver.mutate({ taskId, data: { driverId } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListProviderNgoTasksQueryKey() });
        setTaskAction(null);
      },
    });
  }

  function handleInvite(taskId: string) {
    const identifier = inviteIdentifiers[taskId]?.trim();
    if (!identifier) return;
    inviteDriver.mutate({ taskId, data: { driverIdentifier: identifier } }, {
      onSuccess: () => {
        setInviteSuccess(prev => ({ ...prev, [taskId]: true }));
        setInviteIdentifiers(prev => ({ ...prev, [taskId]: "" }));
        setTaskAction(null);
        setTimeout(() => setInviteSuccess(prev => ({ ...prev, [taskId]: false })), 3000);
      },
    });
  }

  return (
    <Shell role="provider">
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-tight">Humanitarian Operations</h1>

        {dashLoading ? (
          <div className="grid gap-4 md:grid-cols-3"><Skeleton className="h-28" /><Skeleton className="h-28" /><Skeleton className="h-28" /></div>
        ) : dashboard && (
          <div className="grid gap-4 md:grid-cols-3">
            <Card className="border-l-4 border-l-amber-400">
              <CardContent className="pt-4">
                <div className="flex items-center gap-2 mb-1"><Clock className="h-4 w-4 text-amber-500" /><span className="text-sm text-muted-foreground">Pending</span></div>
                <div className="text-3xl font-bold">{dashboard.taskStats?.pending ?? 0}</div>
              </CardContent>
            </Card>
            <Card className="border-l-4 border-l-blue-500">
              <CardContent className="pt-4">
                <div className="flex items-center gap-2 mb-1"><Activity className="h-4 w-4 text-blue-500" /><span className="text-sm text-muted-foreground">In Progress</span></div>
                <div className="text-3xl font-bold">{dashboard.taskStats?.inProgress ?? 0}</div>
              </CardContent>
            </Card>
            <Card className="border-l-4 border-l-green-500">
              <CardContent className="pt-4">
                <div className="flex items-center gap-2 mb-1"><CheckCircle className="h-4 w-4 text-green-500" /><span className="text-sm text-muted-foreground">Delivered</span></div>
                <div className="text-3xl font-bold">{dashboard.taskStats?.delivered ?? 0}</div>
              </CardContent>
            </Card>
          </div>
        )}

        <div className="space-y-4">
          <h2 className="text-lg font-semibold">Assigned Tasks</h2>
          {tasksLoading ? (
            <div className="space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-28" />)}</div>
          ) : !tasks?.length ? (
            <div className="text-center py-12 text-muted-foreground border rounded-lg">
              <Truck className="mx-auto h-8 w-8 mb-2 opacity-40" />
              <p>No NGO tasks assigned yet</p>
            </div>
          ) : (
            <div className="space-y-3">
              {tasks.map(task => {
                const currentAction = taskAction?.taskId === task.id ? taskAction.mode : null;

                return (
                  <Card key={task.id} data-testid="task-card" className="border">
                    <CardContent className="pt-4">
                      <div className="flex items-start justify-between gap-4">
                        <div className="space-y-1 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold">{task.zoneName ?? "Zone"}</span>
                            <span className={`text-xs px-2 py-0.5 rounded-full border ${STATUS_COLORS[task.status] ?? "bg-gray-100"}`}>{task.status}</span>
                          </div>
                          <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                            {task.quantityLiters && <span className="flex items-center gap-1"><Droplets className="h-3.5 w-3.5" />{task.quantityLiters.toLocaleString()} L</span>}
                            {task.scheduledAt && <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" />{new Date(task.scheduledAt).toLocaleDateString()}</span>}
                          </div>

                          {/* Assign from roster */}
                          {currentAction === "assign" && (
                            <div className="flex gap-2 mt-2">
                              <Select value={driverSelections[task.id] ?? ""} onValueChange={v => setDriverSelections(prev => ({ ...prev, [task.id]: v }))}>
                                <SelectTrigger className="w-48" data-testid="driver-select"><SelectValue placeholder="Select driver" /></SelectTrigger>
                                <SelectContent>
                                  {(drivers ?? []).map(d => (
                                    <SelectItem key={d.id} value={d.id}>
                                      {d.firstName ? `${d.firstName} ${d.lastName ?? ""}`.trim() : `Driver ${d.id.slice(0, 8)}`}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              <Button size="sm" onClick={() => handleAssign(task.id)} disabled={!driverSelections[task.id] || assignDriver.isPending} data-testid="confirm-assign-btn">
                                Assign
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => setTaskAction(null)}>Cancel</Button>
                            </div>
                          )}

                          {/* Invite independent driver */}
                          {currentAction === "invite" && (
                            <div className="flex gap-2 mt-2">
                              <Input
                                className="w-56"
                                placeholder="Driver ID or phone number"
                                data-testid="invite-identifier-input"
                                value={inviteIdentifiers[task.id] ?? ""}
                                onChange={e => setInviteIdentifiers(prev => ({ ...prev, [task.id]: e.target.value }))}
                                onKeyDown={e => e.key === "Enter" && handleInvite(task.id)}
                              />
                              <Button size="sm" onClick={() => handleInvite(task.id)} disabled={!inviteIdentifiers[task.id]?.trim() || inviteDriver.isPending} data-testid="confirm-invite-btn">
                                Send Invite
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => setTaskAction(null)}>Cancel</Button>
                            </div>
                          )}

                          {inviteSuccess[task.id] && (
                            <p className="text-sm text-green-600 mt-1 flex items-center gap-1">
                              <CheckCircle className="h-3.5 w-3.5" />Invitation sent successfully
                            </p>
                          )}
                        </div>

                        <div className="flex flex-col gap-2 shrink-0">
                          {task.status === "pending" && (
                            <Button size="sm" variant="outline" onClick={() => handleAcknowledge(task.id)} disabled={acknowledge.isPending} data-testid={`ack-btn-${task.id}`}>
                              Acknowledge
                            </Button>
                          )}
                          {(task.status === "pending" || task.status === "acknowledged") && !task.assignedDriverId && (
                            <>
                              <Button size="sm" onClick={() => setTaskAction({ taskId: task.id, mode: "assign" })} data-testid={`assign-btn-${task.id}`}>
                                <Truck className="h-3.5 w-3.5 mr-1" />Assign Driver
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => setTaskAction({ taskId: task.id, mode: "invite" })} data-testid={`invite-btn-${task.id}`}>
                                <UserPlus className="h-3.5 w-3.5 mr-1" />Invite Driver
                              </Button>
                            </>
                          )}
                          {task.assignedDriverId && (
                            <Badge variant="secondary" className="text-xs">Driver assigned</Badge>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </Shell>
  );
}
