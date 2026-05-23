import {
  useGetCitizenDelivery,
  useGetCitizenDriverLocation,
  getGetCitizenDeliveryQueryKey,
  getGetCitizenDriverLocationQueryKey,
} from "@workspace/api-client-react";
import { Shell } from "@/components/layout/Shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocation, useParams } from "wouter";
import { ArrowLeft, Camera, CheckCircle, Clock, Truck, MapPin, Navigation } from "lucide-react";

const POLL_INTERVAL_MS = 10_000;

function DriverTrackingCard({ taskId }: { taskId: string }) {
  const { data: loc, isLoading, isError } = useGetCitizenDriverLocation(taskId, {
    query: {
      queryKey: getGetCitizenDriverLocationQueryKey(taskId),
      refetchInterval: POLL_INTERVAL_MS,
      retry: false,
    },
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Navigation className="h-4 w-4 text-primary animate-pulse" />
            Live Driver Tracking
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Skeleton className="h-8 w-40" />
        </CardContent>
      </Card>
    );
  }

  if (isError || !loc) {
    return (
      <Card className="border-dashed">
        <CardContent className="pt-4 text-center py-6 text-sm text-muted-foreground">
          <Navigation className="mx-auto h-6 w-6 mb-2 opacity-30" />
          Driver location not available yet
        </CardContent>
      </Card>
    );
  }

  const mapsUrl = `https://www.openstreetmap.org/?mlat=${loc.lat}&mlon=${loc.lng}&zoom=15`;
  const embedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${loc.lng - 0.015},${loc.lat - 0.015},${loc.lng + 0.015},${loc.lat + 0.015}&layer=mapnik&marker=${loc.lat},${loc.lng}`;

  return (
    <Card className="border-blue-200 bg-blue-50/30">
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <Navigation className="h-4 w-4 text-blue-600" />
          Live Driver Tracking
          <span className="ml-auto text-xs text-muted-foreground font-normal">
            Updated {new Date(loc.updatedAt).toLocaleTimeString()}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {loc.etaMinutes != null && (
          <div className="flex items-center gap-2 text-blue-700 font-semibold">
            <Clock className="h-4 w-4" />
            ETA: ~{loc.etaMinutes} {loc.etaMinutes === 1 ? "minute" : "minutes"}
          </div>
        )}

        <div className="rounded-lg overflow-hidden border border-blue-200 h-52 relative">
          <iframe
            title="Driver location map"
            src={embedUrl}
            className="w-full h-full border-0"
            loading="lazy"
            referrerPolicy="no-referrer"
            data-testid="driver-map"
          />
        </div>

        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <MapPin className="h-3.5 w-3.5 shrink-0" />
          <span>
            {Number(loc.lat).toFixed(5)}, {Number(loc.lng).toFixed(5)}
          </span>
          <a
            href={mapsUrl}
            target="_blank"
            rel="noreferrer"
            className="ml-auto text-xs text-primary underline underline-offset-2"
          >
            Open in maps
          </a>
        </div>
      </CardContent>
    </Card>
  );
}

export default function CitizenDeliveryDetail() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const { data: delivery, isLoading } = useGetCitizenDelivery(id, {
    query: { enabled: !!id, queryKey: getGetCitizenDeliveryQueryKey(id) },
  });

  const showTracking =
    delivery?.taskId && delivery.status === "in_progress";

  return (
    <Shell role="citizen">
      <div className="space-y-6 max-w-xl">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setLocation("/citizen/deliveries")}
            data-testid="back-btn"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <h1 className="text-2xl font-bold tracking-tight">Delivery Detail</h1>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-40" />
            <Skeleton className="h-32" />
          </div>
        ) : delivery ? (
          <div className="space-y-4">
            <Card
              className={`border-l-4 ${
                delivery.status === "delivered"
                  ? "border-l-green-500"
                  : delivery.status === "in_progress"
                  ? "border-l-blue-500"
                  : "border-l-amber-400"
              }`}
            >
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Truck className="h-4 w-4" />
                    {delivery.providerName ?? "Water Provider"}
                  </CardTitle>
                  <Badge
                    variant={
                      delivery.status === "delivered"
                        ? "default"
                        : delivery.status === "in_progress"
                        ? "secondary"
                        : "outline"
                    }
                  >
                    {delivery.status === "in_progress" ? "En Route" : delivery.status}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-muted-foreground">
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{delivery.chain}</Badge>
                </div>
                {delivery.zoneName && <p>Zone: {delivery.zoneName}</p>}
                {delivery.driverName && <p>Driver: {delivery.driverName}</p>}
                {delivery.deliveredAt && (
                  <div className="flex items-center gap-2 text-green-700">
                    <CheckCircle className="h-4 w-4" />
                    <span>Delivered {new Date(delivery.deliveredAt).toLocaleString()}</span>
                  </div>
                )}
                {!delivery.deliveredAt && delivery.status !== "delivered" && (
                  <div className="flex items-center gap-2 text-amber-600">
                    <Clock className="h-4 w-4" />
                    <span>
                      {delivery.status === "in_progress"
                        ? "Driver is on the way"
                        : "Awaiting dispatch"}
                    </span>
                  </div>
                )}
              </CardContent>
            </Card>

            {showTracking && delivery.taskId && (
              <DriverTrackingCard taskId={delivery.taskId} />
            )}

            {delivery.proof ? (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Camera className="h-4 w-4" />
                    Delivery Proof
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {delivery.proof.photoUrl && (
                    <div className="rounded-lg overflow-hidden border">
                      <img
                        src={delivery.proof.photoUrl}
                        alt="Delivery proof"
                        className="w-full max-h-64 object-cover"
                        onError={e => {
                          (e.target as HTMLImageElement).style.display = "none";
                        }}
                        data-testid="proof-photo"
                      />
                    </div>
                  )}
                  {delivery.proof.notes && (
                    <p className="text-sm text-muted-foreground bg-muted/50 rounded-md p-3">
                      {delivery.proof.notes}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    Submitted: {new Date(delivery.proof.submittedAt).toLocaleString()}
                  </p>
                </CardContent>
              </Card>
            ) : delivery.status === "delivered" ? (
              <Card>
                <CardContent className="pt-4 text-center text-sm text-muted-foreground py-8">
                  <Camera className="mx-auto h-8 w-8 mb-2 opacity-30" />
                  <p>No proof photo available</p>
                </CardContent>
              </Card>
            ) : null}
          </div>
        ) : (
          <p className="text-muted-foreground">Delivery not found</p>
        )}
      </div>
    </Shell>
  );
}
