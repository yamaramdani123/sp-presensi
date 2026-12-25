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
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.10] bg-white/[0.04] text-cyan-300 shadow-[0_0_20px_rgba(6,182,212,0.12)]">
        <GraduationCap className="h-[18px] w-[18px]" />
      </div>
      <div className="min-w-0">
        <p className="truncate text-[13px] font-semibold leading-tight tracking-tight text-foreground">SDN Pasawahan 1</p>
        <p className="truncate text-[11px] text-muted-foreground">Sistem Presensi Siswa</p>
      </div>
    </div>
  );

  const navList = (
    <nav className="flex flex-col gap-1" aria-label="Navigasi utama">
      <p className="px-3 pb-2 pt-4 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#64748B]">
        Menu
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
              "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors",
              active
                ? "bg-white/[0.06] text-foreground shadow-[inset_0_0_0_1px_rgba(139,92,246,0.22),0_0_18px_rgba(99,102,241,0.08)]"
                : "text-[#94A3B8] hover:bg-white/[0.04] hover:text-foreground"
            )}
          >
            <span
              className={cn(
                "absolute left-0 top-1/2 h-4 w-[2px] -translate-y-1/2 rounded-full transition-opacity",
                active ? "bg-cyan-400 opacity-100 shadow-[0_0_10px_rgba(34,211,238,0.9)]" : "opacity-0"
              )}
            />
            <Icon className={cn("h-4 w-4 shrink-0", active ? "text-cyan-300" : "text-[#64748B] group-hover:text-[#94A3B8]")} />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  const sidebarFooter = (
    <div className="border-t border-white/[0.06] p-3">
      <div className="flex items-center gap-2.5 rounded-lg px-2.5 py-2">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#131924] text-[#94A3B8] ring-1 ring-inset ring-white/[0.08]">
          <UserCircle className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12px] font-medium text-foreground">{displayName}</p>
          <p className="truncate text-[11px] text-muted-foreground">{ROLE_LABEL[role]}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={handleLogout}
        disabled={loggingOut}
        className="mt-1 flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[12px] font-medium text-[#94A3B8] transition-colors hover:bg-white/[0.04] hover:text-foreground disabled:opacity-50"
      >
        <LogOut className="h-4 w-4" />
        <span>{loggingOut ? "Keluar..." : "Keluar"}</span>
      </button>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background">
      {/* Sidebar desktop */}
      <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col border-r border-white/[0.08] bg-[#070B16]/70 backdrop-blur-xl lg:flex">
        <div className="flex h-16 items-center border-b border-white/[0.08] px-5">{brand}</div>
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
            className="absolute inset-0 bg-black/60 backdrop-blur-[2px]"
          />
          <aside className="relative flex h-full w-72 max-w-[85vw] flex-col border-r border-white/[0.08] bg-[#070B16]/90 backdrop-blur-xl">
            <div className="flex h-16 items-center justify-between border-b border-white/[0.08] px-5">
              {brand}
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-white/[0.05] hover:text-foreground"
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
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b border-white/[0.08] bg-[#070B16]/70 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg p-2 text-secondary-foreground hover:bg-white/[0.05] lg:hidden"
            aria-label="Buka menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[15px] font-semibold tracking-tight text-foreground sm:text-base">{title}</h1>
            {subtitle && <p className="truncate text-[12px] text-muted-foreground">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-2">
            {role === "guru" && <GuardianNotesPending />}
            {role === "admin" && <AdminNotifications />}
            <div className="hidden items-center gap-2.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1.5 backdrop-blur-md sm:flex">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/[0.05] text-[#94A3B8] ring-1 ring-inset ring-white/[0.08]">
                <UserCircle className="h-3.5 w-3.5" />
              </span>
              <span className="max-w-32 truncate text-[12px] font-medium text-foreground">{displayName}</span>
              <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1520px] flex-1 p-4 pb-24 sm:p-6 lg:p-8 lg:pb-8">
          {children}
        </main>
      </div>

      {/* Navigasi bawah mobile */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-white/[0.08] bg-[#070B16]/85 px-1 py-1.5 backdrop-blur-xl lg:hidden" aria-label="Navigasi cepat">
        {items.slice(0, 4).map((item) => {
          const Icon = item.icon;
          const active = isActive(pathname, item);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex min-w-0 flex-1 flex-col items-center gap-1 rounded-lg py-1.5 text-[10px] font-medium transition-colors",
                active ? "text-cyan-300" : "text-muted-foreground"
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
