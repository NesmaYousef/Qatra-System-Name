import { useCreateZone, getListMyZonesQueryKey } from "@workspace/api-client-react";
import { Shell } from "@/components/layout/Shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { useLocation } from "wouter";
import { ArrowLeft } from "lucide-react";

interface ZoneForm {
  name: string;
  description: string;
  populationEstimate: number;
}

export default function NgoZoneNew() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const createZone = useCreateZone();
  const { register, handleSubmit, formState: { errors } } = useForm<ZoneForm>();

  function onSubmit(values: ZoneForm) {
    createZone.mutate({
      data: {
        name: values.name,
        description: values.description || undefined,
        populationEstimate: values.populationEstimate || undefined,
      }
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListMyZonesQueryKey() });
        setLocation("/ngo/zones");
      },
    });
  }

  return (
    <Shell role="ngo">
      <div className="space-y-6 max-w-xl">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => setLocation("/ngo/zones")} data-testid="back-btn">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <h1 className="text-2xl font-bold tracking-tight">New Zone</h1>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Zone Details</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid gap-1.5">
                <Label>Name *</Label>
                <Input {...register("name", { required: true })} placeholder="e.g. North Gaza Residential" data-testid="zone-name" />
                {errors.name && <p className="text-sm text-destructive">Name is required</p>}
              </div>
              <div className="grid gap-1.5">
                <Label>Description</Label>
                <Textarea {...register("description")} placeholder="Brief description of the zone" rows={3} />
              </div>
              <div className="grid gap-1.5">
                <Label>Population Estimate</Label>
                <Input type="number" min="0" {...register("populationEstimate", { valueAsNumber: true })} placeholder="e.g. 5000" data-testid="population-estimate" />
              </div>
              <Button type="submit" disabled={createZone.isPending} className="w-full" data-testid="create-zone-submit">
                {createZone.isPending ? "Creating..." : "Create Zone"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </Shell>
  );
}
