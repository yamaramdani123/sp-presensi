/**
 * Haversine distance in meters between two lat/lng points.
 * Used on server-side for attendance validation.
 */
export function haversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000; // Earth radius in meters
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export type RadiusCheckResult = {
  distanceMeters: number;
  isWithinRadius: boolean;
  status: "HADIR" | "PERLU_VERIFIKASI";
};

export function evaluateRadius(params: {
  userLat: number;
  userLng: number;
  schoolLat: number;
  schoolLng: number;
  radiusMeters: number;
}): RadiusCheckResult {
  const distanceMeters = haversineDistanceMeters(
    params.userLat,
    params.userLng,
    params.schoolLat,
    params.schoolLng
  );
  const isWithinRadius = distanceMeters <= params.radiusMeters;
  return {
    distanceMeters: Math.round(distanceMeters * 100) / 100,
    isWithinRadius,
    status: isWithinRadius ? "HADIR" : "PERLU_VERIFIKASI",
  };
}
