import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@workspace/replit-auth-web";
import { useGetMyRole } from "@workspace/api-client-react";
import { useEffect } from "react";
import NotFound from "@/pages/not-found";

import { RoleSelect } from "@/pages/onboarding/RoleSelect";
import { PendingScreen, RejectedScreen } from "@/pages/onboarding/StatusScreens";
import ApplyNgo from "@/pages/onboarding/ApplyNgo";
import ApplyProvider from "@/pages/onboarding/ApplyProvider";
import ApplyDriver from "@/pages/onboarding/ApplyDriver";
import RegisterCitizen from "@/pages/onboarding/RegisterCitizen";

import AdminDashboard from "@/pages/admin/AdminDashboard";
import AdminApplications from "@/pages/admin/AdminApplications";
import AdminUsers from "@/pages/admin/AdminUsers";
import AdminZones from "@/pages/admin/AdminZones";
import AdminConfig from "@/pages/admin/AdminConfig";
import AdminAudit from "@/pages/admin/AdminAudit";

import NgoDashboard from "@/pages/ngo/NgoDashboard";
import NgoZones from "@/pages/ngo/NgoZones";
import NgoZoneNew from "@/pages/ngo/NgoZoneNew";
import NgoZoneDetail from "@/pages/ngo/NgoZoneDetail";
import NgoTasks from "@/pages/ngo/NgoTasks";
import NgoTaskNew from "@/pages/ngo/NgoTaskNew";
import NgoTaskDetail from "@/pages/ngo/NgoTaskDetail";
import NgoProviders from "@/pages/ngo/NgoProviders";

import ProviderDashboard from "@/pages/provider/ProviderDashboard";
import ProviderHumanitarian from "@/pages/provider/ProviderHumanitarian";
import ProviderCommercial from "@/pages/provider/ProviderCommercial";
import ProviderSubscriptions from "@/pages/provider/ProviderSubscriptions";
import ProviderDrivers from "@/pages/provider/ProviderDrivers";
import ProviderMap from "@/pages/provider/ProviderMap";

import DriverDashboard from "@/pages/driver/DriverDashboard";
import DriverTasks from "@/pages/driver/DriverTasks";
import DriverTaskDetail from "@/pages/driver/DriverTaskDetail";

import CitizenDashboard from "@/pages/citizen/CitizenDashboard";
import CitizenProviders from "@/pages/citizen/CitizenProviders";
import CitizenSubscriptions from "@/pages/citizen/CitizenSubscriptions";
import CitizenOrders from "@/pages/citizen/CitizenOrders";
import CitizenDeliveries from "@/pages/citizen/CitizenDeliveries";
import CitizenDeliveryDetail from "@/pages/citizen/CitizenDeliveryDetail";

import Notifications from "@/pages/Notifications";
import { DemoSwitcher } from "@/components/DemoSwitcher";

const queryClient = new QueryClient();

// Stubs for now
function FullScreenLoading() {
  return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
}

