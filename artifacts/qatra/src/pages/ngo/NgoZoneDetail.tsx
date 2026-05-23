import { useGetMyZone, useUpdateMyZone, useDeleteMyZone, getListMyZonesQueryKey, getGetMyZoneQueryKey } from "@workspace/api-client-react";
import { Shell } from "@/components/layout/Shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { useLocation, useParams } from "wouter";
import { useEffect } from "react";
import { ArrowLeft, Trash2, Save, Activity } from "lucide-react";

interface ZoneForm {
  name: string;
  description: string;
  populationEstimate: number;
}

export default function NgoZoneDetail() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { data: zone, isLoading } = useGetMyZone(id, { query: { enabled: !!id, queryKey: getGetMyZoneQueryKey(id) } });
  const updateZone = useUpdateMyZone();
  const deleteZone = useDeleteMyZone();
  const { register, handleSubmit, reset } = useForm<ZoneForm>();

  useEffect(() => {
    if (zone) reset({ name: zone.name, description: zone.description ?? "", populationEstimate: zone.populationEstimate ?? 0 });
  }, [zone, reset]);

  function onSubmit(values: ZoneForm) {
    updateZone.mutate({ id, data: { name: values.name, description: values.description || undefined, populationEstimate: values.populationEstimate || undefined } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListMyZonesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetMyZoneQueryKey(id) });
      },
    });
  }

  function handleDelete() {
    if (!confirm("Delete this zone? This cannot be undone.")) return;
    deleteZone.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListMyZonesQueryKey() });
        setLocation("/ngo/zones");
      },
    });
  }

  return (
    <Shell role="ngo">
      <div className="space-y-6 max-w-xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => setLocation("/ngo/zones")} data-testid="back-btn">
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <h1 className="text-2xl font-bold tracking-tight">{zone?.name ?? "Zone"}</h1>
          </div>
          {zone && <Badge variant={zone.status === "active" ? "default" : "secondary"}>{zone.status}</Badge>}
        </div>

        {isLoading ? (
          <div className="space-y-4"><Skeleton className="h-48" /><Skeleton className="h-32" /></div>
        ) : zone ? (
          <>
            <div className="grid grid-cols-2 gap-4">
              <Card>
                <CardContent className="pt-4">
                  <div className="flex items-center gap-2">
                    <Activity className="h-5 w-5 text-amber-500" />
                    <span className="text-2xl font-bold">{zone.signalCount}</span>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">Water need signals</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-4">
                  <div className="text-2xl font-bold">
                    {zone.lastDeliveryAt ? new Date(zone.lastDeliveryAt).toLocaleDateString() : "Never"}
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">Last delivery</p>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Edit Zone</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                  <div className="grid gap-1.5">
                    <Label>Name</Label>
                    <Input {...register("name", { required: true })} data-testid="zone-name" />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Description</Label>
                    <Textarea {...register("description")} rows={3} />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Population Estimate</Label>
                    <Input type="number" min="0" {...register("populationEstimate", { valueAsNumber: true })} />
                  </div>
                  <div className="flex gap-3">
                    <Button type="submit" disabled={updateZone.isPending} data-testid="save-zone-btn">
                      <Save className="h-4 w-4 mr-2" />
                      {updateZone.isPending ? "Saving..." : "Save"}
                    </Button>
                    <Button type="button" variant="destructive" onClick={handleDelete} disabled={deleteZone.isPending} data-testid="delete-zone-btn">
                      <Trash2 className="h-4 w-4 mr-2" />
                      Delete
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </>
        ) : (
          <p className="text-muted-foreground">Zone not found</p>
        )}
      </div>
    </Shell>
  );
}
