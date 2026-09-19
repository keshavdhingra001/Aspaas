import { useEffect, useState } from "react";
import MapView from "../components/MapView.jsx";
import { createRequest } from "../api.js";
import {
  AppBar,
  Banner,
  DURATIONS,
  Field,
  SERVICES,
  clockAt,
  countdown,
  serviceName,
} from "../ui.jsx";
import { useGeolocation } from "../useGeolocation.js";

export function PickService({ onBack, onNext }) {
  const [picked, setPicked] = useState(null);
  const [other, setOther] = useState("");
  const choice = other.trim() ? other.trim().toLowerCase() : picked;

  return (
    <div className="screen">
      <AppBar title="What do you need?" subtitle="Step 1 of 2" onBack={onBack} />
      <div className="scroll pad">
        <div>
          <span className="label">Choose a service</span>
          <div className="tiles">
            {SERVICES.map((s) => (
              <button
                key={s.id}
                className="tile"
                aria-pressed={picked === s.id && !other.trim()}
                onClick={() => {
                  setPicked(s.id);
                  setOther("");
                }}
              >
                <span className="tile__ic" aria-hidden="true">{s.icon}</span>
                <span className="tile__nm">{s.name}</span>
                <span className="tile__mt">{s.hint}</span>
              </button>
            ))}
          </div>
        </div>

        <Field
          label="Something else"
          placeholder="Type the service you need"
          value={other}
          onChange={(e) => setOther(e.target.value)}
          hint="Providers who list this exact service will see your pin."
        />

        <button className="btn" disabled={!choice} onClick={() => onNext(choice)}>
          Continue
        </button>
      </div>
    </div>
  );
}

export function PickPlace({ serviceType, onBack, onPosted }) {
  const { coords, setCoords, accuracy, status, message, locate } = useGeolocation();
  const [duration, setDuration] = useState("4h");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    locate();
  }, [locate]);

  const ready = coords && name.trim() && /^[0-9+\-\s]{7,16}$/.test(phone.trim());

  async function submit() {
    setBusy(true);
    setError("");
    try {
      const saved = await createRequest({
        customerName: name.trim(),
        phone: phone.trim(),
        serviceType,
        lat: coords.lat,
        lng: coords.lng,
        duration,
      });
      onPosted(saved);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="screen">
      <AppBar
        title="Where and how long?"
        subtitle={`Step 2 of 2 · ${serviceName(serviceType)}`}
        onBack={onBack}
      />
      <div className="scroll">
        <div className="mapslot">
          {coords && (
            <MapView
              center={coords}
              zoom={16}
              draggable
              onPinMove={setCoords}
              markers={[{ ...coords, label: "✓", selected: true, draggable: true }]}
            />
          )}
        </div>

        <div className="pad">
          <div>
            <div className="row">
              <button className="btn btn--ghost" onClick={locate}>
                {status === "locating" ? "Finding you…" : "Use my location"}
              </button>
            </div>
            <p className="hint">
              {message ||
                (coords
                  ? `Pin at ${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}${
                      accuracy ? ` · accurate to about ${accuracy} m` : ""
                    }. Drag it or tap the map to adjust.`
                  : "Getting your position…")}
            </p>
          </div>

          <div>
            <span className="label">I'll be here until</span>
            <div className="chips">
              {DURATIONS.map((d) => (
                <button
                  key={d.id}
                  className="chip"
                  aria-pressed={duration === d.id}
                  onClick={() => setDuration(d.id)}
                >
                  {d.label}
                </button>
              ))}
            </div>
            <p className="hint">Your pin disappears on its own when this runs out.</p>
          </div>

          <div>
            <span className="label">So they can reach you</span>
            <input
              className="field"
              placeholder="Your name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <input
              className="field"
              placeholder="Phone number"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              style={{ marginTop: 9 }}
            />
            <p className="hint">
              Shared only with providers who offer {serviceName(serviceType).toLowerCase()} nearby.
            </p>
          </div>

          {error && <Banner kind="error">{error}</Banner>}

          <button className="btn" disabled={!ready || busy} onClick={submit}>
            {busy ? "Posting…" : "Post request"}
          </button>
        </div>
      </div>
    </div>
  );
}

export function LiveRequest({ request, onCancel, onAgain }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const left = countdown(request.expiresAt);
  const over = left === "expired";

  return (
    <div className="screen">
      <AppBar
        title={over ? "This request expired" : "Your request is live"}
        subtitle={`${serviceName(request.serviceType)} · posted ${clockAt(request.createdAt)}`}
      />
      <div className="scroll pad">
        <div className={`live ${over ? "live--off" : ""}`}>
          <div className="live__lbl">{over ? "Visible for" : "Visible for another"}</div>
          <div className="live__big">{over ? "0m" : left}</div>
          <div className="live__lbl">
            {!over && <span className="pulse" />}
            {over
              ? "Providers can no longer see this pin."
              : `Every ${serviceName(request.serviceType).toLowerCase()} provider within range can see it`}
          </div>
        </div>

        <div className="kvs">
          <div className="kv">
            <span>Service</span>
            <b>{serviceName(request.serviceType)}</b>
          </div>
          <div className="kv">
            <span>Pin</span>
            <b>
              {request.lat.toFixed(4)}, {request.lng.toFixed(4)}
            </b>
          </div>
          <div className="kv">
            <span>Disappears at</span>
            <b>{clockAt(request.expiresAt)}</b>
          </div>
          <div className="kv">
            <span>Status</span>
            <b style={{ color: over ? "var(--ink-2)" : "var(--green)" }}>
              {over ? "Expired" : "Open"}
            </b>
          </div>
        </div>

        <div className="mapslot mapslot--sm">
          <MapView center={request} zoom={15} markers={[{ ...request, label: "✓", selected: true }]} />
        </div>

        <Banner>
          You don't have to watch this screen. The pin clears itself when the time runs out, or
          the moment a provider marks it collected.
        </Banner>

        {over ? (
          <button className="btn" onClick={onAgain}>
            Post another request
          </button>
        ) : (
          <button className="btn btn--danger" onClick={onCancel}>
            Cancel this request
          </button>
        )}
      </div>
    </div>
  );
}
