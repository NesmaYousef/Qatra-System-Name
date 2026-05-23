import { useListMyZones, getListMyZonesQueryKey } from "@workspace/api-client-react";
import { Shell } from "@/components/layout/Shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import { MapPin, Plus, Activity } from "lucide-react";

function priorityColor(signals: number) {
  if (signals >= 15) return "border-l-red-500";
  if (signals >= 7) return "border-l-amber-400";
  return "border-l-green-500";
}

export default function NgoZones() {
  const { data: zones, isLoading } = useListMyZones({ query: { queryKey: getListMyZonesQueryKey() } });

  return (
    <Shell role="ngo">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold tracking-tight">My Zones</h1>
          <Button asChild data-testid="new-zone-btn">
            <Link href="/ngo/zones/new"><Plus className="h-4 w-4 mr-2" />New Zone</Link>
          </Button>
        </div>

        {isLoading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-36" />)}
          </div>
        ) : !zones?.length ? (
          <div className="text-center py-20 text-muted-foreground">
            <MapPin className="mx-auto h-10 w-10 mb-3 opacity-40" />
            <p className="mb-4">No zones yet</p>
            <Button asChild variant="outline">
              <Link href="/ngo/zones/new">Create your first zone</Link>
            </Button>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {zones.map(zone => (
              <Link key={zone.id} href={`/ngo/zones/${zone.id}`} data-testid="zone-link">
                <Card className={`border-l-4 ${priorityColor(zone.signalCount ?? 0)} cursor-pointer hover:shadow-md transition-shadow`}>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base">{zone.name}</CardTitle>
                      <Badge variant={zone.status === "active" ? "default" : "secondary"}>{zone.status}</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-1 text-sm text-muted-foreground">
                    <div className="flex items-center gap-2">
                      <Activity className="h-3.5 w-3.5" />
                      <span>{zone.signalCount} signals</span>
                    </div>
                    {zone.populationEstimate && (
                      <p>Population: {zone.populationEstimate.toLocaleString()}</p>
                    )}
                    {zone.lastDeliveryAt ? (
                      <p>Last delivery: {new Date(zone.lastDeliveryAt).toLocaleDateString()}</p>
                    ) : (
                      <p className="text-amber-600">No deliveries yet</p>
                    )}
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
