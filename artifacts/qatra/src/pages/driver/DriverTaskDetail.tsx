import {
  useListDriverTasks,
  useStartDriverTask,
  useSubmitDeliveryProof,
  getListDriverTasksQueryKey,
} from "@workspace/api-client-react";
import { Shell } from "@/components/layout/Shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { useLocation, useParams } from "wouter";
import { ArrowLeft, Play, Camera, MapPin, Droplets, Calendar } from "lucide-react";

interface ProofForm {
  photoUrl: string;
  notes: string;
}

export default function DriverTaskDetail() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { data: tasks, isLoading } = useListDriverTasks(undefined, { query: { queryKey: getListDriverTasksQueryKey() } });
  const task = tasks?.find(t => t.id === id);
  const startTask = useStartDriverTask();
  const submitProof = useSubmitDeliveryProof();
  const { register, handleSubmit, formState: { errors } } = useForm<ProofForm>();

  function handleStart() {
    startTask.mutate({ taskId: id }, {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getListDriverTasksQueryKey() }),
    });
  }

  function onSubmitProof(values: ProofForm) {
    submitProof.mutate({ taskId: id, data: { photoUrl: values.photoUrl, notes: values.notes || undefined } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListDriverTasksQueryKey() });
        setLocation("/driver/tasks");
      },
    });
  }

  if (isLoading) {
    return (
      <Shell role="driver">
        <div className="space-y-4 max-w-xl"><Skeleton className="h-48" /><Skeleton className="h-36" /></div>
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

  return (
    <Shell role="driver">
      <div className="space-y-6 max-w-xl">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => setLocation("/driver/tasks")} data-testid="back-btn">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <h1 className="text-2xl font-bold tracking-tight">Task Detail</h1>
        </div>

        <Card className={`border-l-4 ${task.status === "in_progress" ? "border-l-purple-500" : "border-l-green-500"}`}>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">{task.zoneName ?? "Zone"}</CardTitle>
              <Badge variant={task.status === "in_progress" ? "secondary" : "default"}>{task.status}</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-xs">{task.taskType}</Badge>
              </div>
              {task.quantityLiters && (
                <div className="flex items-center gap-1 text-muted-foreground">
                  <Droplets className="h-3.5 w-3.5" />
                  <span>{task.quantityLiters} L</span>
                </div>
              )}
              {task.scheduledAt && (
                <div className="flex items-center gap-1 text-muted-foreground">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>{new Date(task.scheduledAt).toLocaleString()}</span>
                </div>
              )}
              {task.providerName && (
                <div className="flex items-center gap-1 text-muted-foreground">
                  <span>{task.providerName}</span>
                </div>
              )}
            </div>

            {task.routeData && (
              <div className="bg-muted/50 rounded-md p-3 text-sm">
                <div className="flex items-center gap-2 mb-1"><MapPin className="h-3.5 w-3.5" /><span className="font-medium">Route</span></div>
                <pre className="text-xs text-muted-foreground whitespace-pre-wrap">{JSON.stringify(task.routeData, null, 2)}</pre>
              </div>
            )}

            {task.status === "pending" && (
              <Button onClick={handleStart} disabled={startTask.isPending} className="w-full" data-testid="start-task-btn">
                <Play className="h-4 w-4 mr-2" />
                {startTask.isPending ? "Starting..." : "Start Task"}
              </Button>
            )}
          </CardContent>
        </Card>

        {task.status === "in_progress" && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Camera className="h-4 w-4" />
                Submit Delivery Proof
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit(onSubmitProof)} className="space-y-4">
                <div className="grid gap-1.5">
                  <Label>Photo URL *</Label>
                  <Input {...register("photoUrl", { required: true })} placeholder="https://example.com/photo.jpg" data-testid="photo-url-input" />
                  {errors.photoUrl && <p className="text-sm text-destructive">Photo URL is required</p>}
                </div>
                <div className="grid gap-1.5">
                  <Label>Notes</Label>
                  <Textarea {...register("notes")} placeholder="Optional delivery notes" rows={3} data-testid="proof-notes" />
                </div>
                <Button type="submit" disabled={submitProof.isPending} className="w-full" data-testid="submit-proof-btn">
                  {submitProof.isPending ? "Submitting..." : "Submit Delivery Proof"}
                </Button>
              </form>
            </CardContent>
          </Card>
        )}
      </div>
    </Shell>
  );
}
