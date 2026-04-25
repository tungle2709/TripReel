"use client";

import { useEffect, useRef, useState } from "react";

interface Location {
  name: string;
  city?: string;
  formatted_address?: string;
  latitude?: number;
  longitude?: number;
  mapped: boolean;
}

interface MapViewProps {
  locations: Location[];
  selectedIndex: number | null;
  onPinClick: (index: number) => void;
}

export default function MapView({
  locations,
  selectedIndex,
  onPinClick,
}: MapViewProps) {
  const mapRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<google.maps.Marker[]>([]);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);
  const [mapType, setMapType] = useState<google.maps.MapTypeId>(
    typeof google !== 'undefined' ? google.maps.MapTypeId.ROADMAP : 'roadmap' as any
  );

  // Initialize map
  useEffect(() => {
    if (typeof window === 'undefined' || !window.google) return;

    const mapElement = document.getElementById('map');
    if (!mapElement || mapRef.current) return;

    mapRef.current = new google.maps.Map(mapElement, {
      center: { lat: 20, lng: 10 },
      zoom: 2,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: false,
    });

    infoWindowRef.current = new google.maps.InfoWindow();
  }, []);

  // Update markers when locations change
  useEffect(() => {
    if (!mapRef.current) return;

    // Clear existing markers
    markersRef.current.forEach(m => m.setMap(null));
    markersRef.current = [];

    const bounds = new google.maps.LatLngBounds();
    let mappedCount = 0;

    locations.forEach((loc, index) => {
      if (!loc.mapped || typeof loc.latitude !== 'number' || typeof loc.longitude !== 'number') return;

      const label = String.fromCharCode(65 + index);
      const marker = new google.maps.Marker({
        position: { lat: loc.latitude, lng: loc.longitude },
        map: mapRef.current,
        label: { text: label, color: '#fff', fontSize: '13px', fontWeight: 'bold' },
        icon: {
          path: 'M10 27c-.2 0-.2 0-.5-1-.3-.8-.7-2-1.6-3.5-1-1.5-2-2.7-3-3.8-2.2-2.8-3.9-5-3.9-8.8C1 4.9 5 1 10 1s9 4 9 8.9c0 3.9-1.8 6-4 8.8-1 1.2-1.9 2.4-2.8 3.8-1 1.5-1.4 2.7-1.6 3.5-.3 1-.4 1-.6 1Z',
          fillColor: '#EA4335',
          fillOpacity: 1,
          strokeColor: '#C5221F',
          strokeWeight: 1,
          scale: 1.2,
          anchor: new google.maps.Point(10, 27),
          labelOrigin: new google.maps.Point(10, 9),
        },
      });

      marker.addListener('click', () => onPinClick(index));
      markersRef.current.push(marker);
      bounds.extend(marker.getPosition()!);
      mappedCount++;
    });

    if (mappedCount > 0) {
      mapRef.current.fitBounds(bounds);
    }
  }, [locations, onPinClick]);

  // Handle selected location
  useEffect(() => {
    if (!mapRef.current || selectedIndex === null) return;

    const marker = markersRef.current[selectedIndex];
    const location = locations[selectedIndex];
    
    if (!marker || !location) return;

    const position = marker.getPosition();
    if (position) {
      mapRef.current.panTo(position);
      mapRef.current.setZoom(17);
    }

    if (infoWindowRef.current) {
      infoWindowRef.current.setContent(`
        <div style="font-family:Arial,sans-serif;max-width:220px">
          <div style="font-weight:600;font-size:14px;margin-bottom:4px">${location.name}</div>
          ${location.formatted_address ? `<div style="font-size:12px;color:#5f6368">${location.formatted_address}</div>` : ''}
        </div>
      `);
      infoWindowRef.current.open(mapRef.current, marker);
    }
  }, [selectedIndex, locations]);

  // Update map type
  useEffect(() => {
    if (mapRef.current && typeof google !== 'undefined') {
      mapRef.current.setMapTypeId(mapType);
    }
  }, [mapType]);

  return (
    <div className="relative w-full h-full">
      <div id="map" className="w-full h-full" />
      
      {/* Map type controls */}
      <div className="absolute top-3 right-3 bg-white rounded shadow-md flex overflow-hidden">
        <button
          onClick={() => typeof google !== 'undefined' && setMapType(google.maps.MapTypeId.ROADMAP)}
          className={`px-4 py-2 text-sm font-medium transition ${
            mapType === (typeof google !== 'undefined' ? google.maps.MapTypeId.ROADMAP : 'roadmap')
              ? 'bg-blue-50 text-blue-600 font-semibold'
              : 'text-gray-600 hover:bg-gray-100'
          }`}
        >
          Map
        </button>
        <button
          onClick={() => typeof google !== 'undefined' && setMapType(google.maps.MapTypeId.SATELLITE)}
          className={`px-4 py-2 text-sm font-medium transition ${
            mapType === (typeof google !== 'undefined' ? google.maps.MapTypeId.SATELLITE : 'satellite')
              ? 'bg-blue-50 text-blue-600 font-semibold'
              : 'text-gray-600 hover:bg-gray-100'
          }`}
        >
          Satellite
        </button>
      </div>
    </div>
  );
}
