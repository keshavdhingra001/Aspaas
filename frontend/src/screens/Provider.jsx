import { useCallback, useEffect, useMemo, useState } from "react";
import MapView from "../components/MapView.jsx";
import { listNearby, markCompleted } from "../api.js";
import { AppBar, Banner, SERVICES, Spinner, countdown, serviceName } from "../ui.jsx";
import { useGeolocation } from "../useGeolocation.js";

const REFRESH_MS = 15000;

export function ProviderSetup({ onBack, onStart, initial }) {
  const [selected, setSelected] = useState(initial?.serviceTypes ?? ["scrap"]);
  const [radius, setRadius] = useState(initial?.radiusKm ?? 20);
  const [custom, setCustom] = useState("");
  const { coords, status, message, locate } = useGeolocation();

  useEffect(() => {
    locate();
  }, [locate]);

  const toggle = (id) =>
    setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));

  const all = useMemo(() => {
    const extra = custom.trim().toLowerCase();
    return extra && !selected.includes(extra) ? [...selected, extra] : selected;
  }, [selected, custom]);

  return (
    <div className="screen">
      <AppBar title="Set up your work" subtitle="Takes about 20 seconds" onBack={onBack} />
      <div className="scroll pad">
        <div>
          <span className="label">What do you take on?</span>
          <div className="tiles">
            {SERVICES.map((s) => {
              const on = selected.includes(s.id);
              return (
                <button key={s.id} className="tile" aria-pressed={on} onClick={() => toggle(s.id)}>
                  <span className="tile__ic" aria-hidden="true">{s.icon}</span>
                  <span className="tile__nm">{s.name}</span>
                  <span className="tile__mt">{on ? "Selected" : "Tap to add"}</span>
                </button>
              );
            })}
          </div>
          <input
            className="field"
            style={{ marginTop: 10 }}
            placeholder="Another service you offer"
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
          />
          <p className="hint">You'll only ever see requests for the services listed here.</p>
        </div>

        <div>
          <span className="label">How far will you travel? — {radius} km</span>
          <input
            className="slider"
            type="range"
            min="5"
            max="50"
            step="5"
            value={radius}
            onChange={(e) => setRadius(Number(e.target.value))}
            aria-label="Search radius in kilometres"
          />
          <div className="scale">
            <span>5 km</span>
            <span>50 km</span>
          </div>
        </div>

        <div>
          <span className="label">Your position</span>
          <Banner kind={status === "ok" ? "good" : "info"}>
            {status === "ok" && <span className="pulse" />}
            {message ||
              (coords
                ? `Located at ${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}.`
                : "Finding you…")}
          </Banner>
        </div>

        <button
          className="btn"
          disabled={!all.length || !coords}
          onClick={() => onStart({ serviceTypes: all, radiusKm: radius, me: coords })}
        >
          Show me nearby jobs
        </button>
      </div>
    </div>
  );
}

