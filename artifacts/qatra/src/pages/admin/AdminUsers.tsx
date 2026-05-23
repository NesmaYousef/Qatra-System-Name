import { useListAllUsers, useAdminSetUserRole, getListAllUsersQueryKey } from "@workspace/api-client-react";
import { Shell } from "@/components/layout/Shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";

export default function AdminUsers() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [page, setPage] = useState(1);
  const [roleFilter, setRoleFilter] = useState<string>("all");

  const queryParams = { 
    limit: 50, 
    offset: (page - 1) * 50,
    ...(roleFilter !== "all" && { role: roleFilter as any }) 
  };
  
  const { data, isLoading } = useListAllUsers(queryParams, { query: { queryKey: getListAllUsersQueryKey(queryParams) } });

  const setRoleMutation = useAdminSetUserRole();

  const handleRoleChange = async (userId: string, newRole: string) => {
    try {
      await setRoleMutation.mutateAsync({ userId, data: { role: newRole as any } });
      toast({ title: "Role updated successfully" });
      queryClient.invalidateQueries({ queryKey: getListAllUsersQueryKey(queryParams) });
    } catch (e: any) {
      toast({ title: "Failed to update role", description: e.error || "Unknown error", variant: "destructive" });
    }
  };

  return (
    <Shell role="admin">
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h1 className="text-3xl font-bold tracking-tight">Users</h1>
          <div className="flex gap-2">
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder="Filter by role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Roles</SelectItem>
                <SelectItem value="admin">Admin</SelectItem>
                <SelectItem value="ngo">NGO</SelectItem>
                <SelectItem value="provider">Provider</SelectItem>
                <SelectItem value="driver">Driver</SelectItem>
                <SelectItem value="citizen">Citizen</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User ID</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center p-8 text-muted-foreground">Loading...</TableCell>
                  </TableRow>
                ) : data?.items.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center p-8 text-muted-foreground">No users found.</TableCell>
                  </TableRow>
                ) : (
                  data?.items.map(user => (
                    <TableRow key={user.userId}>
                      <TableCell className="font-medium text-xs">{user.userId.substring(0, 8)}...</TableCell>
                      <TableCell>{user.email || 'N/A'}</TableCell>
                      <TableCell>{user.firstName} {user.lastName}</TableCell>
                      <TableCell>
                        <Badge variant={user.role === 'admin' ? 'destructive' : 'secondary'}>{user.role || 'none'}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={user.status === 'approved' ? 'default' : user.status === 'pending' ? 'secondary' : 'destructive'}>{user.status}</Badge>
                      </TableCell>
                      <TableCell>
                        <Select 
                          value={user.role || "none"} 
                          onValueChange={(val) => handleRoleChange(user.userId, val)}
                          disabled={setRoleMutation.isPending}
                        >
                          <SelectTrigger className="w-[120px] h-8 text-xs">
                            <SelectValue placeholder="Change Role" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">None</SelectItem>
                            <SelectItem value="admin">Admin</SelectItem>
                            <SelectItem value="ngo">NGO</SelectItem>
                            <SelectItem value="provider">Provider</SelectItem>
                            <SelectItem value="driver">Driver</SelectItem>
                            <SelectItem value="citizen">Citizen</SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </Shell>
  );
}
