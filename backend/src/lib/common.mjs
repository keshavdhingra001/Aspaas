import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";

const base = new DynamoDBClient({});

export const ddb = DynamoDBDocumentClient.from(base, {
  marshallOptions: { removeUndefinedValues: true },
});

export const TABLE = process.env.TABLE_NAME;
export const INDEX = process.env.SERVICE_INDEX_NAME || "serviceType-expiresAt-index";

const CORS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": (process.env.ALLOWED_ORIGIN || "*").replace(/\/$/, ""),
  "Access-Control-Allow-Headers": "content-type",
  "Access-Control-Allow-Methods": "GET,POST,PATCH,OPTIONS",
};

export const ok = (body, statusCode = 200) => ({
  statusCode,
  headers: CORS,
  body: JSON.stringify(body),
});

export const fail = (statusCode, message, extra = {}) =>
  ok({ error: message, ...extra }, statusCode);

export const nowSeconds = () => Math.floor(Date.now() / 1000);

/** Parse an API Gateway HTTP API body (handles base64 and empty bodies). */
export function parseBody(event) {
  if (!event.body) return {};
  const raw = event.isBase64Encoded
    ? Buffer.from(event.body, "base64").toString("utf8")
    : event.body;
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error("Body is not valid JSON");
  }
}

export { haversineKm, nearestNeighbourOrder, round2, isNum } from "./geo.mjs";
