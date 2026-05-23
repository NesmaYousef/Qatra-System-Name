import { Shell } from "@/components/layout/Shell";
import { useGetAuditLog, getGetAuditLogQueryKey } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function AdminAudit() {
  const { data, isLoading } = useGetAuditLog({ limit: 100, offset: 0 }, { query: { queryKey: getGetAuditLogQueryKey({ limit: 100, offset: 0 }) } });

  return (
    <Shell role="admin">
      <div className="space-y-6">
        <h1 className="text-3xl font-bold tracking-tight">Audit Log</h1>
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Time</TableHead>
                  <TableHead>Actor</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Entity</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow><TableCell colSpan={4} className="text-center p-4">Loading...</TableCell></TableRow>
                ) : data?.items.map(log => (
                  <TableRow key={log.id}>
                    <TableCell className="text-xs">{new Date(log.createdAt).toLocaleString()}</TableCell>
                    <TableCell className="text-xs">{log.actorId} ({log.actorRole})</TableCell>
                    <TableCell className="font-medium">{log.action}</TableCell>
                    <TableCell className="text-xs">{log.entityType} {log.entityId}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </Shell>
  );
}
