"use client";

import { useEffect, useRef, useCallback } from "react";
import { APIProvider, Map, AdvancedMarker, Pin } from "@vis.gl/react-google-maps";
import type { Location } from "@/lib/types";

interface Props {
  locations: Location[];
  selectedId: string | null;
  onPinClick: (id: string) => void;
}

const MAP_ID = process.env.NEXT_PUBLIC_GOOGLE_MAP_ID ?? "DEMO_MAP_ID";
const MAPS_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";

function MapInner({ locations, selectedId, onPinClick }: Props) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mapRef = useRef<any>(null);

  const fitBounds = useCallback(() => {
    const map = mapRef.current;
    if (!map || locations.length === 0) return;

    if (locations.length === 1) {
      map.setCenter(locations[0].coordinates);
      map.setZoom(14);
      return;
    }

    const bounds = new window.google.maps.LatLngBounds();
    locations.forEach((loc) => bounds.extend(loc.coordinates));
    map.fitBounds(bounds, 80);
  }, [locations]);

  useEffect(() => {
    const timer = setTimeout(fitBounds, 100);
    return () => clearTimeout(timer);
  }, [fitBounds]);

  return (
    <Map
      mapId={MAP_ID}
      defaultCenter={{ lat: 20, lng: 0 }}
      defaultZoom={2}
      gestureHandling="greedy"
      disableDefaultUI={false}
      onIdle={(e) => { mapRef.current = e.map; }}
      style={{ width: "100%", height: "100%" }}
    >
      {locations.map((loc) => (
        <AdvancedMarker
          key={loc.id}
          position={loc.coordinates}
          onClick={() => onPinClick(loc.id)}
          title={loc.name}
        >
          <Pin
            background={selectedId === loc.id ? "#00e5ff" : "#e040fb"}
            borderColor={selectedId === loc.id ? "#00b8d4" : "#aa00ff"}
            glyphColor="#fff"
          />
        </AdvancedMarker>
      ))}
    </Map>
  );
}

export default function MapView(props: Props) {
  if (!MAPS_KEY) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-dark-900 text-gray-500 text-sm">
        Google Maps API key not configured.
      </div>
    );
  }

  return (
    <APIProvider apiKey={MAPS_KEY}>
      <MapInner {...props} />
    </APIProvider>
  );
}
