import {
  useGetProviderMapData,
  getGetProviderMapDataQueryKey,
} from "@workspace/api-client-react";
import { Shell } from "@/components/layout/Shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { MapPin, Truck, Navigation } from "lucide-react";

export default function ProviderMap() {
  const { data: mapData, isLoading } = useGetProviderMapData({
    query: { queryKey: getGetProviderMapDataQueryKey() },
  });

  return (
    <Shell role="provider">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold tracking-tight">
            Live Operations Map
          </h1>
          <div className="flex gap-2">
            <Badge variant="outline" className="gap-1">
              <Truck className="h-3 w-3" />
              {mapData?.drivers?.length ?? 0} drivers
            </Badge>
            <Badge variant="outline" className="gap-1">
              <MapPin className="h-3 w-3" />
              {mapData?.zones?.length ?? 0} zones
            </Badge>
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-64" />
            <Skeleton className="h-40" />
          </div>
        ) : (
          <div className="space-y-4">
            {/* Driver positions */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Truck className="h-4 w-4 text-primary" />
                  Active Drivers
                </CardTitle>
              </CardHeader>
              <CardContent>
                {!mapData?.drivers?.length ? (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    No drivers currently active
                  </p>
                ) : (
                  <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                    {mapData.drivers.map((driver) => (
                      <div
                        key={driver.driverId}
                        data-testid="driver-location-card"
                        className={`border rounded-lg p-3 ${driver.taskStatus === "in_progress" ? "border-blue-300 bg-blue-50/50" : "border-gray-200"}`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-medium text-sm">
                            {driver.driverName}
                          </span>
                          {driver.taskStatus && (
                            <Badge variant="secondary" className="text-xs">
                              {driver.taskStatus}
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Navigation className="h-3 w-3" />
                          <span>
                            {Number(driver.lat).toFixed(4)},{" "}
                            {Number(driver.lng).toFixed(4)}
                          </span>
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">
                          Updated:{" "}
                          {driver.updatedAt
                            ? new Date(driver.updatedAt).toLocaleTimeString()
                            : "–"}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Zone priority overview */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-primary" />
                  Zone Priority Overview
                </CardTitle>
              </CardHeader>
              <CardContent>
                {!mapData?.zones?.length ? (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    No zone data
                  </p>
                ) : (
                  <div className="space-y-2">
                    {[...(mapData.zones ?? [])]
                      .sort(
                        (a, b) =>
                          (b.priorityScore ?? 0) - (a.priorityScore ?? 0),
                      )
                      .map((zone) => (
                        <div
                          key={zone.zoneId}
                          data-testid="zone-row"
                          className="flex items-center gap-3"
                        >
                          <div
                            className={`w-2 h-2 rounded-full shrink-0 ${(zone.priorityScore ?? 0) >= 70 ? "bg-red-500" : (zone.priorityScore ?? 0) >= 40 ? "bg-amber-400" : "bg-green-500"}`}
                          />
                          <span className="text-sm flex-1">
                            {zone.zoneName}
                          </span>
                          <div className="flex items-center gap-2">
                            <div className="w-24 bg-muted rounded-full h-1.5">
                              <div
                                className={`h-1.5 rounded-full ${(zone.priorityScore ?? 0) >= 70 ? "bg-red-500" : (zone.priorityScore ?? 0) >= 40 ? "bg-amber-400" : "bg-green-500"}`}
                                style={{
                                  width: `${Math.min(zone.priorityScore ?? 0, 100)}%`,
                                }}
                              />
                            </div>
                            <span className="text-xs text-muted-foreground w-8 text-right">
                              {zone.priorityScore}
                            </span>
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </Shell>
  );
}
