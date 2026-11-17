import L from "leaflet";
import { useEffect, useRef } from "react";
import { APP_CONFIG } from "@/config/app";
import type { GeoPoint } from "@/lib/domain/types";
import { OSM_ATTRIBUTION, OSM_TILES, pickerIcon } from "./leaflet-helpers";

/** Click or drag to choose the report location. Browser-only; import lazily. */
export default function LocationPicker({ value, onChange }: { value: GeoPoint | null; onChange: (p: GeoPoint) => void }) {
  const elRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!elRef.current || mapRef.current) return;
    const map = L.map(elRef.current).setView([APP_CONFIG.city.center.lat, APP_CONFIG.city.center.lng], APP_CONFIG.city.zoom);
    L.tileLayer(OSM_TILES, { maxZoom: 19, attribution: OSM_ATTRIBUTION }).addTo(map);
    map.on("click", (e: L.LeafletMouseEvent) => onChangeRef.current({ lat: e.latlng.lat, lng: e.latlng.lng }));
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !value) return;
    if (!markerRef.current) {
      markerRef.current = L.marker([value.lat, value.lng], { icon: pickerIcon(), draggable: true }).addTo(map);
      markerRef.current.on("dragend", () => {
        const ll = markerRef.current!.getLatLng();
        onChangeRef.current({ lat: ll.lat, lng: ll.lng });
      });
    } else {
      markerRef.current.setLatLng([value.lat, value.lng]);
    }
    if (!map.getBounds().contains([value.lat, value.lng])) map.setView([value.lat, value.lng], 16);
  }, [value]);

  return <div ref={elRef} dir="ltr" className="city-map h-72 w-full rounded-xl sm:h-80" />;
}
