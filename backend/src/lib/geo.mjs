/**
 * Pure geo helpers — no AWS imports, so they can be unit-tested with plain node.
 */
/**
 * Great-circle distance in kilometres between two lat/lng points.
 * Straight-line, not driving distance — intentional for this scope.
 */
export function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371; // mean earth radius, km
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/**
 * Greedy nearest-neighbour visiting order.
 * O(n^2) — completely fine for the 15-20 open requests this app targets.
 * Returns the same objects, re-ordered, each with `legKm` (distance from the
 * previous stop) and `distanceKm` (straight-line distance from the provider).
 */
export function nearestNeighbourOrder(startLat, startLng, points) {
  const remaining = [...points];
  const route = [];
  let curLat = startLat;
  let curLng = startLng;

  while (remaining.length) {
    let bestIdx = 0;
    let bestKm = Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const km = haversineKm(curLat, curLng, remaining[i].lat, remaining[i].lng);
      if (km < bestKm) {
        bestKm = km;
        bestIdx = i;
      }
    }
    const [next] = remaining.splice(bestIdx, 1);
    route.push({ ...next, legKm: round2(bestKm) });
    curLat = next.lat;
    curLng = next.lng;
  }

  return route.map((r, i) => ({ ...r, visitOrder: i + 1 }));
}

export const round2 = (n) => Math.round(n * 100) / 100;

export const isNum = (v) => typeof v === "number" && Number.isFinite(v);
