import {
  useListNotifications,
  useMarkNotificationRead,
  useMarkAllNotificationsRead,
  useGetMyRole,
  getListNotificationsQueryKey,
} from "@workspace/api-client-react";
import { Shell } from "@/components/layout/Shell";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useQueryClient } from "@tanstack/react-query";
import { Bell, BellOff, CheckCheck } from "lucide-react";

export default function Notifications() {
  const queryClient = useQueryClient();
  const { data: roleProfile } = useGetMyRole();
  const role = roleProfile?.role ?? "citizen";
  const { data: notifications, isLoading } = useListNotifications(undefined, { query: { queryKey: getListNotificationsQueryKey() } });
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();

  function handleMarkRead(id: string) {
    markRead.mutate({ id }, {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getListNotificationsQueryKey() }),
    });
  }

  function handleMarkAll() {
    markAll.mutate(undefined, {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getListNotificationsQueryKey() }),
    });
  }

  const unreadCount = (notifications ?? []).filter(n => !n.read).length;

  return (
    <Shell role={role}>
      <div className="space-y-6 max-w-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Bell className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold tracking-tight">Notifications</h1>
            {unreadCount > 0 && <Badge variant="destructive">{unreadCount}</Badge>}
          </div>
          {unreadCount > 0 && (
            <Button variant="outline" size="sm" onClick={handleMarkAll} disabled={markAll.isPending} data-testid="mark-all-read-btn">
              <CheckCheck className="h-4 w-4 mr-2" />Mark all read
            </Button>
          )}
        </div>

        {isLoading ? (
          <div className="space-y-3">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-16" />)}</div>
        ) : !notifications?.length ? (
          <div className="text-center py-20 text-muted-foreground">
            <BellOff className="mx-auto h-10 w-10 mb-3 opacity-40" />
            <p>No notifications</p>
          </div>
        ) : (
          <div className="space-y-2">
            {notifications.map(n => (
              <Card
                key={n.id}
                data-testid="notification-card"
                className={`transition-colors ${n.read ? "opacity-60" : "border-primary/30 bg-primary/5"}`}
              >
                <CardContent className="pt-3 pb-3 flex items-center justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <Badge variant="outline" className="text-xs shrink-0">{n.type.replace(/_/g, " ")}</Badge>
                      {!n.read && <div className="w-2 h-2 rounded-full bg-primary shrink-0" />}
                    </div>
                    <p className="text-sm">{n.message}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{new Date(n.createdAt).toLocaleString()}</p>
                  </div>
                  {!n.read && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleMarkRead(n.id)}
                      disabled={markRead.isPending}
                      data-testid={`mark-read-${n.id}`}
                      className="shrink-0"
                    >
                      <CheckCheck className="h-4 w-4" />
                    </Button>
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
