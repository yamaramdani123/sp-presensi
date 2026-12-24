import { Badge, statusBadgeVariant, statusLabel } from "@/components/ui/badge";

export function StatusBadge({ status }: { status: string }) {
  return <Badge variant={statusBadgeVariant(status)}>{statusLabel(status)}</Badge>;
}
