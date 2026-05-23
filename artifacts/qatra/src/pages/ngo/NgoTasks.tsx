import { useListDistributionTasks, getListDistributionTasksQueryKey } from "@workspace/api-client-react";
import { Shell } from "@/components/layout/Shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Link } from "wouter";
import { useState } from "react";
import { ClipboardList, Plus, Calendar, Droplets } from "lucide-react";

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700",
  in_progress: "bg-blue-100 text-blue-700",
  delivered: "bg-green-100 text-green-700",
  cancelled: "bg-gray-100 text-gray-600",
};

export default function NgoTasks() {
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const params = statusFilter !== "all" ? { status: statusFilter as any } : undefined;
  const { data: tasks, isLoading } = useListDistributionTasks(params, { query: { queryKey: getListDistributionTasksQueryKey(params) } });

  return (
    <Shell role="ngo">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold tracking-tight">Distribution Tasks</h1>
          <Button asChild data-testid="new-task-btn">
            <Link href="/ngo/tasks/new"><Plus className="h-4 w-4 mr-2" />New Task</Link>
          </Button>
        </div>

        <div className="flex gap-3 items-center">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-40" data-testid="status-filter">
              <SelectValue placeholder="Filter status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="in_progress">In progress</SelectItem>
              <SelectItem value="delivered">Delivered</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24" />)}
          </div>
        ) : !tasks?.length ? (
          <div className="text-center py-20 text-muted-foreground">
            <ClipboardList className="mx-auto h-10 w-10 mb-3 opacity-40" />
            <p className="mb-4">No tasks found</p>
            <Button asChild variant="outline">
              <Link href="/ngo/tasks/new">Create your first task</Link>
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {tasks.map(task => (
              <Link key={task.id} href={`/ngo/tasks/${task.id}`} data-testid="task-link">
                <Card className="hover:shadow-md transition-shadow cursor-pointer">
                  <CardContent className="pt-4 flex items-center justify-between">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{task.zoneName ?? "Unnamed zone"}</span>
                        <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${STATUS_COLORS[task.status] ?? ""}`}>{task.status}</span>
                      </div>
                      <div className="flex items-center gap-4 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1"><Droplets className="h-3.5 w-3.5" />{Number(task.quantityLiters).toLocaleString()} L</span>
                        <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" />{new Date(task.scheduledAt).toLocaleDateString()}</span>
                        <span>{task.assignedProviderIds?.length ?? 0} providers</span>
                      </div>
                    </div>
                    <Badge variant="outline">{task.deliveredCount ?? 0}/{task.totalCount ?? 0}</Badge>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </Shell>
  );
}
