"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import { Field, Input } from "./ui";
import { DEFAULT_CENTER, MAPS_KEY, loadGoogleMaps, mapsAuthFailed, onMapsAuthFailure, type Google } from "@/lib/maps";

export interface PickedPlace {
  address: string;
  lat: number | null;
  lng: number | null;
}

interface Props {
  value: PickedPlace;
  onChange: (v: PickedPlace) => void;
  addressLabel?: string;
  addressPlaceholder?: string;
  /** Hint under the map. */
  pinHint?: string;
  required?: boolean;
}

/**
 * Address search (Google Places) with a draggable pin. Riders navigate to the
 * pin, so merchants can move it to the exact entrance. Without a Maps key,
 * falls back to typing the coordinates.
 */
export function LocationPicker({ value, onChange, addressLabel = "Address", addressPlaceholder, pinHint, required }: Props) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const mapRef = useRef<HTMLDivElement>(null);
  const google = useRef<Google | null>(null);
  const map = useRef<any>(null);
  const marker = useRef<any>(null);
  // Map listeners are attached once; they read the latest props through these.
  const latest = useRef(value);
  const onChangeRef = useRef(onChange);
  useLayoutEffect(() => {
    latest.current = value;
    onChangeRef.current = onChange;
  });

  const [status, setStatus] = useState<"loading" | "ready" | "off">(MAPS_KEY ? "loading" : "off");

  // Load Maps, build the map, marker and autocomplete once.
  useEffect(() => {
    let cancelled = false;
    const off = onMapsAuthFailure(() => setStatus("off"));
    loadGoogleMaps().then((g) => {
      if (cancelled) return;
      if (!g || mapsAuthFailed() || !mapRef.current || !inputRef.current) {
        setStatus("off");
        return;
      }
      google.current = g;
      const v = latest.current;
      const start = v.lat != null && v.lng != null ? { lat: v.lat, lng: v.lng } : DEFAULT_CENTER;
      map.current = new g.maps.Map(mapRef.current, {
        center: start,
        zoom: v.lat != null ? 17 : 11,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
        clickableIcons: false,
      });
      marker.current = new g.maps.Marker({
        map: map.current,
        position: v.lat != null ? start : null,
        draggable: true,
      });
      const movePin = (pos: any) => {
        marker.current.setPosition(pos);
        onChangeRef.current({ ...latest.current, lat: +pos.lat().toFixed(6), lng: +pos.lng().toFixed(6) });
      };
      marker.current.addListener("dragend", () => movePin(marker.current.getPosition()));
      map.current.addListener("click", (e: any) => movePin(e.latLng));

      const ac = new g.maps.places.Autocomplete(inputRef.current, {
        componentRestrictions: { country: "ng" },
        fields: ["formatted_address", "geometry", "name"],
      });
      ac.addListener("place_changed", () => {
        const place = ac.getPlace();
        const loc = place?.geometry?.location;
        if (!loc) return;
        const typed = inputRef.current?.value || "";
        // Keep the shop or building name when Google returns one.
        const address =
          place.name && place.formatted_address && !place.formatted_address.startsWith(place.name)
            ? `${place.name}, ${place.formatted_address}`
            : place.formatted_address || typed;
        onChangeRef.current({ address, lat: +loc.lat().toFixed(6), lng: +loc.lng().toFixed(6) });
        marker.current.setPosition(loc);
        map.current.panTo(loc);
        map.current.setZoom(17);
      });
      setStatus("ready");
    });
    return () => {
      cancelled = true;
      off();
    };
  }, []);

  // Coordinates typed by hand (fallback) or reset from outside: move the pin.
  useEffect(() => {
    if (status !== "ready" || value.lat == null || value.lng == null) return;
    const pos = marker.current?.getPosition();
    if (!pos || Math.abs(pos.lat() - value.lat) > 1e-6 || Math.abs(pos.lng() - value.lng) > 1e-6) {
      marker.current?.setPosition({ lat: value.lat, lng: value.lng });
      map.current?.panTo({ lat: value.lat, lng: value.lng });
    }
  }, [status, value.lat, value.lng]);

  const coordText = (n: number | null) => (n == null ? "" : String(n));

  return (
    <div className="space-y-3">
      <Field label={addressLabel} htmlFor={id} hint={status === "ready" ? "Start typing, then pick from the list." : undefined}>
        <Input
          id={id}
          ref={inputRef}
          required={required}
          value={value.address}
          placeholder={addressPlaceholder}
          autoComplete="off"
          onChange={(e) => onChange({ ...value, address: e.target.value })}
          onKeyDown={(e) => {
            // Enter picks a suggestion; don't submit the form.
            if (e.key === "Enter" && status === "ready") e.preventDefault();
          }}
        />
      </Field>

      <div className={status === "off" ? "hidden" : "space-y-1.5"}>
        <div ref={mapRef} className="h-64 w-full overflow-hidden rounded-lg border border-brand-hairline bg-brand-canvas-soft" />
        <p className="flex items-center gap-1.5 text-xs text-brand-ink-muted">
          <MapPin className="size-3.5" />
          {pinHint || "Drag the pin, or click the map, to mark the exact spot."}
          {value.lat != null && value.lng != null && (
            <span className="ml-auto font-mono">
              {value.lat}, {value.lng}
            </span>
          )}
        </p>
      </div>

      {status === "off" && (
        <div className="space-y-2">
          <p className="text-xs text-brand-ink-muted">
            The map isn&apos;t available, so enter the coordinates. In Google Maps, right-click the exact spot and click the numbers to copy them.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Latitude">
              <Input
                inputMode="decimal"
                required={required}
                value={coordText(value.lat)}
                placeholder="6.6018"
                onChange={(e) => onChange({ ...value, lat: e.target.value === "" || isNaN(+e.target.value) ? null : +e.target.value })}
                onPaste={(e) => {
                  // Accept "6.6018, 3.3515" pasted from Google Maps.
                  const m = e.clipboardData.getData("text").match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
                  if (m) {
                    e.preventDefault();
                    onChange({ ...value, lat: +m[1], lng: +m[2] });
                  }
                }}
              />
            </Field>
            <Field label="Longitude">
              <Input
                inputMode="decimal"
                required={required}
                value={coordText(value.lng)}
                placeholder="3.3515"
                onChange={(e) => onChange({ ...value, lng: e.target.value === "" || isNaN(+e.target.value) ? null : +e.target.value })}
              />
            </Field>
          </div>
        </div>
      )}
    </div>
  );
}
