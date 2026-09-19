# Aspaas — setup, deploy, and demo guide

Everything below is in order. If you follow it top to bottom you end up with a
public HTTPS URL that two different phones can open at the same time.

Rough timing: 25 minutes for a first-time AWS account, 10 minutes if your CLI is
already configured.

---

## 0. What you need before you start

| Thing | Version | Check with | If missing |
|---|---|---|---|
| Node.js | 22.x or 20.x | `node -v` | nodejs.org |
| AWS account | any | — | aws.amazon.com |
| AWS CLI | v2 | `aws --version` | `Installing the AWS CLI` in AWS docs |
| AWS SAM CLI | v1.13x+ | `sam --version` | `pip install aws-sam-cli` or the MSI/brew installer |
| A GitHub repo | — | — | push this folder to one |

Everything used here sits inside the AWS Free Tier for a hackathon's traffic.
DynamoDB on-demand, Lambda, HTTP API and Amplify Hosting all have free
allowances far above what a demo consumes. There are no paid map keys at all —
OpenStreetMap tiles are free.

---

## 1. Point the AWS CLI at your account

```bash
aws configure
```

Enter your access key, secret, and a region. **Pick a region close to your
users and use the same one everywhere.** For India: `ap-south-1` (Mumbai).

Confirm it worked:

```bash
aws sts get-caller-identity
```

If that prints your account number, you're set.

