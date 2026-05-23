import { useGetSystemConfig, useUpdateSystemConfig, getGetSystemConfigQueryKey } from "@workspace/api-client-react";
import { Shell } from "@/components/layout/Shell";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { useEffect } from "react";
import { Settings, Save } from "lucide-react";

interface ConfigForm {
  signalDensityWeight: number;
  daysSinceDeliveryWeight: number;
  populationWeight: number;
  signalThreshold: number;
  platformFeePercent: number;
  autoEscalationDays: number;
}

export default function AdminConfig() {
  const queryClient = useQueryClient();
  const { data: config, isLoading } = useGetSystemConfig({ query: { queryKey: getGetSystemConfigQueryKey() } });
  const updateConfig = useUpdateSystemConfig();
  const { register, handleSubmit, reset } = useForm<ConfigForm>();

  useEffect(() => {
    if (config) reset(config);
  }, [config, reset]);

  function onSubmit(values: ConfigForm) {
    updateConfig.mutate({ data: values }, {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetSystemConfigQueryKey() }),
    });
  }

  return (
    <Shell role="admin">
      <div className="space-y-6 max-w-2xl">
        <div className="flex items-center gap-3">
          <Settings className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold tracking-tight">System Configuration</h1>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-14" />)}
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Priority Score Weights</CardTitle>
                <CardDescription>Must sum to 1.0. Controls how zone priority is calculated.</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4">
                <div className="grid gap-1.5">
                  <Label>Signal Density Weight</Label>
                  <Input type="number" step="0.01" min="0" max="1" {...register("signalDensityWeight", { valueAsNumber: true })} data-testid="signal-weight" />
                </div>
                <div className="grid gap-1.5">
                  <Label>Days Since Delivery Weight</Label>
                  <Input type="number" step="0.01" min="0" max="1" {...register("daysSinceDeliveryWeight", { valueAsNumber: true })} />
                </div>
                <div className="grid gap-1.5">
                  <Label>Population Weight</Label>
                  <Input type="number" step="0.01" min="0" max="1" {...register("populationWeight", { valueAsNumber: true })} />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Thresholds &amp; Fees</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4">
                <div className="grid gap-1.5">
                  <Label>Signal Threshold (alerts above this count)</Label>
                  <Input type="number" min="1" {...register("signalThreshold", { valueAsNumber: true })} data-testid="signal-threshold" />
                </div>
                <div className="grid gap-1.5">
                  <Label>Platform Fee (%)</Label>
                  <Input type="number" step="0.01" min="0" max="100" {...register("platformFeePercent", { valueAsNumber: true })} />
                </div>
                <div className="grid gap-1.5">
                  <Label>Auto-escalation (days without delivery)</Label>
                  <Input type="number" min="1" {...register("autoEscalationDays", { valueAsNumber: true })} />
                </div>
              </CardContent>
            </Card>

            <Button type="submit" disabled={updateConfig.isPending} data-testid="save-config" className="w-full">
              <Save className="h-4 w-4 mr-2" />
              {updateConfig.isPending ? "Saving..." : "Save Configuration"}
            </Button>
          </form>
        )}
      </div>
    </Shell>
  );
}
