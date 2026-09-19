import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

/**
 * Thin wrapper over Leaflet 1.9.4.
 * We build every marker as a divIcon, which sidesteps the classic
 * "default marker image 404s after bundling" problem completely.
 */
function pinIcon(label, selected) {
  return L.divIcon({
    className: "pin-wrap",
    html: `<div class="pin ${selected ? "pin--sel" : ""}"><span>${label}</span></div>`,
    iconSize: [34, 44],
    iconAnchor: [17, 44],
  });
}

const meIcon = L.divIcon({
  className: "pin-wrap",
  html: `<div class="me"></div>`,
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});

export default function MapView({
  center,
  zoom = 14,
  markers = [],
  me = null,
  route = null,
  radiusKm = null,
  draggable = false,
  onPinMove,
  className = "",
}) {
  const hostRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);

  // Create the map once.
  useEffect(() => {
    if (mapRef.current) return;
    const map = L.map(hostRef.current, {
      center: [center.lat, center.lng],
      zoom,
      zoomControl: true,
      attributionControl: true,
    });

    // OpenStreetMap's public tile server: free, no API key, rate limited.
    // Attribution below is required by the OSM tile usage policy.
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);

    if (draggable) {
      map.on("click", (e) => onPinMove?.({ lat: e.latlng.lat, lng: e.latlng.lng }));
    }

    mapRef.current = map;
    layerRef.current = L.layerGroup().addTo(map);

    // Leaflet needs a nudge when its container was sized after creation.
    setTimeout(() => map.invalidateSize(), 120);

    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Recentre when the caller moves the view.
  useEffect(() => {
    if (mapRef.current) mapRef.current.setView([center.lat, center.lng], zoom, { animate: true });
  }, [center.lat, center.lng, zoom]);

  // Redraw everything that can change.
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();

    if (me) {
      L.marker([me.lat, me.lng], { icon: meIcon, interactive: false }).addTo(layer);
      if (radiusKm) {
        L.circle([me.lat, me.lng], {
          radius: radiusKm * 1000,
          color: "#0F6E6A",
          weight: 1.5,
          dashArray: "6 6",
          fillColor: "#0F6E6A",
          fillOpacity: 0.05,
        }).addTo(layer);
      }
    }

    if (route?.length > 1) {
      L.polyline(route, {
        color: "#1E2420",
        weight: 3,
        opacity: 0.55,
        dashArray: "2 8",
        lineCap: "round",
      }).addTo(layer);
    }

    markers.forEach((m) => {
      const marker = L.marker([m.lat, m.lng], {
        icon: pinIcon(m.label ?? "", m.selected),
        draggable: !!m.draggable,
        keyboard: true,
        title: m.title || "",
      }).addTo(layer);

      if (m.draggable) {
        marker.on("dragend", (e) => {
          const { lat, lng } = e.target.getLatLng();
          onPinMove?.({ lat, lng });
        });
      }
      if (m.onClick) marker.on("click", m.onClick);
      if (m.popup) marker.bindPopup(m.popup);
    });
  }, [markers, me, route, radiusKm, onPinMove]);

  return <div ref={hostRef} className={`map ${className}`} role="application" aria-label="Map" />;
}
