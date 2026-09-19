export const SERVICES = [
  { id: "scrap", icon: "♻️", name: "Scrap pickup", hint: "Paper, metal, plastic" },
  { id: "plumber", icon: "🔧", name: "Plumber", hint: "Taps, leaks, fittings" },
  { id: "electrician", icon: "💡", name: "Electrician", hint: "Wiring, fans, lights" },
  { id: "carpenter", icon: "🪚", name: "Carpenter", hint: "Wood, doors, repairs" },
  { id: "water", icon: "🚰", name: "Water delivery", hint: "Cans and tankers" },
  { id: "cleaning", icon: "🧹", name: "Cleaning", hint: "Home and tanks" },
];

export const DURATIONS = [
  { id: "4h", label: "Next 4 hours" },
  { id: "1w", label: "1 week" },
  { id: "1m", label: "1 month" },
];

export const serviceName = (id) =>
  SERVICES.find((s) => s.id === id)?.name ?? id.charAt(0).toUpperCase() + id.slice(1);

/** Falls back to NIT Kurukshetra if the browser won't share a location. */
export const FALLBACK_CENTER = { lat: 29.9457, lng: 76.8161 };

export function AppBar({ title, subtitle, onBack, right }) {
  return (
    <header className="appbar">
      {onBack && (
        <button className="back" onClick={onBack} aria-label="Go back">
          ←
        </button>
      )}
      <div className="appbar__text">
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {right}
    </header>
  );
}

export function Field({ label, hint, ...props }) {
  return (
    <label className="fieldwrap">
      {label && <span className="label">{label}</span>}
      <input className="field" {...props} />
      {hint && <p className="hint">{hint}</p>}
    </label>
  );
}

export function Banner({ kind = "info", children }) {
  return <div className={`callout callout--${kind}`}>{children}</div>;
}

export function Spinner({ label = "Loading" }) {
  return (
    <div className="spinner" role="status" aria-live="polite">
      <div className="spinner__ring" />
      <span>{label}</span>
    </div>
  );
}

export function countdown(expiresAt) {
  const left = expiresAt * 1000 - Date.now();
  if (left <= 0) return "expired";
  const h = Math.floor(left / 3600000);
  const m = Math.floor((left % 3600000) / 60000);
  const s = Math.floor((left % 60000) / 1000);
  if (h >= 24) return `${Math.floor(h / 24)}d ${h % 24}h`;
  if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m`;
  return `${m}m ${String(s).padStart(2, "0")}s`;
}

export const clockAt = (epochSeconds) =>
  new Date(epochSeconds * 1000).toLocaleString([], {
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
  });
