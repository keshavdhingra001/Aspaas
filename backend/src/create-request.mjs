import { randomUUID } from "node:crypto";
import { PutCommand } from "@aws-sdk/lib-dynamodb";
import { ddb, TABLE, ok, fail, parseBody, nowSeconds, isNum } from "./lib/common.mjs";

// Availability windows the client may ask for, in seconds.
const WINDOWS = {
  "4h": 4 * 60 * 60,
  "1w": 7 * 24 * 60 * 60,
  "1m": 30 * 24 * 60 * 60,
};

export const handler = async (event) => {
  let body;
  try {
    body = parseBody(event);
  } catch (e) {
    return fail(400, e.message);
  }

  const customerName = String(body.customerName ?? "").trim();
  const phone = String(body.phone ?? "").trim();
  const serviceType = String(body.serviceType ?? "").trim().toLowerCase();
  const { lat, lng, duration } = body;

  const problems = [];
  if (!customerName) problems.push("customerName is required");
  if (!/^[0-9+\-\s]{7,16}$/.test(phone)) problems.push("phone looks invalid");
  if (!serviceType) problems.push("serviceType is required");
  if (!isNum(lat) || lat < -90 || lat > 90) problems.push("lat must be -90..90");
  if (!isNum(lng) || lng < -180 || lng > 180) problems.push("lng must be -180..180");
  if (!WINDOWS[duration]) problems.push("duration must be one of 4h, 1w, 1m");
  if (problems.length) return fail(400, "Validation failed", { problems });

  const createdAt = nowSeconds();
  const item = {
    requestId: randomUUID(),
    customerName,
    phone,
    serviceType,
    lat,
    lng,
    createdAt,
    // DynamoDB TTL reads this attribute and deletes the item after it passes.
    expiresAt: createdAt + WINDOWS[duration],
    status: "open",
  };

  await ddb.send(new PutCommand({ TableName: TABLE, Item: item }));
  return ok(item, 201);
};
