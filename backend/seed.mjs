/**
 * Seed demo data.
 *
 *   node seed.mjs <API_BASE_URL> [lat] [lng]
 *
 * Example:
 *   node seed.mjs https://abc123.execute-api.ap-south-1.amazonaws.com 29.9457 76.8161
 *
 * Posts 12 open requests scattered within roughly 6 km of the centre point,
 * across several service types, so the provider map is never empty on stage.
 */
const [, , base, latArg, lngArg] = process.argv;

if (!base) {
  console.error("Usage: node seed.mjs <API_BASE_URL> [lat] [lng]");
  process.exit(1);
}

const centre = { lat: Number(latArg ?? 29.9457), lng: Number(lngArg ?? 76.8161) };

const people = [
  ["Ramesh Kumar", "scrap"],
  ["Anjali Sharma", "scrap"],
  ["Hostel H-4 mess", "scrap"],
  ["Farhan Ahmed", "scrap"],
  ["Preeti Malhotra", "scrap"],
  ["Vikram Thakur", "scrap"],
  ["Sunita Devi", "plumber"],
  ["Rohit Bansal", "plumber"],
  ["Kavya Nair", "electrician"],
  ["Deepak Yadav", "electrician"],
  ["Sector 7 PG", "water"],
  ["Meera Joshi", "cleaning"],
];

// ~0.055 degrees is roughly 6 km at this latitude.
const jitter = () => (Math.random() - 0.5) * 0.11;
const phone = () => "9" + Math.floor(100000000 + Math.random() * 899999999);

const results = await Promise.all(
  people.map(async ([customerName, serviceType], i) => {
    const res = await fetch(`${base.replace(/\/$/, "")}/requests`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerName,
        phone: phone(),
        serviceType,
        lat: centre.lat + jitter(),
        lng: centre.lng + jitter(),
        duration: i % 5 === 0 ? "1w" : "4h",
      }),
    });
    const body = await res.json();
    return { customerName, serviceType, ok: res.ok, id: body.requestId, error: body.error };
  })
);

for (const r of results) {
  console.log(r.ok ? `  ok   ${r.serviceType.padEnd(12)} ${r.customerName}` : `  FAIL ${r.customerName}: ${r.error}`);
}
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} requests created around ${centre.lat}, ${centre.lng}`);
