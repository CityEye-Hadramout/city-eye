import { ClientOnly } from "@tanstack/react-router";
import { lazy, Suspense, type ComponentProps } from "react";

const ReportsMapImpl = lazy(() => import("./ReportsMap"));
const LocationPickerImpl = lazy(() => import("./LocationPicker"));

function MapFallback({ className }: { className?: string | undefined }) {
  return (
    <div className={`grid place-items-center bg-navy-deep bg-city-grid text-sm text-muted-foreground ${className ?? "h-full w-full"}`}>
      جارٍ تحميل الخريطة…
    </div>
  );
}

export function ReportsMap(props: ComponentProps<typeof ReportsMapImpl>) {
  return (
    <ClientOnly fallback={<MapFallback className={props.className} />}>
      <Suspense fallback={<MapFallback className={props.className} />}>
        <ReportsMapImpl {...props} />
      </Suspense>
    </ClientOnly>
  );
}

export function LocationPicker(props: ComponentProps<typeof LocationPickerImpl>) {
  return (
    <ClientOnly fallback={<MapFallback className="h-72 rounded-xl sm:h-80" />}>
      <Suspense fallback={<MapFallback className="h-72 rounded-xl sm:h-80" />}>
        <LocationPickerImpl {...props} />
      </Suspense>
    </ClientOnly>
  );
}
