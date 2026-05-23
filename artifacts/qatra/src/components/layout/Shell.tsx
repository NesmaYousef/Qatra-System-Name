import { Link, useLocation } from "wouter";
import { useAuth } from "@workspace/replit-auth-web";
import { LogOut, Bell, Menu, Activity } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useGetCurrentAuthUser, useGetMyRole, useListNotifications } from "@workspace/api-client-react";
import { OfflineBanner } from "@/components/driver/OfflineBanner";
import { CitizenOfflineBanner } from "@/components/citizen/CitizenOfflineBanner";

export function Shell({ children, role }: { children: React.ReactNode; role: string }) {
  const { logout } = useAuth();
  const { data: userEnv } = useGetCurrentAuthUser();
  const { data: roleProfile } = useGetMyRole();
  const { data: notifications } = useListNotifications({ unreadOnly: true });
  const unreadCount = notifications?.length ?? 0;

  const user = userEnv?.user;
  
  const navItems = getNavItems(role);

  return (
    <div className="min-h-screen flex flex-col bg-muted/30">
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-14 max-w-screen-2xl items-center">
          <div className="mr-4 hidden md:flex">
            <Link href={`/${role}`} className="mr-6 flex items-center space-x-2">
              <Activity className="h-6 w-6 text-primary" />
              <span className="hidden font-bold sm:inline-block tracking-tight text-lg">
                QATRA <span className="text-muted-foreground font-normal text-sm ml-2 uppercase">{role}</span>
              </span>
            </Link>
            <nav className="flex items-center space-x-6 text-sm font-medium">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="transition-colors hover:text-foreground/80 text-foreground/60"
                >
                  {item.title}
                </Link>
              ))}
            </nav>
          </div>
          
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" className="mr-2 px-0 text-base hover:bg-transparent focus-visible:bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0 md:hidden">
                <Menu className="h-6 w-6" />
                <span className="sr-only">Toggle Menu</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="pr-0">
              <div className="px-7 flex flex-col space-y-4">
                <Link href={`/${role}`} className="flex items-center space-x-2">
                  <Activity className="h-6 w-6 text-primary" />
                  <span className="font-bold">QATRA</span>
                </Link>
                <div className="flex flex-col space-y-3">
                  {navItems.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      {item.title}
                    </Link>
                  ))}
                </div>
              </div>
            </SheetContent>
          </Sheet>

          <div className="flex flex-1 items-center justify-between space-x-2 md:justify-end">
            <div className="w-full flex-1 md:w-auto md:flex-none">
            </div>
            <nav className="flex items-center space-x-2">
              <Button variant="ghost" size="icon" asChild>
                <Link href="/notifications" className="relative">
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-[9px] font-bold text-destructive-foreground leading-none">
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  )}
                  <span className="sr-only">Notifications</span>
                </Link>
              </Button>
              <div className="hidden sm:flex flex-col items-end mr-4 ml-4">
                <span className="text-sm font-medium leading-none">{user?.firstName || "User"}</span>
                <span className="text-xs text-muted-foreground">{roleProfile?.status}</span>
              </div>
              <Button variant="ghost" size="icon" onClick={() => logout()}>
                <LogOut className="h-4 w-4" />
                <span className="sr-only">Log out</span>
              </Button>
            </nav>
          </div>
        </div>
      </header>
      {role === "driver" && <OfflineBanner />}
      {role === "citizen" && <CitizenOfflineBanner />}
      <main className="flex-1 container max-w-screen-2xl py-6">
        {children}
      </main>
    </div>
  );
}

function getNavItems(role: string) {
  switch (role) {
    case "admin":
      return [
        { title: "Dashboard", href: "/admin" },
        { title: "Applications", href: "/admin/applications" },
        { title: "Users", href: "/admin/users" },
        { title: "Zones", href: "/admin/zones" },
        { title: "Config", href: "/admin/config" },
        { title: "Audit Log", href: "/admin/audit" },
      ];
    case "ngo":
      return [
        { title: "Dashboard", href: "/ngo" },
        { title: "Zones", href: "/ngo/zones" },
        { title: "Tasks", href: "/ngo/tasks" },
        { title: "Providers", href: "/ngo/providers" },
      ];
    case "provider":
      return [
        { title: "Home", href: "/provider" },
        { title: "Humanitarian", href: "/provider/humanitarian" },
        { title: "Commercial", href: "/provider/commercial" },
        { title: "Drivers", href: "/provider/drivers" },
        { title: "Map", href: "/provider/map" },
      ];
    case "driver":
      return [
        { title: "Dashboard", href: "/driver" },
        { title: "Tasks", href: "/driver/tasks" },
      ];
    case "citizen":
      return [
        { title: "Home", href: "/citizen" },
        { title: "Providers", href: "/citizen/providers" },
        { title: "Subscriptions", href: "/citizen/subscriptions" },
        { title: "Orders", href: "/citizen/orders" },
        { title: "Deliveries", href: "/citizen/deliveries" },
      ];
    default:
      return [];
  }
}
