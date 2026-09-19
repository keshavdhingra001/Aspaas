# Aspaas — map-based customer to service provider mapper with auto route optimization

A map-based platform connecting customers who need a local service (scrap
pickup, plumbing, electrical work) with nearby providers. Customers drop a pin
with an expiry; providers see only the open, non-expired requests for services
they actually offer, already sorted into an efficient visiting order.

**Setup and deployment: [SETUP.md](./SETUP.md)**

---

## Stack

| Layer | Choice |
|---|---|
| Frontend | React 18 + Vite 5 |
| Maps | Leaflet 1.9.4 with OpenStreetMap tiles — no API key, no billing |
| Hosting | AWS Amplify Hosting (HTTPS by default) |
| API | Amazon API Gateway **HTTP API** |
| Compute | AWS Lambda, Node.js 22.x, arm64 |
| Database | Amazon DynamoDB, on-demand, TTL enabled |
| Infrastructure | AWS SAM (`backend/template.yaml`) |

Leaflet is pinned to **1.9.4**, the current stable line. Leaflet 2.x exists only
as an alpha; don't take it mid-build.

Node.js 22.x is used because 20.x reaches end of support on 30 April 2026.

---

## Layout

```
aspaas/
├── amplify.yml                     Amplify Hosting build settings
├── SETUP.md                        step-by-step deploy guide
├── backend/
│   ├── template.yaml               SAM: table, GSI, TTL, HTTP API, 3 functions
│   ├── seed.mjs                    posts 12 demo requests
│   ├── test-geo.mjs                unit test: node test-geo.mjs
│   └── src/
│       ├── package.json            @aws-sdk/client-dynamodb, lib-dynamodb
│       ├── create-request.mjs      POST   /requests
│       ├── list-nearby-requests.mjs GET   /requests
│       ├── mark-completed.mjs      PATCH  /requests/{id}/complete
│       └── lib/
│           ├── geo.mjs             Haversine + nearest-neighbour (pure, testable)
│           └── common.mjs          DynamoDB client, CORS, validation helpers
└── frontend/
    ├── .env.example                copy to .env.local
    └── src/
        ├── App.jsx                 role routing and flow state
        ├── api.js                  the three API calls
        ├── ui.jsx                  service list, shared components, formatters
        ├── useGeolocation.js       geolocation with a manual-pin fallback
        ├── components/MapView.jsx  Leaflet wrapper: pins, route, radius ring
        └── screens/
            ├── Customer.jsx        pick service → place & time → live request
            └── Provider.jsx        setup → map + list → job detail
```

---

## API

### `POST /requests`

```json
{
  "customerName": "Ramesh Kumar",
  "phone": "9876543210",
  "serviceType": "scrap",
  "lat": 29.9457,
  "lng": 76.8161,
  "duration": "4h"
}
```

`duration` is one of `4h`, `1w`, `1m`. The server converts it to an absolute
`expiresAt` epoch — the client never sends a timestamp. Returns `201` with the
stored item.

### `GET /requests?serviceType=scrap&lat=29.95&lng=76.82&radius=20`

`serviceType` accepts a comma-separated list, since a provider may offer
several. Returns requests that are open, unexpired, matching, and inside the
radius — already ordered:

```json
{
  "count": 2,
  "radiusKm": 20,
  "totalRouteKm": 1.83,
  "requests": [
    { "requestId": "…", "customerName": "Ramesh Kumar", "phone": "…",
      "serviceType": "scrap", "lat": 29.95, "lng": 76.82,
      "expiresAt": 1758211260, "distanceKm": 0.62, "legKm": 0.62, "visitOrder": 1 }
  ]
}
```

`distanceKm` is straight-line from the provider. `legKm` is the hop from the
previous stop. `visitOrder` is what the map pins and the list both render.

### `PATCH /requests/{requestId}/complete`

Body `{"completedBy": "provider"}` is optional. Returns the updated item, or
`409` if the request was already completed — a conditional write, so two
providers tapping at once can't both win.

---

## Design decisions worth defending in a pitch

**DynamoDB over a relational database, specifically for TTL.** Expired pins
delete themselves from the `expiresAt` attribute with zero extra code: no cron,
no EventBridge rule, no Step Function. The whole "expiry" requirement costs one
line of infrastructure config.

**But reads never trust TTL.** DynamoDB deletes TTL items within about 48 hours,
not instantly. So `list-nearby-requests` puts `expiresAt > now` in the *key
condition* of the query. Expired pins are invisible the second they expire,
regardless of when the background deleter gets around to them.

**A GSI on `serviceType`, not a scan.** Partition key `serviceType`, sort key
`expiresAt`. A provider's query reads only their own service's unexpired items.
This is the difference between a design that works at 20 requests and one that
works at 20,000.

**HTTP API, not REST API.** Lower cost and lower latency, and REST's extra
features (API keys, usage plans, request validators) aren't needed here. AWS
recommends HTTP APIs for straightforward Lambda proxying.

**Haversine, not a routing API.** Straight-line distance is honest at a 20 km
radius with a handful of points, and it removes a paid third-party dependency
from the demo's critical path.

**Nearest-neighbour, not true TSP.** Optimal solving is pointless overhead at
this scale. The greedy walk is about fifteen lines, runs in microseconds, and
produces a visibly sensible round.

**divIcon markers, not Leaflet's default marker.** Leaflet's default marker
images 404 under every bundler unless you patch the icon paths. Using `divIcon`
sidesteps the problem and lets the pins carry their visit number.

---

## Out of scope, deliberately

Authentication, payments, real driving-distance routing, push notifications, an
admin dashboard, and scheduled cleanup jobs. All are reasonable roadmap items;
none add visible value to a two-day build.

---

## Tests

```bash
cd backend && node test-geo.mjs
```

Checks the Haversine distance against a known city pair and asserts the
nearest-neighbour ordering visits the closest points first.
