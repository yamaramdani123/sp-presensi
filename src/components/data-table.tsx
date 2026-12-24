"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { EmptyState, LoadingState } from "@/components/ui-state";
import { cn } from "@/lib/utils";

export type TableColumn<T> = {
  key: string;
  header: string;
  className?: string;
  render: (row: T) => React.ReactNode;
};

export function DataTable<T extends object>({
  rows,
  columns,
  searchKeys,
  searchPlaceholder = "Cari data...",
  filters,
  toolbar,
  loading = false,
  emptyTitle = "Belum ada data",
  emptyDescription,
  pageSize = 10,
  rowKey,
  className,
}: {
  rows: T[];
  columns: TableColumn<T>[];
  searchKeys?: (keyof T)[];
  searchPlaceholder?: string;
  filters?: React.ReactNode;
  toolbar?: React.ReactNode;
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  pageSize?: number;
  rowKey?: (row: T, index: number) => string;
  className?: string;
}) {
  const [query, setQuery] = React.useState("");
  const [page, setPage] = React.useState(1);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || !searchKeys?.length) return rows;
    return rows.filter((row) =>
      searchKeys.some((key) => {
        const value = row[key];
        return value !== null && value !== undefined && String(value).toLowerCase().includes(q);
      })
    );
  }, [rows, query, searchKeys]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = Math.min(page, totalPages);
  const pageRows = filtered.slice((current - 1) * pageSize, current * pageSize);
  const start = filtered.length === 0 ? 0 : (current - 1) * pageSize + 1;
  const end = Math.min(current * pageSize, filtered.length);

  return (
    <div className={cn("rounded-xl border border-border bg-card soft-shadow", className)}>
      {(searchKeys || filters || toolbar) && (
        <div className="flex flex-wrap items-center gap-2.5 border-b border-border p-4">
          {searchKeys && (
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => { setQuery(e.target.value); setPage(1); }}
                placeholder={searchPlaceholder}
                className="pl-9"
              />
            </div>
          )}
          {filters}
          {toolbar && <div className="ml-auto flex flex-wrap items-center gap-2">{toolbar}</div>}
        </div>
      )}

      {loading ? (
        <LoadingState className="rounded-none border-0" />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={emptyTitle}
          description={emptyDescription}
          className="rounded-none border-0"
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                {columns.map((col) => (
                  <th key={col.key} className={col.className}>{col.header}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pageRows.map((row, idx) => (
                <tr key={rowKey ? rowKey(row, idx) : "id" in row && typeof row.id === "string" ? row.id : idx}>
                  {columns.map((col) => (
                    <td key={col.key} className={col.className}>{col.render(row)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-3 text-xs text-muted-foreground">
        <span>
          Menampilkan {start}–{end} dari {filtered.length} data
        </span>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={current <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft className="h-3.5 w-3.5" /> Sebelumnya
          </Button>
          <span className="tabular-nums font-medium text-foreground">
            {current} / {totalPages}
          </span>
          <Button
            size="sm"
            variant="outline"
            disabled={current >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            Berikutnya <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
