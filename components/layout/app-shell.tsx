"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Building2, FileText, FolderKanban, LayoutDashboard, LogOut, ShieldCheck, Users } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/primitives";
import { useAuth } from "@/features/auth/auth-provider";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, enabled: true },
  { href: "/organizations", label: "Organizaciones", icon: Building2, enabled: true },
  { href: "/projects", label: "Proyectos y Apps", icon: FolderKanban, enabled: true },
  { href: "/settings/members", label: "Miembros y Roles", icon: Users, enabled: true },
  { href: "/documents", label: "Documentos", icon: FileText, enabled: true },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { configured, loading, session, me, activeOrganization, setActiveOrganizationId, signOut } =
    useAuth();

  async function handleSignOut() {
    await signOut();
    router.push("/login");
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="hidden w-64 flex-col border-r border-slate-200 bg-white md:flex">
        <div className="flex h-16 items-center gap-2 border-b border-slate-200 px-5">
          <ShieldCheck className="h-6 w-6 text-brand-600" aria-hidden="true" />
          <span className="text-base font-semibold tracking-tight text-slate-900">AppDoc AI</span>
          <Badge variant="info" className="ml-auto">
            v1.0
          </Badge>
        </div>

        <div className="border-b border-slate-100 p-4">
          <label
            htmlFor="org-switcher"
            className="mb-1 block text-xs font-medium uppercase tracking-wider text-slate-500"
          >
            Organización activa
          </label>
          {me?.organizations.length ? (
            <select
              id="org-switcher"
              value={activeOrganization?.id ?? ""}
              onChange={(e) => setActiveOrganizationId(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-600"
            >
              {me.organizations.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name} ({org.current_user_role ?? "member"})
                </option>
              ))}
            </select>
          ) : (
            <p className="text-xs text-slate-500">Sin organización seleccionada</p>
          )}
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="Navegación principal">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            if (!item.enabled) {
              return (
                <div
                  key={item.href}
                  className="flex cursor-not-allowed items-center gap-3 rounded-md px-3 py-2 text-sm text-slate-400"
                  aria-disabled="true"
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{item.label}</span>
                </div>
              );
            }
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-brand-50 text-brand-700"
                    : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                )}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4">
          <div className="mb-2 truncate text-xs text-slate-600">
            {me?.profile.display_name || me?.email || session?.user.email || "Sesión no iniciada"}
          </div>
          {session ? (
            <Button variant="secondary" size="sm" className="w-full" onClick={handleSignOut}>
              <LogOut className="mr-2 h-3.5 w-3.5" aria-hidden="true" />
              Cerrar sesión
            </Button>
          ) : (
            <Link
              href="/login"
              className="inline-flex h-8 w-full items-center justify-center rounded-md bg-brand-600 px-3 text-xs font-medium text-white hover:bg-brand-700"
            >
              Iniciar sesión
            </Link>
          )}
        </div>
      </aside>

      <div className="flex flex-1 flex-col">
        {!configured && (
          <div className="border-b border-amber-200 bg-amber-50 px-6 py-2.5 text-xs text-amber-900">
            <strong>Modo configuración pendiente:</strong> definí{" "}
            <code>NEXT_PUBLIC_SUPABASE_URL</code> y <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> en{" "}
            <code>.env.local</code> para activar el inicio de sesión con Supabase Auth.
          </div>
        )}
        <main className="mx-auto w-full max-w-6xl flex-1 p-6">
          {loading ? (
            <div className="py-12 text-center text-sm text-slate-500">Cargando sesión…</div>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}
