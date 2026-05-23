import { useListZones, useGetZonePriorityHeatmap, getListZonesQueryKey } from "@workspace/api-client-react";
import { Shell } from "@/components/layout/Shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { MapPin, AlertTriangle, Activity } from "lucide-react";

function priorityColor(score: number) {
  if (score >= 70) return "text-red-600";
  if (score >= 40) return "text-amber-500";
  return "text-green-600";
}

function priorityLabel(score: number) {
  if (score >= 70) return "critical";
  if (score >= 40) return "elevated";
  return "normal";
}

export default function AdminZones() {
  const { data: zones, isLoading } = useListZones({ query: { queryKey: getListZonesQueryKey() } });
  const { data: heatmap } = useGetZonePriorityHeatmap();

  const heatmapByZone = (heatmap ?? []).reduce<Record<string, number>>((acc, z) => {
    acc[z.zoneId] = z.priorityScore;
    return acc;
  }, {});

  return (
    <Shell role="admin">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold tracking-tight">All Zones</h1>
          <Badge variant="outline">{zones?.length ?? 0} zones</Badge>
        </div>

        {isLoading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-32" />)}
          </div>
        ) : !zones?.length ? (
          <div className="text-center py-16 text-muted-foreground">
            <MapPin className="mx-auto h-10 w-10 mb-3 opacity-40" />
            <p>No zones registered yet</p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {zones.map(zone => {
              const score = heatmapByZone[zone.id] ?? 0;
              return (
                <Card key={zone.id} data-testid="zone-card" className={`border-l-4 ${score >= 70 ? "border-l-red-500" : score >= 40 ? "border-l-amber-400" : "border-l-green-500"}`}>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base">{zone.name}</CardTitle>
                      <Badge variant={score >= 70 ? "destructive" : score >= 40 ? "secondary" : "outline"}>
                        {priorityLabel(score)}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <div className="flex items-center gap-2">
                      <Activity className={`h-4 w-4 ${priorityColor(score)}`} />
                      <span className={`font-semibold ${priorityColor(score)}`}>Priority: {score}</span>
                    </div>
                    {zone.populationEstimate && (
                      <p className="text-muted-foreground">Population: {zone.populationEstimate.toLocaleString()}</p>
                    )}
                    <p className="text-muted-foreground">Status: {zone.status}</p>
                    {zone.lastDeliveryAt && (
                      <p className="text-muted-foreground">Last delivery: {new Date(zone.lastDeliveryAt).toLocaleDateString()}</p>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </Shell>
  );
}
