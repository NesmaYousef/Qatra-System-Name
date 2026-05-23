import { useCreateDistributionTask, useListMyZones, useListAvailableProviders, getListDistributionTasksQueryKey, getListMyZonesQueryKey } from "@workspace/api-client-react";
import { Shell } from "@/components/layout/Shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { useQueryClient } from "@tanstack/react-query";
import { useForm, Controller } from "react-hook-form";
import { useLocation } from "wouter";
import { useState } from "react";
import { ArrowLeft } from "lucide-react";

interface TaskForm {
  zoneId: string;
  quantityLiters: number;
  scheduledAt: string;
  notes: string;
}

export default function NgoTaskNew() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const createTask = useCreateDistributionTask();
  const { data: zones } = useListMyZones({ query: { queryKey: getListMyZonesQueryKey() } });
  const { data: providers } = useListAvailableProviders();
  const [selectedProviders, setSelectedProviders] = useState<string[]>([]);
  const { register, handleSubmit, control, formState: { errors } } = useForm<TaskForm>();

  function toggleProvider(id: string) {
    setSelectedProviders(prev => prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]);
  }

  function onSubmit(values: TaskForm) {
    createTask.mutate({
      data: {
        zoneId: values.zoneId,
        quantityLiters: values.quantityLiters,
        scheduledAt: values.scheduledAt,
        assignedProviderIds: selectedProviders,
        notes: values.notes || undefined,
      }
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListDistributionTasksQueryKey() });
        setLocation("/ngo/tasks");
      },
    });
  }

  return (
    <Shell role="ngo">
      <div className="space-y-6 max-w-xl">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => setLocation("/ngo/tasks")} data-testid="back-btn">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <h1 className="text-2xl font-bold tracking-tight">New Distribution Task</h1>
        </div>

        <Card>
          <CardHeader><CardTitle className="text-base">Task Details</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid gap-1.5">
                <Label>Zone *</Label>
                <Controller name="zoneId" control={control} rules={{ required: true }} render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger data-testid="zone-select"><SelectValue placeholder="Select zone" /></SelectTrigger>
                    <SelectContent>
                      {(zones ?? []).map(z => <SelectItem key={z.id} value={z.id}>{z.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                )} />
                {errors.zoneId && <p className="text-sm text-destructive">Zone is required</p>}
              </div>

              <div className="grid gap-1.5">
                <Label>Quantity (liters) *</Label>
                <Input type="number" min="1" step="0.01" {...register("quantityLiters", { required: true, valueAsNumber: true })} placeholder="e.g. 5000" data-testid="quantity-input" />
              </div>

              <div className="grid gap-1.5">
                <Label>Scheduled Date *</Label>
                <Input type="datetime-local" {...register("scheduledAt", { required: true })} data-testid="scheduled-at" />
              </div>

              <div className="grid gap-1.5">
                <Label>Assign Providers</Label>
                <div className="space-y-2 border rounded-md p-3 max-h-40 overflow-y-auto">
                  {(providers ?? []).length === 0 ? (
                    <p className="text-sm text-muted-foreground">No approved providers available</p>
                  ) : (providers ?? []).map(p => (
                    <div key={p.id} className="flex items-center gap-2">
                      <Checkbox checked={selectedProviders.includes(p.id)} onCheckedChange={() => toggleProvider(p.id)} id={`p-${p.id}`} data-testid={`provider-check-${p.id}`} />
                      <label htmlFor={`p-${p.id}`} className="text-sm cursor-pointer">{p.companyName}</label>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid gap-1.5">
                <Label>Notes</Label>
                <Input {...register("notes")} placeholder="Optional delivery notes" />
              </div>

              <Button type="submit" disabled={createTask.isPending} className="w-full" data-testid="create-task-submit">
                {createTask.isPending ? "Creating..." : "Create Task"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </Shell>
  );
}