export function ProviderJobs({ config, onBack }) {
  const [jobs, setJobs] = useState(null);
  const [totalKm, setTotalKm] = useState(0);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [lastSync, setLastSync] = useState(null);

  const { serviceTypes, radiusKm, me: initialMe } = config;
  const { coords: liveCoords } = useGeolocation({ enableWatch: true });
  const me = liveCoords || initialMe;

  const load = useCallback(async () => {
    try {
      const data = await listNearby({ serviceTypes, lat: me.lat, lng: me.lng, radiusKm });
      setJobs(data.requests);
      setTotalKm(data.totalRouteKm);
      setLastSync(new Date());
      setError("");
    } catch (e) {
      setError(e.message);
      setJobs((cur) => cur ?? []);
    }
  }, [serviceTypes, radiusKm, me.lat, me.lng]);

  useEffect(() => {
    load();
    const t = setInterval(load, REFRESH_MS);
    return () => clearInterval(t);
  }, [load]);

  async function complete(job) {
    setBusy(true);
    try {
      await markCompleted(job.requestId, "provider");
      setJobs((cur) => cur.filter((j) => j.requestId !== job.requestId));
      setSelected(null);
    } catch (e) {
      setError(e.message);
      load();
    } finally {
      setBusy(false);
    }
  }

  const markers = (jobs ?? []).map((j) => ({
    lat: j.lat,
    lng: j.lng,
    label: j.visitOrder,
    selected: selected?.requestId === j.requestId,
    title: `${j.customerName} — ${j.distanceKm} km`,
    onClick: () => setSelected(j),
  }));

  const route = [[me.lat, me.lng], ...(jobs ?? []).map((j) => [j.lat, j.lng])];

  if (!jobs) {
    return (
      <div className="screen">
        <AppBar title="Nearby requests" subtitle="Loading" onBack={onBack} />
        <Spinner label="Finding open requests near you…" />
      </div>
    );
  }

  return (
    <div className="screen screen--map">
      <div className="mapfill">
        <MapView
          center={me}
          zoom={13}
          me={me}
          radiusKm={radiusKm}
          markers={markers}
          route={jobs.length ? route : null}
        />
        <div className="mapchip">
          <span>
            {serviceTypes.map(serviceName).join(", ")} <em>· {radiusKm} km</em>
          </span>
          <span>
            {jobs.length} open <em>· in visiting order</em>
          </span>
        </div>
        <button className="mapback" onClick={onBack} aria-label="Change settings">
          ⚙
        </button>
      </div>

      {jobs.length === 0 ? (
        <div className="sheet sheet--empty">
          <div className="empty">
            <div className="empty__ring" aria-hidden="true">📭</div>
            <h3>No open requests right now</h3>
            <p>New ones appear here the moment someone posts. Keep this screen open.</p>
            <button className="btn btn--ghost" onClick={onBack}>
              Widen the radius or add a service
            </button>
            {error && <Banner kind="error">{error}</Banner>}
          </div>
        </div>
      ) : (
        <div className="sheet">
          <div className="grab" />
          <div className="sheet__hd">
            <h3>Your round</h3>
            <span>{totalKm} km total</span>
          </div>
          <div className="joblist">
            {jobs.map((j) => (
              <div
                key={j.requestId}
                className={`job ${selected?.requestId === j.requestId ? "job--sel" : ""}`}
                onClick={() => setSelected(j)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === "Enter" && setSelected(j)}
              >
                <div className="job__ord">{j.visitOrder}</div>
                <div>
                  <div className="job__nm">{j.customerName}</div>
                  <div className="job__mt">
                    {serviceName(j.serviceType)} · {j.phone} · {countdown(j.expiresAt)} left
                  </div>
                </div>
                <div className="job__dist">
                  <b>{j.distanceKm}</b>
                  <span>km</span>
                </div>
              </div>
            ))}
          </div>
          {error && (
            <div style={{ padding: "0 14px 12px" }}>
              <Banner kind="error">{error}</Banner>
            </div>
          )}
          {lastSync && (
            <p className="synced">🛰️ Live GPS active · Updated {lastSync.toLocaleTimeString()} · Refreshes every 15s</p>
          )}
        </div>
      )}

      {selected && (
        <div className="modal" role="dialog" aria-modal="true" aria-label="Job detail">
          <div className="modal__card">
            <div className="grab" />
            <div className="detail__head">
              <div className="avatar">{selected.visitOrder}</div>
              <div style={{ flex: 1 }}>
                <div className="detail__name">{selected.customerName}</div>
                <div className="detail__sub">
                  {serviceName(selected.serviceType)} · {selected.distanceKm} km from you
                </div>
              </div>
              <a className="callbtn" href={`tel:${selected.phone.replace(/\s/g, "")}`} aria-label="Call">
                📞
              </a>
            </div>

            <div className="kvs">
              <div className="kv"><span>Phone</span><b>{selected.phone}</b></div>
              <div className="kv"><span>Available for</span><b>{countdown(selected.expiresAt)}</b></div>
              <div className="kv">
                <span>Coordinates</span>
                <b>{selected.lat.toFixed(4)}, {selected.lng.toFixed(4)}</b>
              </div>
            </div>

            <a
              className="btn btn--ghost"
              href={`https://www.openstreetmap.org/directions?from=${me.lat},${me.lng}&to=${selected.lat},${selected.lng}`}
              target="_blank"
              rel="noreferrer"
            >
              Open directions
            </a>
            <button className="btn btn--done" disabled={busy} onClick={() => complete(selected)}>
              {busy ? "Saving…" : "Mark collected"}
            </button>
            <button className="btn btn--ghost" onClick={() => setSelected(null)}>
              Close
            </button>
            <p className="hint" style={{ textAlign: "center" }}>
              Marking it collected removes the pin for everyone straight away.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
