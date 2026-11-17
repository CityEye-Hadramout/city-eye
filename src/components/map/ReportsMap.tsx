import L from "leaflet";
import { useEffect, useRef } from "react";
import { APP_CONFIG } from "@/config/app";
import { CATEGORIES, PRIORITIES, STATUSES } from "@/lib/domain/catalog";
import type { Report } from "@/lib/domain/types";
import { OSM_ATTRIBUTION, OSM_TILES, reportIcon } from "./leaflet-helpers";

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

interface Props {
  reports: Report[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  className?: string;
}

/** Browser-only Leaflet map. Import lazily behind <ClientOnly>. */
export default function ReportsMap({ reports, selectedId, onSelect, className }: Props) {
  const elRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const markersRef = useRef<Map<string, L.Marker>>(new Map());
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  useEffect(() => {
    if (!elRef.current || mapRef.current) return;
    const map = L.map(elRef.current, { zoomControl: true, attributionControl: true }).setView(
      [APP_CONFIG.city.center.lat, APP_CONFIG.city.center.lng],
      APP_CONFIG.city.zoom,
    );
    L.tileLayer(OSM_TILES, { maxZoom: 19, attribution: OSM_ATTRIBUTION }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(elRef.current);
    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;
    layer.clearLayers();
    markersRef.current.clear();
    for (const r of reports) {
      const cat = CATEGORIES[r.category];
      const m = L.marker([r.location.lat, r.location.lng], { icon: reportIcon(r), title: cat.labelAr });
      m.bindPopup(
        `<div style="min-width:190px">
          <div style="font-weight:800;margin-bottom:4px">${cat.emoji} ${cat.labelAr}</div>
          <div style="font-size:12px;opacity:.8;margin-bottom:6px">${escapeHtml(r.location.address ?? "")}</div>
          <div style="font-size:13px;line-height:1.6;margin-bottom:8px">${escapeHtml(r.description.slice(0, 110))}</div>
          <div style="font-size:12px">الحالة: <b>${STATUSES[r.status].labelAr}</b> · الأولوية: <b>${PRIORITIES[r.priority].labelAr}</b></div>
          <a href="/track?code=${r.code}" style="display:inline-block;margin-top:8px;font-weight:700">تتبع ${r.code} ←</a>
        </div>`,
      );
      m.on("click", () => onSelectRef.current?.(r.id));
      m.addTo(layer);
      markersRef.current.set(r.id, m);
    }
  }, [reports]);

  useEffect(() => {
    if (!selectedId || !mapRef.current) return;
    const m = markersRef.current.get(selectedId);
    if (m) {
      mapRef.current.flyTo(m.getLatLng(), Math.max(mapRef.current.getZoom(), 15), { duration: 0.6 });
      m.openPopup();
    }
  }, [selectedId]);

  return <div ref={elRef} dir="ltr" className={`city-map ${className ?? "h-full w-full"}`} />;
}
