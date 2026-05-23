import { useListNgoApplications, useListProviderApplications, useApproveNgoApplication, useRejectNgoApplication, useApproveProviderApplication, useRejectProviderApplication, getListNgoApplicationsQueryKey, getListProviderApplicationsQueryKey } from "@workspace/api-client-react";
import { Shell } from "@/components/layout/Shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

export default function AdminApplications() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: ngoApps, isLoading: isLoadingNgo } = useListNgoApplications(undefined, { query: { queryKey: getListNgoApplicationsQueryKey() } });
  const { data: providerApps, isLoading: isLoadingProvider } = useListProviderApplications(undefined, { query: { queryKey: getListProviderApplicationsQueryKey() } });

  const approveNgo = useApproveNgoApplication();
  const rejectNgo = useRejectNgoApplication();
  const approveProvider = useApproveProviderApplication();
  const rejectProvider = useRejectProviderApplication();

  const handleApproveNgo = async (id: string) => {
    await approveNgo.mutateAsync({ id });
    toast({ title: "Approved" });
    queryClient.invalidateQueries({ queryKey: getListNgoApplicationsQueryKey() });
  };

  const handleRejectNgo = async (id: string) => {
    await rejectNgo.mutateAsync({ id, data: { reason: "Did not meet criteria" } });
    toast({ title: "Rejected", variant: "destructive" });
    queryClient.invalidateQueries({ queryKey: getListNgoApplicationsQueryKey() });
  };

  const handleApproveProvider = async (id: string) => {
    await approveProvider.mutateAsync({ id });
    toast({ title: "Approved" });
    queryClient.invalidateQueries({ queryKey: getListProviderApplicationsQueryKey() });
  };

  const handleRejectProvider = async (id: string) => {
    await rejectProvider.mutateAsync({ id, data: { reason: "Did not meet criteria" } });
    toast({ title: "Rejected", variant: "destructive" });
    queryClient.invalidateQueries({ queryKey: getListProviderApplicationsQueryKey() });
  };

  return (
    <Shell role="admin">
      <div className="space-y-6">
        <h1 className="text-3xl font-bold tracking-tight">Applications</h1>
        
        <Tabs defaultValue="ngo">
          <TabsList>
            <TabsTrigger value="ngo">NGOs</TabsTrigger>
            <TabsTrigger value="providers">Providers</TabsTrigger>
          </TabsList>
          
          <TabsContent value="ngo" className="space-y-4 mt-4">
            {isLoadingNgo ? <div>Loading...</div> : ngoApps?.map(app => (
              <Card key={app.id}>
                <CardHeader className="flex flex-row items-start justify-between">
                  <div>
                    <CardTitle>{app.orgName}</CardTitle>
                    <p className="text-sm text-muted-foreground">{app.contactEmail} • {app.country}</p>
                  </div>
                  <Badge variant={app.status === 'pending' ? 'secondary' : app.status === 'approved' ? 'default' : 'destructive'}>
                    {app.status}
                  </Badge>
                </CardHeader>
                <CardContent>
                  <p className="text-sm mb-4">{app.description}</p>
                  {app.status === 'pending' && (
                    <div className="flex gap-2">
                      <Button onClick={() => handleApproveNgo(app.id)} disabled={approveNgo.isPending}>Approve</Button>
                      <Button variant="destructive" onClick={() => handleRejectNgo(app.id)} disabled={rejectNgo.isPending}>Reject</Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </TabsContent>
          
          <TabsContent value="providers" className="space-y-4 mt-4">
            {isLoadingProvider ? <div>Loading...</div> : providerApps?.map(app => (
              <Card key={app.id}>
                <CardHeader className="flex flex-row items-start justify-between">
                  <div>
                    <CardTitle>{app.companyName}</CardTitle>
                    <p className="text-sm text-muted-foreground">{app.contactEmail}</p>
                  </div>
                  <Badge variant={app.status === 'pending' ? 'secondary' : app.status === 'approved' ? 'default' : 'destructive'}>
                    {app.status}
                  </Badge>
                </CardHeader>
                <CardContent>
                  <p className="text-sm mb-4">{app.description}</p>
                  <div className="flex gap-2 mb-4">
                    {app.operatingModes?.map(mode => (
                      <Badge key={mode} variant="outline">{mode}</Badge>
                    ))}
                  </div>
                  {app.status === 'pending' && (
                    <div className="flex gap-2">
                      <Button onClick={() => handleApproveProvider(app.id)} disabled={approveProvider.isPending}>Approve</Button>
                      <Button variant="destructive" onClick={() => handleRejectProvider(app.id)} disabled={rejectProvider.isPending}>Reject</Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </TabsContent>
        </Tabs>
      </div>
    </Shell>
  );
}
