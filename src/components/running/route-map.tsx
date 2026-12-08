"use client";

import React, { useEffect, useRef } from "react";
import type { GpsPoint } from "@/types/domain";
import "maplibre-gl/dist/maplibre-gl.css";

const TILE_URL =
  process.env.NEXT_PUBLIC_MAP_TILE_URL ||
  "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

export function RouteMap({
  points,
  className = "h-64 w-full",
}: {
  points: GpsPoint[];
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const validPoints = points.filter((p) => p.is_valid);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || validPoints.length === 0) return;

    let disposed = false;
    let mapInstance: import("maplibre-gl").Map | null = null;

    import("maplibre-gl")
      .then((maplibregl) => {
        if (disposed || !container) return;

        const first = validPoints[0]!;
        const coordinates = validPoints.map(
          (p) => [p.longitude, p.latitude] as [number, number]
        );

        mapInstance = new maplibregl.Map({
          container,
          style: {
            version: 8,
            sources: {
              osm: {
                type: "raster",
                tiles: [TILE_URL],
                tileSize: 256,
                attribution: "OpenStreetMap contributors",
              },
            },
            layers: [
              {
                id: "osm-tiles",
                type: "raster",
                source: "osm",
              },
            ],
          },
          center: [first.longitude, first.latitude],
          zoom: 15,
        });

        mapInstance.on("load", () => {
          if (!mapInstance || disposed) return;

          mapInstance.addSource("run-route", {
            type: "geojson",
            data: {
              type: "Feature",
              properties: {},
              geometry: {
                type: "LineString",
                coordinates,
              },
            },
          });

          mapInstance.addLayer({
            id: "run-route-casing",
            type: "line",
            source: "run-route",
            layout: {
              "line-join": "round",
              "line-cap": "round",
            },
            paint: {
              "line-color": "#0B0F0E",
              "line-width": 7,
              "line-opacity": 0.85,
            },
          });

          mapInstance.addLayer({
            id: "run-route-line",
            type: "line",
            source: "run-route",
            layout: {
              "line-join": "round",
              "line-cap": "round",
            },
            paint: {
              "line-color": "#B7F34A",
              "line-width": 4,
            },
          });

          if (coordinates.length >= 2) {
            const bounds = coordinates.reduce(
              (acc, coord) => acc.extend(coord),
              new maplibregl.LngLatBounds(coordinates[0]!, coordinates[0]!)
            );
            mapInstance.fitBounds(bounds, { padding: 36, maxZoom: 16 });
          }
        });
      })
      .catch(() => {
        // WebGL may be disabled in headless environments; fallback UI remains visible.
      });

    return () => {
      disposed = true;
      mapInstance?.remove();
    };
  }, [validPoints]);

  if (validPoints.length === 0) {
    return (
      <div
        className={`flex items-center justify-center rounded-[12px] border border-dashed border-[var(--border-control)] bg-[var(--bg-canvas)] px-4 text-center text-xs text-[var(--text-secondary)] ${className}`}
      >
        GPS route map appears here once valid coordinates are captured.
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      aria-label="Recorded running route map"
      className={`overflow-hidden rounded-[12px] border border-[var(--border-subtle)] ${className}`}
    />
  );
}
