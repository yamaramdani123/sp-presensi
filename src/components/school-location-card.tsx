"use client";

import { GpsIndicator } from "@/components/gps-indicator";
import { useGps } from "@/lib/use-gps";
import type { GpsState } from "@/lib/use-gps";

export type SchoolLocation = {
  latitude: number;
  longitude: number;
  radiusMeters: number;
};

export function useSchoolLocation(school: SchoolLocation | null, watch = true) {
  return useGps(school, watch);
}

export function SchoolLocationCard({
  gps,
  radiusMeters,
  onRefresh,
}: {
  gps: GpsState;
  radiusMeters: number;
  onRefresh: () => void;
}) {
  return <GpsIndicator gps={gps} radiusMeters={radiusMeters} onRefresh={onRefresh} />;
}