function RoleRouter() {
  const { data: roleProfile, isLoading } = useGetMyRole();
  const [location, setLocation] = useLocation();

  useEffect(() => {
    if (isLoading) return;
    if (!roleProfile) {
      if (location !== "/") setLocation("/");
      return;
    }

    if (roleProfile.status === "pending") {
      setLocation("/pending");
      return;
    }
    if (roleProfile.status === "rejected") {
      setLocation("/rejected");
      return;
    }

    // Redirect approved roles from the root onboarding screen to their dashboard
    if (roleProfile.status === "approved" && location === "/") {
      const dashboardRoot: Record<string, string> = {
        admin: "/admin",
        ngo: "/ngo",
        provider: "/provider",
        driver: "/driver",
        citizen: "/citizen",
      };
      const dest = roleProfile.role ? dashboardRoot[roleProfile.role] : null;
      if (dest) setLocation(dest);
    }
  }, [roleProfile, isLoading, setLocation, location]);

  if (isLoading) return <FullScreenLoading />;

  return (
    <>
    <DemoSwitcher currentRole={roleProfile?.role ?? null} />
    <Switch>
      {/* ONBOARDING ROUTES */}
      <Route path="/" component={RoleSelect} />
      <Route path="/pending" component={PendingScreen} />
      <Route path="/rejected" component={RejectedScreen} />
      <Route path="/apply/ngo" component={ApplyNgo} />
      <Route path="/apply/provider" component={ApplyProvider} />
      <Route path="/apply/driver" component={ApplyDriver} />
      <Route path="/register/citizen" component={RegisterCitizen} />
      
      {/* SHARED ROUTES */}
      <Route path="/notifications" component={Notifications} />

      {/* ADMIN ROUTES */}
      {roleProfile?.role === "admin" && <Route path="/admin" component={AdminDashboard} />}
      {roleProfile?.role === "admin" && <Route path="/admin/applications" component={AdminApplications} />}
      {roleProfile?.role === "admin" && <Route path="/admin/users" component={AdminUsers} />}
      {roleProfile?.role === "admin" && <Route path="/admin/zones" component={AdminZones} />}
      {roleProfile?.role === "admin" && <Route path="/admin/config" component={AdminConfig} />}
      {roleProfile?.role === "admin" && <Route path="/admin/audit" component={AdminAudit} />}
      
      {/* NGO ROUTES */}
      {roleProfile?.role === "ngo" && <Route path="/ngo" component={NgoDashboard} />}
      {roleProfile?.role === "ngo" && <Route path="/ngo/zones" component={NgoZones} />}
      {roleProfile?.role === "ngo" && <Route path="/ngo/zones/new" component={NgoZoneNew} />}
      {roleProfile?.role === "ngo" && <Route path="/ngo/zones/:id" component={NgoZoneDetail} />}
      {roleProfile?.role === "ngo" && <Route path="/ngo/tasks" component={NgoTasks} />}
      {roleProfile?.role === "ngo" && <Route path="/ngo/tasks/new" component={NgoTaskNew} />}
      {roleProfile?.role === "ngo" && <Route path="/ngo/tasks/:id" component={NgoTaskDetail} />}
      {roleProfile?.role === "ngo" && <Route path="/ngo/providers" component={NgoProviders} />}
      
      {/* PROVIDER ROUTES */}
      {roleProfile?.role === "provider" && <Route path="/provider" component={ProviderDashboard} />}
      {roleProfile?.role === "provider" && <Route path="/provider/humanitarian" component={ProviderHumanitarian} />}
      {roleProfile?.role === "provider" && <Route path="/provider/commercial" component={ProviderCommercial} />}
      {roleProfile?.role === "provider" && <Route path="/provider/subscriptions" component={ProviderSubscriptions} />}
      {roleProfile?.role === "provider" && <Route path="/provider/drivers" component={ProviderDrivers} />}
      {roleProfile?.role === "provider" && <Route path="/provider/map" component={ProviderMap} />}
      
      {/* DRIVER ROUTES */}
      {roleProfile?.role === "driver" && <Route path="/driver" component={DriverDashboard} />}
      {roleProfile?.role === "driver" && <Route path="/driver/tasks" component={DriverTasks} />}
      {roleProfile?.role === "driver" && <Route path="/driver/tasks/:id" component={DriverTaskDetail} />}
      
      {/* CITIZEN ROUTES */}
      {roleProfile?.role === "citizen" && <Route path="/citizen" component={CitizenDashboard} />}
      {roleProfile?.role === "citizen" && <Route path="/citizen/providers" component={CitizenProviders} />}
      {roleProfile?.role === "citizen" && <Route path="/citizen/subscriptions" component={CitizenSubscriptions} />}
      {roleProfile?.role === "citizen" && <Route path="/citizen/orders" component={CitizenOrders} />}
      {roleProfile?.role === "citizen" && <Route path="/citizen/deliveries" component={CitizenDeliveries} />}
      {roleProfile?.role === "citizen" && <Route path="/citizen/deliveries/:id" component={CitizenDeliveryDetail} />}
      
      <Route component={NotFound} />
    </Switch>
    </>
  );
}

function AuthWrapper() {
  const { isLoading, isAuthenticated, login } = useAuth();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      login();
    }
  }, [isLoading, isAuthenticated, login]);

  if (isLoading || !isAuthenticated) return <FullScreenLoading />;

  return <RoleRouter />;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <AuthWrapper />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
