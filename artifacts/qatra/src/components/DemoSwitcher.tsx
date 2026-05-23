import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { getGetMyRoleQueryKey } from "@workspace/api-client-react";
import { Zap, ChevronUp, ChevronDown, Loader2 } from "lucide-react";

const ROLES = [
  { key: "admin",    label: "Admin",    emoji: "🛡️", color: "bg-purple-600 hover:bg-purple-700", redirectTo: "/admin" },
  { key: "ngo",      label: "NGO",      emoji: "🌍", color: "bg-blue-600 hover:bg-blue-700",   redirectTo: "/ngo" },
  { key: "provider", label: "Provider", emoji: "🚛", color: "bg-orange-600 hover:bg-orange-700", redirectTo: "/provider" },
  { key: "driver",   label: "Driver",   emoji: "📦", color: "bg-green-600 hover:bg-green-700", redirectTo: "/driver" },
  { key: "citizen",  label: "Citizen",  emoji: "💧", color: "bg-cyan-600 hover:bg-cyan-700",   redirectTo: "/citizen" },
] as const;

export function DemoSwitcher({ currentRole }: { currentRole?: string | null }) {
  const [open, setOpen] = useState(false);
  const [switching, setSwitching] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const [, navigate] = useLocation();

  async function switchRole(role: string, redirectTo: string) {
    setSwitching(role);
    try {
      const res = await fetch(
        `${import.meta.env.BASE_URL}api/demo/switch/${role}`.replace(/\/\//g, "/"),
        { method: "POST", credentials: "include" }
      );
      if (!res.ok) throw new Error("Switch failed");
      await queryClient.invalidateQueries({ queryKey: getGetMyRoleQueryKey() });
      setOpen(false);
      navigate(redirectTo);
    } catch {
      alert("Role switch failed — please try again.");
    } finally {
      setSwitching(null);
    }
  }

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-2">
      {open && (
        <div className="flex flex-col gap-1.5 items-end">
          {ROLES.map(r => (
            <button
              key={r.key}
              onClick={() => switchRole(r.key, r.redirectTo)}
              disabled={!!switching}
              data-testid={`demo-switch-${r.key}`}
              className={`
                flex items-center gap-2 px-3 py-2 rounded-full text-sm font-semibold text-white shadow-lg
                transition-all duration-150 disabled:opacity-60
                ${r.color}
                ${currentRole === r.key ? "ring-2 ring-white ring-offset-2 ring-offset-transparent" : ""}
              `}
            >
              {switching === r.key ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <span>{r.emoji}</span>
              )}
              {r.label}
              {currentRole === r.key && (
                <span className="text-xs opacity-75 font-normal">(current)</span>
              )}
            </button>
          ))}
        </div>
      )}

      <button
        onClick={() => setOpen(v => !v)}
        className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-gray-900 hover:bg-gray-800 text-white text-sm font-semibold shadow-xl transition-all duration-150 border border-white/10"
        data-testid="demo-switcher-toggle"
        title="Quick role switcher — Demo mode"
      >
        <Zap className="h-4 w-4 text-yellow-400" />
        <span>Demo</span>
        {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
      </button>
    </div>
  );
}
