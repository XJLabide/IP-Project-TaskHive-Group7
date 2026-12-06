"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap } from "leaflet";
import { MapPin } from "lucide-react";
import { cn } from "@/lib/utils";

const tileUrl = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

/**
 * Compact single-pin map for the task page. The pin is the rounded public
 * service point, so the shaded circle communicates that the exact address is
 * private. Scroll-wheel zoom stays off so the page still scrolls normally.
 */
export function TaskLocationMap({
  latitude,
  longitude,
  label,
  className,
}: {
  latitude: number;
  longitude: number;
  label: string;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [tileError, setTileError] = useState(false);

  useEffect(() => {
    let disposed = false;
    let map: LeafletMap | null = null;

    void import("leaflet")
      .then((leaflet) => {
        if (disposed || !containerRef.current) return;

        map = leaflet.map(containerRef.current, {
          center: [latitude, longitude],
          zoom: 13,
          minZoom: 8,
          maxZoom: 16,
          scrollWheelZoom: false,
          zoomControl: false,
          attributionControl: false,
        });
        leaflet.control.attribution({ prefix: false }).addTo(map);
        leaflet.control.zoom({ position: "topright" }).addTo(map);

        const tiles = leaflet.tileLayer(tileUrl, {
          maxZoom: 19,
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        });
        tiles.on("tileerror", () => setTileError(true));
        tiles.on("tileload", () => setTileError(false));
        tiles.addTo(map);

        leaflet
          .circle([latitude, longitude], {
            radius: 800,
            color: "#D19300",
            weight: 1,
            opacity: 0.55,
            fillColor: "#FFC800",
            fillOpacity: 0.18,
          })
          .addTo(map);

        leaflet
          .marker([latitude, longitude], {
            icon: leaflet.divIcon({
              className: "taskhive-leaflet-icon",
              html: '<span class="taskhive-leaflet-pin" aria-hidden="true"></span>',
              iconSize: [30, 34],
              iconAnchor: [15, 34],
            }),
            title: label,
          })
          .addTo(map);

        setReady(true);
        window.requestAnimationFrame(() => map?.invalidateSize());
      })
      .catch(() => setTileError(true));

    return () => {
      disposed = true;
      map?.remove();
      map = null;
    };
  }, [latitude, longitude, label]);

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900",
        className,
      )}
    >
      <div
        aria-label={`Map of the approximate service area near ${label}`}
        className="taskhive-leaflet-map h-full w-full"
        ref={containerRef}
        role="application"
      />
      {!ready && !tileError ? (
        <div
          aria-hidden="true"
          className="absolute inset-0 animate-pulse bg-zinc-100 dark:bg-zinc-900"
        />
      ) : null}
      <p className="pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-zinc-700 shadow-sm dark:bg-zinc-950/85 dark:text-zinc-200">
        <MapPin aria-hidden="true" className="h-3.5 w-3.5 text-[#D19300] dark:text-[#FFD50D]" />
        Approximate area
      </p>
      {tileError ? (
        <p className="absolute inset-x-3 bottom-8 rounded-lg bg-white/95 px-3 py-2 text-xs leading-5 text-zinc-600 shadow-sm dark:bg-zinc-950/90 dark:text-zinc-300">
          Map tiles could not load. Check your connection and try again.
        </p>
      ) : null}
    </div>
  );
}
