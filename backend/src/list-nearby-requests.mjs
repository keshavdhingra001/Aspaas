import { QueryCommand } from "@aws-sdk/lib-dynamodb";
import {
  ddb,
  TABLE,
  INDEX,
  ok,
  fail,
  nowSeconds,
  haversineKm,
  nearestNeighbourOrder,
  round2,
} from "./lib/common.mjs";

const DEFAULT_RADIUS_KM = 20;

export const handler = async (event) => {
  const q = event.queryStringParameters ?? {};

  const lat = Number(q.lat);
  const lng = Number(q.lng);
  const radiusKm = q.radius ? Number(q.radius) : DEFAULT_RADIUS_KM;

  // "scrap" or "scrap,plumber" — a provider may fulfil several service types.
  const serviceTypes = String(q.serviceType ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  if (!serviceTypes.length) return fail(400, "serviceType is required");
  if (!Number.isFinite(lat) || !Number.isFinite(lng))
    return fail(400, "lat and lng are required");
  if (!Number.isFinite(radiusKm) || radiusKm <= 0 || radiusKm > 200)
    return fail(400, "radius must be 1..200 km");

  const now = nowSeconds();

  // One Query per service type against the GSI.
  // Key condition drops expired items; the filter drops completed ones.
  // TTL deletion can lag by up to 48 hours, so never rely on it for correctness
  // of reads — the expiresAt key condition is what actually hides expired pins.
  const results = await Promise.all(
    serviceTypes.map((serviceType) =>
      ddb.send(
        new QueryCommand({
          TableName: TABLE,
          IndexName: INDEX,
          KeyConditionExpression: "serviceType = :st AND expiresAt > :now",
          FilterExpression: "#s = :open",
          ExpressionAttributeNames: { "#s": "status" },
          ExpressionAttributeValues: {
            ":st": serviceType,
            ":now": now,
            ":open": "open",
          },
        })
      )
    )
  );

  const seen = new Set();
  const inRadius = [];

  for (const page of results) {
    for (const item of page.Items ?? []) {
      if (seen.has(item.requestId)) continue;
      seen.add(item.requestId);

      const distanceKm = haversineKm(lat, lng, item.lat, item.lng);
      if (distanceKm > radiusKm) continue;

      inRadius.push({
        requestId: item.requestId,
        customerName: item.customerName,
        phone: item.phone,
        serviceType: item.serviceType,
        lat: item.lat,
        lng: item.lng,
        createdAt: item.createdAt,
        expiresAt: item.expiresAt,
        distanceKm: round2(distanceKm),
      });
    }
  }

  const route = nearestNeighbourOrder(lat, lng, inRadius);
  const totalKm = round2(route.reduce((sum, r) => sum + r.legKm, 0));

  return ok({
    count: route.length,
    radiusKm,
    serviceTypes,
    totalRouteKm: totalKm,
    requests: route,
  });
};
