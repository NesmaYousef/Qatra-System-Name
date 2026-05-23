import {
  useListProviderDrivers,
  useApproveOwnedDriver,
  useRejectOwnedDriver,
  getListProviderDriversQueryKey,
} from "@workspace/api-client-react";
import { Shell } from "@/components/layout/Shell";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useQueryClient } from "@tanstack/react-query";
import { Truck, CheckCircle, XCircle } from "lucide-react";
import { useState } from "react";

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700",
  active: "bg-green-100 text-green-700",
  inactive: "bg-gray-100 text-gray-600",
  rejected: "bg-red-100 text-red-700",
};

export default function ProviderDrivers() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const params = statusFilter !== "all" ? { status: statusFilter as any } : undefined;
  const { data: drivers, isLoading } = useListProviderDrivers(params, { query: { queryKey: getListProviderDriversQueryKey(params) } });
  const approve = useApproveOwnedDriver();
  const reject = useRejectOwnedDriver();

  function handleApprove(driverId: string) {
    approve.mutate({ driverId }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListProviderDriversQueryKey() });
        queryClient.invalidateQueries({ queryKey: getListProviderDriversQueryKey({ status: "active" }) });
      },
    });
  }

  function handleReject(driverId: string) {
    reject.mutate({ driverId, data: { reason: "Application rejected by provider" } }, {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getListProviderDriversQueryKey() }),
    });
  }

  const pending = (drivers ?? []).filter(d => d.status === "pending").length;

  return (
    <Shell role="provider">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold tracking-tight">Driver Roster</h1>
          {pending > 0 && <Badge variant="destructive">{pending} pending approval</Badge>}
        </div>

        <div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-40" data-testid="status-filter"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
              <SelectItem value="rejected">Rejected</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {isLoading ? (
          <div className="space-y-3">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-20" />)}</div>
        ) : !drivers?.length ? (
          <div className="text-center py-16 text-muted-foreground border rounded-lg">
            <Truck className="mx-auto h-8 w-8 mb-2 opacity-40" />
            <p>No drivers found</p>
          </div>
        ) : (
          <div className="space-y-3">
            {drivers.map(driver => (
              <Card key={driver.id} data-testid="driver-card" className={`border-l-4 ${driver.status === "pending" ? "border-l-amber-400" : driver.status === "active" ? "border-l-green-500" : "border-l-gray-300"}`}>
                <CardContent className="pt-4 flex items-center justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{driver.firstName ? `${driver.firstName} ${driver.lastName ?? ""}` : `Driver ${driver.id.slice(0, 8)}`}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_COLORS[driver.status] ?? ""}`}>{driver.status}</span>
                      <Badge variant="outline" className="text-xs">{driver.driverType}</Badge>
                    </div>
                    <div className="flex gap-4 text-sm text-muted-foreground">
                      {driver.phone && <span>{driver.phone}</span>}
                      {driver.vehicleType && <span>{driver.vehicleType}</span>}
                      {driver.activeTaskId && <span className="text-blue-600">On task</span>}
                    </div>
                  </div>
                  {driver.status === "pending" && (
                    <div className="flex gap-2">
                      <Button size="sm" onClick={() => handleApprove(driver.id)} disabled={approve.isPending} data-testid={`approve-driver-${driver.id}`}>
                        <CheckCircle className="h-4 w-4 mr-1" />Approve
                      </Button>
                      <Button size="sm" variant="destructive" onClick={() => handleReject(driver.id)} disabled={reject.isPending} data-testid={`reject-driver-${driver.id}`}>
                        <XCircle className="h-4 w-4 mr-1" />Reject
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </Shell>
  );
}
