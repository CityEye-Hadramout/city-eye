import L from "leaflet";
import { CATEGORIES } from "@/lib/domain/catalog";
import type { PublicReport } from "@/lib/domain/types";

export const OSM_TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

export function reportIcon(report: PublicReport) {
  return L.divIcon({
    className: "",
    html: `<div class="city-pin" data-priority="${report.priority}"><span>${CATEGORIES[report.category].emoji}</span></div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 30],
    popupAnchor: [0, -28],
  });
}

export function pickerIcon() {
  return L.divIcon({
    className: "",
    html: `<div class="city-pin city-pin-picker"><span>📍</span></div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 30],
  });
}
