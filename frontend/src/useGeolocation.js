import { useCallback, useEffect, useRef, useState } from "react";
import { FALLBACK_CENTER } from "./ui.jsx";

/**
 * Geolocation hook supporting both one-shot `locate` and continuous real-time `watch` tracking.
 */
export function useGeolocation(options = {}) {
  const { enableWatch = false } = options;
  const [coords, setCoords] = useState(null);
  const [accuracy, setAccuracy] = useState(null);
  const [status, setStatus] = useState("idle"); // idle | locating | ok | denied
  const [message, setMessage] = useState("");
  const watchIdRef = useRef(null);

  const locate = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setStatus("denied");
      setMessage("This browser can't share a location. Drop the pin by hand instead.");
      setCoords(FALLBACK_CENTER);
      return;
    }
    setStatus("locating");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setAccuracy(Math.round(pos.coords.accuracy));
        setStatus("ok");
        setMessage("");
      },
      (err) => {
        setStatus("denied");
        setCoords(FALLBACK_CENTER);
        setMessage(
          err.code === err.PERMISSION_DENIED
            ? "Location permission is off. Drop the pin by hand, or allow location in your browser settings."
            : "Couldn't get a fix. Drop the pin by hand."
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    );
  }, []);

  const watch = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setStatus("denied");
      setMessage("This browser can't share a location.");
      setCoords(FALLBACK_CENTER);
      return () => {};
    }
    setStatus("locating");
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setAccuracy(Math.round(pos.coords.accuracy));
        setStatus("ok");
        setMessage("");
      },
      (err) => {
        setStatus("denied");
        setCoords((prev) => prev || FALLBACK_CENTER);
        setMessage(
          err.code === err.PERMISSION_DENIED
            ? "Location permission is off. Allow location in your browser settings."
            : "Couldn't get real-time location fix."
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 2000 }
    );
    watchIdRef.current = watchId;

    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (enableWatch) {
      const stopWatching = watch();
      return () => stopWatching();
    }
  }, [enableWatch, watch]);

  return { coords, setCoords, accuracy, status, message, locate, watch };
}
