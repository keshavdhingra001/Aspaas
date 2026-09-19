import { useEffect, useState } from "react";
import { LiveRequest, PickPlace, PickService } from "./screens/Customer.jsx";
import { ProviderJobs, ProviderSetup } from "./screens/Provider.jsx";
import { markCompleted } from "./api.js";

const STORE = "aspaas.state.v1";

function RoleSelect({ onPick }) {
  return (
    <div className="screen">
      <div className="scroll pad pad--hero">
        <div className="brand">
          <span className="brand__dot" aria-hidden="true" />
          <h1>Aspaas</h1>
        </div>
        <p className="brand__tag">
          Post what you need. The nearest hand picks it up. No calls, no waiting around.
        </p>

        <button className="rolecard rolecard--pri" onClick={() => onPick("customer")}>
          <span className="rolecard__glyph" aria-hidden="true">📍</span>
          <h2>I need a service</h2>
          <p>Drop a pin, choose how long you're around, and stay free until someone comes.</p>
        </button>

        <button className="rolecard" onClick={() => onPick("provider")}>
          <span className="rolecard__glyph" aria-hidden="true">🛻</span>
          <h2>I provide a service</h2>
          <p>See only the jobs you actually do, ordered so you drive the least.</p>
        </button>

        <p className="hint hint--center">
          No sign-up. You can switch roles any time from the back arrow.
        </p>
      </div>
    </div>
  );
}

export default function App() {
  const [role, setRole] = useState(null);
  const [serviceType, setServiceType] = useState(null);
  const [myRequest, setMyRequest] = useState(null);
  const [providerConfig, setProviderConfig] = useState(null);

  // Keep a live request across a refresh — phones lock, demos get reloaded.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) || "null");
      if (saved?.myRequest && saved.myRequest.expiresAt * 1000 > Date.now()) {
        setMyRequest(saved.myRequest);
        setRole("customer");
      }
    } catch {
      /* ignore corrupted storage */
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(STORE, JSON.stringify({ myRequest }));
  }, [myRequest]);

  async function cancelRequest() {
    try {
      await markCompleted(myRequest.requestId, "cancelled by customer");
    } catch {
      /* already gone — clearing locally is still the right outcome */
    }
    setMyRequest(null);
    setServiceType(null);
  }

  if (!role) return <RoleSelect onPick={setRole} />;

  if (role === "customer") {
    if (myRequest)
      return (
        <LiveRequest
          request={myRequest}
          onCancel={cancelRequest}
          onAgain={() => {
            setMyRequest(null);
            setServiceType(null);
          }}
        />
      );
    if (!serviceType)
      return <PickService onBack={() => setRole(null)} onNext={setServiceType} />;
    return (
      <PickPlace
        serviceType={serviceType}
        onBack={() => setServiceType(null)}
        onPosted={setMyRequest}
      />
    );
  }

  if (!providerConfig)
    return <ProviderSetup onBack={() => setRole(null)} onStart={setProviderConfig} />;

  return <ProviderJobs config={providerConfig} onBack={() => setProviderConfig(null)} />;
}