> **Which IAM permissions?** For a hackathon, an IAM user with
> `AdministratorAccess` is simplest. If your college account restricts that,
> the minimum is: CloudFormation, Lambda, API Gateway, DynamoDB, IAM role
> creation, S3 (SAM's deployment bucket), and CloudWatch Logs.

---

## 2. Deploy the backend

```bash
cd backend
sam build
sam deploy --guided
```

`sam build` installs the two AWS SDK packages into each function bundle and
stages them in `.aws-sam/`. `sam deploy --guided` asks a handful of questions —
here's what to answer:

| Prompt | Answer |
|---|---|
| Stack Name | `aspaas` |
| AWS Region | the region you configured, e.g. `ap-south-1` |
| Parameter AllowedOrigin | `*` for now (you'll tighten it in step 7) |
| Confirm changes before deploy | `N` |
| Allow SAM CLI IAM role creation | `Y` |
| Disable rollback | `N` |
| CreateRequestFunction has no authentication. Is this okay? | `y` |
| ListNearbyRequestsFunction has no authentication. Is this okay? | `y` |
| MarkCompletedFunction has no authentication. Is this okay? | `y` |
| Save arguments to configuration file | `Y` |

The "no authentication" prompts are expected — the requirements deliberately
drop auth for this scope. Answering `y` is what you want.

When it finishes you get an Outputs table. **Copy `ApiBaseUrl`.** It looks like:

```
https://a1b2c3d4e5.execute-api.ap-south-1.amazonaws.com
```

Re-deploying later is just `sam build && sam deploy` — the saved
`samconfig.toml` remembers your answers.

### What this created

- **DynamoDB table `ServiceRequests`** — on-demand billing, TTL enabled on
  `expiresAt`, plus a GSI (`serviceType-expiresAt-index`) so a provider's query
  never scans the table.
- **HTTP API** with CORS and three routes.
- **Three Lambda functions** on Node.js 22.x / arm64.
- **IAM roles** scoped so each function touches only what it needs — the list
  function has read-only access, for instance.

### Verify the TTL setting turned on

```bash
aws dynamodb describe-time-to-live --table-name ServiceRequests
```

You want `"TimeToLiveStatus": "ENABLED"` and `"AttributeName": "expiresAt"`.

---

## 3. Smoke-test the API from your terminal

Set the URL once:

```bash
export API=https://a1b2c3d4e5.execute-api.ap-south-1.amazonaws.com
```

**Create a request:**

```bash
curl -s -X POST "$API/requests" \
  -H "Content-Type: application/json" \
  -d '{"customerName":"Test User","phone":"9876543210","serviceType":"scrap","lat":29.9457,"lng":76.8161,"duration":"4h"}'
```

You should get a JSON object back with a `requestId` and an `expiresAt` about
four hours ahead.

**List nearby requests as a provider standing 1 km away:**

```bash
curl -s "$API/requests?serviceType=scrap&lat=29.95&lng=76.82&radius=20"
```

You should see `count: 1`, a `distanceKm`, a `visitOrder`, and `totalRouteKm`.

**Mark it completed** (paste the requestId from the first call):

```bash
curl -s -X PATCH "$API/requests/PASTE_ID_HERE/complete" \
  -H "Content-Type: application/json" -d '{"completedBy":"provider"}'
```

Run the list call again — it's gone. Run the PATCH a second time and you get a
`409`, which is the guard against two providers racing for the same job.

If anything fails, read the logs:

```bash
sam logs --stack-name aspaas --tail
```

---

## 4. Run the frontend locally

```bash
cd ../frontend
npm install
cp .env.example .env.local
```

Open `.env.local` and paste your API URL:

```
VITE_API_BASE_URL=https://a1b2c3d4e5.execute-api.ap-south-1.amazonaws.com
```

No trailing slash. Then:

```bash
npm run dev
```

Open http://localhost:5173. Geolocation works here because `localhost` counts
as a secure context even over plain HTTP.

> Vite only reads `.env.local` at startup. If you change the URL, restart
> `npm run dev`.

---

## 5. Push to GitHub

```bash
cd ..
git init
git add .
git commit -m "Aspaas: map-based local service marketplace"
git branch -M main
git remote add origin https://github.com/<you>/aspaas.git
git push -u origin main
```

`.gitignore` already excludes `node_modules`, `dist`, `.env.local`,
`.aws-sam` and `samconfig.toml`.

---

## 6. Deploy the frontend to Amplify Hosting

1. AWS console → **Amplify** → **Create new app** → **GitHub**.
2. Authorise GitHub, pick your repo and the `main` branch.
3. Amplify detects `amplify.yml` at the repo root and the `frontend` app root.
   If it asks for the app root manually, enter `frontend`.
4. **Environment variables** — this is the step people miss. Add:

   | Name | Value |
   |---|---|
   | `VITE_API_BASE_URL` | your `ApiBaseUrl` from step 2 |

   Vite bakes env vars in at build time, so this must exist *before* the build
   runs. If you add it later, hit **Redeploy this version**.
5. Save and deploy. Two to three minutes.

You get a URL like `https://main.d2abc123xyz.amplifyapp.com`. That's HTTPS by
default, which is what makes the browser Geolocation API work on phones.

---

## 7. Lock CORS to your real origin

While you were testing, the API accepted calls from anywhere. Tighten it:

```bash
cd backend
sam deploy --parameter-overrides AllowedOrigin=https://main.d2abc123xyz.amplifyapp.com
```

Reload the app and post a request to confirm it still works. If you get CORS
errors in the browser console, the value doesn't match exactly — it must
include `https://`, have no trailing slash, and match the Amplify domain
character for character.

---

## 8. Seed demo data

Do this an hour before you present, not the night before — the default window
is four hours and the pins delete themselves.

```bash
cd backend
node seed.mjs https://a1b2c3d4e5.execute-api.ap-south-1.amazonaws.com 29.9457 76.8161
```

Pass the lat/lng of **the room you're presenting in**, so the pins cluster
around the judges' actual location. Twelve requests across scrap, plumber,
electrician, water and cleaning.

---

## 9. Configuration reference

Everything configurable, in one place.

**Backend — CloudFormation parameter**

| Parameter | Default | What it does |
|---|---|---|
| `AllowedOrigin` | `*` | The origin allowed to call the API, used for both API Gateway CORS and the `Access-Control-Allow-Origin` header the Lambdas return. |

**Backend — Lambda environment variables** (set automatically by the template)

| Variable | Value |
|---|---|
| `TABLE_NAME` | `ServiceRequests` |
| `SERVICE_INDEX_NAME` | `serviceType-expiresAt-index` |
| `ALLOWED_ORIGIN` | mirrors the parameter above |

**Frontend — build-time environment variable**

| Variable | Where to set it |
|---|---|
| `VITE_API_BASE_URL` | `frontend/.env.local` locally; Amplify console env vars for the hosted build |

**Values you may want to change in code**

| What | Where |
|---|---|
| Default search radius (20 km) | `backend/src/list-nearby-requests.mjs`, `DEFAULT_RADIUS_KM` |
| Availability windows (4h / 1w / 1m) | `backend/src/create-request.mjs`, `WINDOWS` |
| Service list shown in the UI | `frontend/src/ui.jsx`, `SERVICES` |
| Map centre when location is refused | `frontend/src/ui.jsx`, `FALLBACK_CENTER` |
| Provider auto-refresh interval (15 s) | `frontend/src/screens/Provider.jsx`, `REFRESH_MS` |

---

## 10. Demo script

Two devices. Phone A is the customer, phone B (or a laptop) is the provider.
Both open the same Amplify URL.

1. **Phone B** → "I provide a service" → select Scrap pickup → allow location →
   "Show me nearby jobs". Seeded pins appear, numbered in visiting order, with a
   dashed route and the 20 km ring.
2. **Phone A** → "I need a service" → Scrap pickup → allow location → "Next 4
   hours" → name and phone → "Post request".
3. **Phone B** — within 15 seconds the new pin appears and the route renumbers
   around it. (Tap the gear icon and back in if you want it instantly.)
4. **Phone B** — tap the new job. Show the phone number as a real tap-to-call
   link. Tap **Mark collected**.
5. **Phone B** — the pin vanishes. **Phone A** — the request is gone too.
6. Close on the countdown: the pin would have deleted itself at the timestamp
   shown, with no cron job anywhere in the system.

Rehearse this five times. The failure mode at every hackathon is a denied
location permission on a phone nobody tested.

---

## 11. Troubleshooting

**"Can't reach the server."**
`VITE_API_BASE_URL` is unset or wrong. Open the browser console — if the URL in
the failed request says `undefined`, the env var never reached the build.

**CORS error in the console.**
`AllowedOrigin` doesn't match your Amplify domain exactly. Re-run step 7. While
debugging you can set it back to `*`.

**Location permission denied on a phone.**
Both the browser *and* the phone's OS must allow it. On iOS: Settings → Safari →
Location. The app falls back to a draggable pin, so the demo still works — say
so out loud rather than fighting it.

**Provider sees nothing.**
Three usual causes: their selected service doesn't match what the customer
posted; they're further away than the radius; or the seeded data expired. Check
with the curl call from step 3 — if curl returns rows and the app doesn't, it's
a frontend problem, not a backend one.

**An expired pin is still in the table.**
Expected. DynamoDB TTL typically deletes within 48 hours, not instantly — it's a
background process. That's exactly why `list-nearby-requests` filters on
`expiresAt > now` in the query itself rather than trusting TTL. The item may
linger in the table; it will never appear in the app.

**`sam build` fails on Windows.**
Use `sam build --use-container` (needs Docker), or run it inside WSL.

---

## 12. Cost and teardown

A demo's worth of traffic costs effectively nothing, but nothing is not zero
forever. When you're done:

```bash
cd backend
sam delete --stack-name aspaas
```

Then delete the Amplify app from the console. That removes the table, the
functions, the API and the hosting.
