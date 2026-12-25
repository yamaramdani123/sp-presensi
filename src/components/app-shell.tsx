"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  CalendarDays,
  Settings,
  ClipboardList,
  QrCode,
  LogOut,
  Menu,
  X,
  GraduationCap,
  ChevronDown,
  UserCircle,
  ClipboardCheck,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { AdminNotifications } from "@/components/admin-notifications";
import { GuardianNotesPending } from "@/components/guardian-notes-pending";
import { cn } from "@/lib/utils";
import type { Role } from "@/lib/types";

type NavItem = { href: string; label: string; icon: React.ComponentType<{ className?: string }>; exact?: boolean };

const NAV: Record<Role, NavItem[]> = {
  admin: [
    { href: "/admin/rekap", label: "Dashboard", icon: LayoutDashboard, exact: true },
    { href: "/admin/kalender", label: "Kalender Presensi", icon: CalendarDays },
    { href: "/admin/pengaturan", label: "Pengaturan Sistem", icon: Settings },
  ],
  guru: [
    { href: "/guru/scan", label: "Scan QR Code", icon: QrCode },
    { href: "/guru/manual", label: "Presensi Manual", icon: ClipboardList },
    { href: "/guru/kalender", label: "Kalender Presensi", icon: CalendarDays },
    { href: "/guru/rekap", label: "Laporan Presensi", icon: ClipboardCheck },
  ],
  wali_murid: [
    { href: "/wali", label: "Dashboard Wali Murid", icon: LayoutDashboard, exact: true },
  ],
};

const ROLE_LABEL: Record<Role, string> = {
  admin: "Administrator",
  guru: "Guru",
  wali_murid: "Wali Murid",
};

function isActive(pathname: string, item: NavItem) {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function AppShell({
  role,
  title,
  subtitle,
  activePath,
  userName,
  userEmail,
  children,
}: {
  role: Role;
  title: string;
  subtitle?: string;
  activePath?: string;
  userName?: string;
  userEmail?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname() || activePath || "";
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [loggingOut, setLoggingOut] = React.useState(false);
  const items = NAV[role] ?? [];
  const displayName = userName?.trim() || userEmail?.trim() || "Pengguna";

  async function handleLogout() {
    setLoggingOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  const brand = (
    <div className="flex items-center gap-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-white">
        <GraduationCap className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <p className="truncate text-[13px] font-semibold leading-tight text-foreground">SDN Pasawahan 1</p>
        <p className="truncate text-[11px] text-muted-foreground">Sistem Presensi Siswa</p>
      </div>
    </div>
  );

  const navList = (
    <nav className="flex flex-col gap-1" aria-label="Navigasi utama">
      <p className="px-3 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        Menu Utama
      </p>
      {items.map((item) => {
        const Icon = item.icon;
        const active = isActive(pathname, item);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setMobileOpen(false)}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition-colors",
              active
                ? "bg-primary text-white"
                : "text-secondary-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  const sidebarFooter = (
    <div className="border-t border-border p-3">
      <div className="flex items-center gap-2.5 rounded-lg bg-muted/60 px-3 py-2.5">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
          <UserCircle className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold text-foreground">{displayName}</p>
          <p className="truncate text-[11px] text-muted-foreground">{ROLE_LABEL[role]}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={handleLogout}
        disabled={loggingOut}
        className="mt-2 flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-status-alpa-soft hover:text-status-alpa-text disabled:opacity-50"
      >
        <LogOut className="h-4 w-4" />
        <span>{loggingOut ? "Keluar..." : "Keluar"}</span>
      </button>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background">
      {/* Sidebar desktop */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-border bg-card lg:flex">
        <div className="border-b border-border px-5 py-4">{brand}</div>
        <div className="flex-1 overflow-y-auto px-3 py-2">{navList}</div>
        {sidebarFooter}
      </aside>

      {/* Sidebar mobile */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Tutup menu"
            onClick={() => setMobileOpen(false)}
            className="absolute inset-0 bg-slate-900/40"
          />
          <aside className="relative flex h-full w-72 max-w-[85vw] flex-col bg-card shadow-xl">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              {brand}
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-2">{navList}</div>
            {sidebarFooter}
          </aside>
        </div>
      )}

      {/* Konten utama */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b border-border bg-card/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg p-2 text-secondary-foreground hover:bg-muted lg:hidden"
            aria-label="Buka menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-semibold tracking-tight text-foreground sm:text-lg">{title}</h1>
            {subtitle && <p className="truncate text-xs text-muted-foreground">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-2">
            {(role === "admin" || role === "guru") && <GuardianNotesPending />}
            {role === "admin" && <AdminNotifications />}
            <div className="hidden items-center gap-2 rounded-lg border border-border bg-background px-3 py-1.5 sm:flex">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary-soft text-primary">
                <UserCircle className="h-4 w-4" />
              </span>
              <span className="max-w-32 truncate text-xs font-medium text-foreground">{displayName}</span>
              <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1600px] flex-1 p-4 pb-24 sm:p-6 lg:p-8 lg:pb-8">
          {children}
        </main>
      </div>

      {/* Navigasi bawah mobile */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-border bg-card/95 px-1 py-1.5 backdrop-blur lg:hidden" aria-label="Navigasi cepat">
        {items.slice(0, 4).map((item) => {
          const Icon = item.icon;
          const active = isActive(pathname, item);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex min-w-0 flex-1 flex-col items-center gap-1 rounded-lg py-1.5 text-[10px] font-medium transition-colors",
                active ? "text-primary" : "text-muted-foreground"
              )}
            >
              <Icon className="h-5 w-5" />
              <span className="max-w-full truncate px-0.5">{item.label.split(" ")[0]}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={handleLogout}
          className="flex min-w-0 flex-1 flex-col items-center gap-1 rounded-lg py-1.5 text-[10px] font-medium text-muted-foreground"
        >
          <LogOut className="h-5 w-5" />
          <span>Keluar</span>
        </button>
      </nav>
    </div>
  );
}
