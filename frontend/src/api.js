const BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

if (!BASE) {
  console.warn(
    "VITE_API_BASE_URL is not set. Copy .env.example to .env.local and paste your API URL."
  );
}

async function call(path, options = {}) {
  let res;
  try {
    res = await fetch(BASE + path, {
      headers: { "Content-Type": "application/json" },
      ...options,
    });
  } catch {
    throw new Error("Can't reach the server. Check your connection and the API URL.");
  }

  const text = await res.text();
  const data = text ? JSON.parse(text) : null;

  if (!res.ok) {
    const detail = data?.problems?.join(", ");
    throw new Error(detail || data?.error || `Request failed (${res.status})`);
  }
  return data;
}

export const createRequest = (payload) =>
  call("/requests", { method: "POST", body: JSON.stringify(payload) });

export const listNearby = ({ serviceTypes, lat, lng, radiusKm }) =>
  call(
    `/requests?serviceType=${encodeURIComponent(serviceTypes.join(","))}` +
      `&lat=${lat}&lng=${lng}&radius=${radiusKm}`
  );

export const markCompleted = (requestId, completedBy) =>
  call(`/requests/${encodeURIComponent(requestId)}/complete`, {
    method: "PATCH",
    body: JSON.stringify({ completedBy }),
  });
