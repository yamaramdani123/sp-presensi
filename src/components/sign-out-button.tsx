"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

export function SignOutButton({ variant = "outline", iconOnly = false, className = "" }: { variant?: "outline" | "ghost"; iconOnly?: boolean; className?: string }) {
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);

  async function signOut() {
    setLoading(true);
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
    setLoading(false);
  }

  return (
    <Button type="button" variant={variant} onClick={signOut} disabled={loading} className={`${iconOnly ? "" : "w-full justify-start gap-2"} ${className}`} aria-label="Keluar">
      <LogOut className="h-4 w-4" /> {!iconOnly && "Keluar"}
    </Button>
  );
}
