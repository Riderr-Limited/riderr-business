"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useRef, useState } from "react";
import { loadGoogleMaps, mapsAuthFailed, onMapsAuthFailure, type Google } from "@/lib/maps";

interface Point {
  lat: number;
  lng: number;
}

/** Pickup (P), drop-off (D) and, while on the way, the rider. Renders nothing without Maps. */
export function DeliveryMap({ pickup, dropoff, rider }: { pickup: Point; dropoff: Point; rider?: Point | null }) {
  const el = useRef<HTMLDivElement>(null);
  const g = useRef<Google | null>(null);
  const map = useRef<any>(null);
  const riderMarker = useRef<any>(null);
  const [ok, setOk] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const off = onMapsAuthFailure(() => setOk(false));
    loadGoogleMaps().then((google) => {
      if (cancelled) return;
      if (!google || mapsAuthFailed() || !el.current) return setOk(false);
      g.current = google;
      map.current = new google.maps.Map(el.current, {
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
        clickableIcons: false,
      });
      new google.maps.Marker({ map: map.current, position: pickup, label: { text: "P", color: "white" }, title: "Pickup" });
      new google.maps.Marker({ map: map.current, position: dropoff, label: { text: "D", color: "white" }, title: "Drop-off" });
      const bounds = new google.maps.LatLngBounds();
      bounds.extend(pickup);
      bounds.extend(dropoff);
      map.current.fitBounds(bounds, 48);
    });
    return () => {
      cancelled = true;
      off();
    };
    // The pickup and drop-off of a delivery don't change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const google = g.current;
    if (!google || !map.current) return;
    if (!rider) {
      riderMarker.current?.setMap(null);
      riderMarker.current = null;
      return;
    }
    if (!riderMarker.current) {
      riderMarker.current = new google.maps.Marker({
        map: map.current,
        title: "Rider",
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          scale: 8,
          fillColor: "#1e5fd8",
          fillOpacity: 1,
          strokeColor: "#ffffff",
          strokeWeight: 3,
        },
        zIndex: 10,
      });
    }
    riderMarker.current.setPosition(rider);
  }, [rider, rider?.lat, rider?.lng]);

  if (!ok) return null;
  return <div ref={el} className="h-72 w-full overflow-hidden rounded-lg border border-brand-hairline bg-brand-canvas-soft" />;
}
