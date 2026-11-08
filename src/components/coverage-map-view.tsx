import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import zones from "@/data/coverage-zones.json";

const CABINET = { lat: 50.9343, lng: 4.3377 };

export default function CoverageMapView() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const css = getComputedStyle(document.documentElement);
    const accent = css.getPropertyValue("--primary").trim() || "currentColor";
    const map = L.map(ref.current, { scrollWheelZoom: false }).setView([50.86, 4.38], 10);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 15,
      attribution: "© OpenStreetMap contributors",
    }).addTo(map);
    const bounds = L.latLngBounds([]);
    for (const z of zones) {
      L.circleMarker([z.lat, z.lng], {
        radius: 7,
        color: accent,
        fillColor: accent,
        fillOpacity: 0.55,
        weight: 2,
      })
        .bindTooltip(`${z.code} ${z.name}`)
        .addTo(map);
      bounds.extend([z.lat, z.lng]);
    }
    L.circleMarker([CABINET.lat, CABINET.lng], { radius: 10, color: accent, fillOpacity: 1, fillColor: accent })
      .bindTooltip("Cabinet — Meise", { permanent: true, direction: "top" })
      .addTo(map);
    map.fitBounds(bounds, { padding: [20, 20] });
    return () => {
      map.remove();
    };
  }, []);
  return <div ref={ref} className="coverage-map" aria-label="Carte des communes desservies" />;
}
