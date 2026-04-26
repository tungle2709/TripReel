"use client";

import { useEffect, useRef, useState } from "react";
import NeighbourhoodModal from "./NeighbourhoodModal";
import type { TravelPlanData } from "./TravelPlannerPanel";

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
  travelPlan?: TravelPlanData | null;
  selectedPlanStop?: { dayIndex: number; stopIndex: number } | null;
  onPlanStopClick?: (dayIndex: number, stopIndex: number) => void;
}

const PLACE_TYPES = [
  { id: 'restaurant', label: 'Restaurants and cafes', color: '#E74C3C' },
  { id: 'atm', label: 'ATMs and banks', color: '#3498DB' },
  { id: 'movie_theater', label: 'Arts and entertainment', color: '#9B59B6' },
  { id: 'tourist_attraction', label: 'Tourist attractions', color: '#E67E22' },
  { id: 'school', label: 'Schools', color: '#2980B9' },
  { id: 'laundry', label: 'Laundrette', color: '#16A085' },
  { id: 'grocery_or_supermarket', label: 'Groceries', color: '#27AE60' },
  { id: 'post_office', label: 'Post Office', color: '#D35400' },
  { id: 'shopping_mall', label: 'Shopping', color: '#8E44AD' },
  { id: 'library', label: 'Library', color: '#2C3E50' },
  { id: 'park', label: 'Parks and gyms', color: '#27AE60' },
  { id: 'hospital', label: 'Hospitals & pharmacies', color: '#C0392B' },
  { id: 'night_club', label: 'Nightlife', color: '#9B59B6' },
  { id: 'police', label: 'Police & fire station', color: '#34495E' }
];

export default function MapView({
  locations,
  selectedIndex,
  onPinClick,
  travelPlan = null,
  selectedPlanStop = null,
  onPlanStopClick,
}: MapViewProps) {
  const mapRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<Array<google.maps.Marker | null>>([]);
  const planMarkersRef = useRef<Map<string, google.maps.Marker>>(new Map());
  const planPolylinesRef = useRef<google.maps.Polyline[]>([]);
  const neighbourhoodMarkersRef = useRef<google.maps.Marker[]>([]);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);
  const placesServiceRef = useRef<google.maps.places.PlacesService | null>(null);
  const [mapType, setMapType] = useState<google.maps.MapTypeId>(
    typeof google !== 'undefined' ? google.maps.MapTypeId.ROADMAP : 'roadmap' as any
  );
  const [isGoogleReady, setIsGoogleReady] = useState(false);
  const [showNeighbourhoodModal, setShowNeighbourhoodModal] = useState(false);
  const [showDiscoverButton, setShowDiscoverButton] = useState(false);

  const decodePolyline = (encoded: string) => {
    let index = 0;
    let lat = 0;
    let lng = 0;
    const path: google.maps.LatLngLiteral[] = [];

    while (index < encoded.length) {
      let result = 0;
      let shift = 0;
      let byte = 0;

      do {
        byte = encoded.charCodeAt(index++) - 63;
        result |= (byte & 0x1f) << shift;
        shift += 5;
      } while (byte >= 0x20);

      const deltaLat = result & 1 ? ~(result >> 1) : result >> 1;
      lat += deltaLat;
      result = 0;
      shift = 0;

      do {
        byte = encoded.charCodeAt(index++) - 63;
        result |= (byte & 0x1f) << shift;
        shift += 5;
      } while (byte >= 0x20);

      const deltaLng = result & 1 ? ~(result >> 1) : result >> 1;
      lng += deltaLng;
      path.push({ lat: lat / 1e5, lng: lng / 1e5 });
    }

    return path;
  };

  const clearPlanOverlays = () => {
    planMarkersRef.current.forEach((marker) => marker.setMap(null));
    planMarkersRef.current.clear();
    planPolylinesRef.current.forEach((polyline) => polyline.setMap(null));
    planPolylinesRef.current = [];
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (window.google?.maps) {
      setIsGoogleReady(true);
      return;
    }

    const interval = window.setInterval(() => {
      if (window.google?.maps) {
        setIsGoogleReady(true);
        window.clearInterval(interval);
      }
    }, 100);

    return () => window.clearInterval(interval);
  }, []);

  // Initialize map
  useEffect(() => {
    if (!isGoogleReady || typeof window === 'undefined' || !window.google) return;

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
    placesServiceRef.current = new google.maps.places.PlacesService(mapRef.current);
  }, [isGoogleReady]);

  // Update markers when locations change
  useEffect(() => {
    if (!mapRef.current) return;

    // Clear existing markers
    markersRef.current.forEach(m => m?.setMap(null));
    markersRef.current = [];

    const bounds = new google.maps.LatLngBounds();
    let mappedCount = 0;

    if (travelPlan?.days?.length) {
      setShowDiscoverButton(false);
      return;
    }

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
      markersRef.current[index] = marker;
      bounds.extend(marker.getPosition()!);
      mappedCount++;
    });

    if (mappedCount > 0) {
      mapRef.current.fitBounds(bounds);
      setShowDiscoverButton(true);
    } else {
      setShowDiscoverButton(false);
    }
  }, [locations, onPinClick, travelPlan]);

  // Handle selected location
  useEffect(() => {
    if (!mapRef.current || selectedIndex === null) return;
    if (travelPlan?.days?.length) return;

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
  }, [selectedIndex, locations, travelPlan]);

  useEffect(() => {
    if (!mapRef.current) return;

    clearPlanOverlays();

    if (!travelPlan?.days?.length) {
      return;
    }

    const dayColors = ['#2563EB', '#DC2626', '#059669', '#D97706', '#7C3AED', '#0891B2', '#BE123C'];
    const bounds = new google.maps.LatLngBounds();
    let hasBounds = false;

    if (
      travelPlan.base_place &&
      typeof travelPlan.base_place.latitude === 'number' &&
      typeof travelPlan.base_place.longitude === 'number'
    ) {
      const basePosition = {
        lat: travelPlan.base_place.latitude,
        lng: travelPlan.base_place.longitude,
      };
      const baseMarker = new google.maps.Marker({
        position: basePosition,
        map: mapRef.current,
        title: travelPlan.base_place.name,
        label: { text: 'B', color: '#fff', fontSize: '12px', fontWeight: 'bold' },
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          fillColor: '#111827',
          fillOpacity: 1,
          strokeColor: '#FFFFFF',
          strokeWeight: 2,
          scale: 10,
        },
      });
      planMarkersRef.current.set('base', baseMarker);
      bounds.extend(basePosition);
      hasBounds = true;
    }

    travelPlan.days.forEach((day, dayArrayIndex) => {
      const color = dayColors[dayArrayIndex % dayColors.length];
      const encodedPieces = (day.route_polyline || '')
        .split('|')
        .map((piece) => piece.trim())
        .filter(Boolean);

      encodedPieces.forEach((encoded) => {
        try {
          const path = decodePolyline(encoded);
          if (path.length === 0) return;

          const polyline = new google.maps.Polyline({
            path,
            map: mapRef.current,
            strokeColor: color,
            strokeOpacity: 0.85,
            strokeWeight: 5,
          });
          planPolylinesRef.current.push(polyline);
          path.forEach((point) => bounds.extend(point));
          hasBounds = true;
        } catch (error) {
          console.warn('Failed to decode route polyline:', error);
        }
      });

      day.stops.forEach((stop, stopIndex) => {
        const latitude = stop.place.latitude;
        const longitude = stop.place.longitude;
        if (typeof latitude !== 'number' || typeof longitude !== 'number') return;

        const markerKey = `${day.day_index}-${stopIndex}`;
        const position = { lat: latitude, lng: longitude };
        const marker = new google.maps.Marker({
          position,
          map: mapRef.current,
          title: stop.place.name,
          label: { text: String(stop.stop_number), color: '#fff', fontSize: '12px', fontWeight: 'bold' },
          icon: {
            path: 'M10 27c-.2 0-.2 0-.5-1-.3-.8-.7-2-1.6-3.5-1-1.5-2-2.7-3-3.8-2.2-2.8-3.9-5-3.9-8.8C1 4.9 5 1 10 1s9 4 9 8.9c0 3.9-1.8 6-4 8.8-1 1.2-1.9 2.4-2.8 3.8-1 1.5-1.4 2.7-1.6 3.5-.3 1-.4 1-.6 1Z',
            fillColor: color,
            fillOpacity: 1,
            strokeColor: '#FFFFFF',
            strokeWeight: 2,
            scale: 1.25,
            anchor: new google.maps.Point(10, 27),
            labelOrigin: new google.maps.Point(10, 9),
          },
          zIndex: 2000 + stop.stop_number,
        });

        marker.addListener('click', () => {
          onPlanStopClick?.(day.day_index, stopIndex);
          if (infoWindowRef.current) {
            infoWindowRef.current.setContent(`
              <div style="font-family:Arial,sans-serif;max-width:240px">
                <div style="font-weight:700;font-size:14px;margin-bottom:4px">${day.label} - Stop ${stop.stop_number}</div>
                <div style="font-weight:600;font-size:14px;margin-bottom:4px">${stop.place.name}</div>
                <div style="font-size:12px;color:#5f6368;margin-bottom:4px">${stop.display_arrival_time || ''} to ${stop.display_departure_time || ''}</div>
                ${stop.place.recommendation ? `<div style="font-size:12px;color:#374151;line-height:1.4">${stop.place.recommendation}</div>` : ''}
              </div>
            `);
            infoWindowRef.current.open(mapRef.current, marker);
          }
        });

        planMarkersRef.current.set(markerKey, marker);
        bounds.extend(position);
        hasBounds = true;
      });
    });

    if (hasBounds) {
      mapRef.current.fitBounds(bounds, 56);
    }

    return clearPlanOverlays;
  }, [travelPlan, onPlanStopClick]);

  useEffect(() => {
    if (!mapRef.current || !travelPlan?.days?.length || !selectedPlanStop) return;

    const marker = planMarkersRef.current.get(`${selectedPlanStop.dayIndex}-${selectedPlanStop.stopIndex}`);
    if (!marker) return;

    const position = marker.getPosition();
    if (position) {
      mapRef.current.panTo(position);
      mapRef.current.setZoom(Math.max(mapRef.current.getZoom() || 13, 14));
    }

    const day = travelPlan.days.find((item) => item.day_index === selectedPlanStop.dayIndex);
    const stop = day?.stops[selectedPlanStop.stopIndex];
    if (stop && infoWindowRef.current) {
      infoWindowRef.current.setContent(`
        <div style="font-family:Arial,sans-serif;max-width:240px">
          <div style="font-weight:700;font-size:14px;margin-bottom:4px">${day?.label || 'Day'} - Stop ${stop.stop_number}</div>
          <div style="font-weight:600;font-size:14px;margin-bottom:4px">${stop.place.name}</div>
          <div style="font-size:12px;color:#5f6368;margin-bottom:4px">${stop.display_arrival_time || ''} to ${stop.display_departure_time || ''}</div>
          ${stop.place.recommendation ? `<div style="font-size:12px;color:#374151;line-height:1.4">${stop.place.recommendation}</div>` : ''}
        </div>
      `);
      infoWindowRef.current.open(mapRef.current, marker);
    }
  }, [selectedPlanStop, travelPlan]);

  // Update map type
  useEffect(() => {
    if (mapRef.current && typeof google !== 'undefined') {
      mapRef.current.setMapTypeId(mapType);
    }
  }, [mapType]);

  // Clear neighbourhood markers
  const clearNeighbourhoodMarkers = () => {
    neighbourhoodMarkersRef.current.forEach(m => m.setMap(null));
    neighbourhoodMarkersRef.current = [];
  };

  // Handle neighbourhood discovery
  const handleNeighbourhoodApply = (selectedTypes: string[], density: number) => {
    if (!mapRef.current || !placesServiceRef.current || locations.length === 0) return;

    console.log('Starting neighbourhood search...', { selectedTypes, density });
    clearNeighbourhoodMarkers();

    // Get center point of all locations
    const bounds = new google.maps.LatLngBounds();
    locations.forEach(loc => {
      if (loc.latitude && loc.longitude) {
        bounds.extend(new google.maps.LatLng(loc.latitude, loc.longitude));
      }
    });
    
    const center = bounds.getCenter();
    console.log('Search center:', center.lat(), center.lng());

    let totalMarkersCreated = 0;
    const totalSearches = selectedTypes.length;
    let completedSearches = 0;

    // Search for each selected place type with retry logic
    selectedTypes.forEach(type => {
      const searchWithRetry = (retryCount = 0) => {
        const request: google.maps.places.PlaceSearchRequest = {
          location: center,
          radius: 2000, // 2km radius
          type: type
        };

        console.log(`Searching for ${type}... (attempt ${retryCount + 1})`);

        placesServiceRef.current!.nearbySearch(request, (results, status) => {
          console.log(`${type} search status:`, status, 'results:', results?.length || 0);
          
          // Handle rate limiting with exponential backoff
          if (status === google.maps.places.PlacesServiceStatus.OVER_QUERY_LIMIT && retryCount < 5) {
            const delay = (Math.pow(2, retryCount) + Math.random()) * 500;
            console.log(`Rate limited for ${type}, retrying in ${delay}ms...`);
            setTimeout(() => searchWithRetry(retryCount + 1), delay);
            return;
          }
          
          if (status === google.maps.places.PlacesServiceStatus.OK && results) {
            const limitedResults = results.slice(0, density);
            
            console.log(`Creating ${limitedResults.length} markers for ${type}`);
            
            limitedResults.forEach(place => {
              if (place.geometry?.location) {
                createNeighbourhoodMarker(place, type);
                totalMarkersCreated++;
              }
            });
          } else {
            console.warn(`Failed to get ${type}:`, status);
          }

          completedSearches++;

          // When all searches complete, adjust map bounds to show all markers
          if (completedSearches === totalSearches) {
            console.log(`All searches complete. Total markers created: ${totalMarkersCreated}`);
            
            if (neighbourhoodMarkersRef.current.length > 0) {
              const markerBounds = new google.maps.LatLngBounds();
              
              // Include original location markers
              locations.forEach(loc => {
                if (loc.latitude && loc.longitude) {
                  markerBounds.extend(new google.maps.LatLng(loc.latitude, loc.longitude));
                }
              });
              
              // Include neighbourhood markers
              neighbourhoodMarkersRef.current.forEach(marker => {
                const pos = marker.getPosition();
                if (pos) markerBounds.extend(pos);
              });
              
              // Fit map to show all markers
              mapRef.current?.fitBounds(markerBounds, 50);
              console.log('Map bounds adjusted to show all markers');
            }
          }
        });
      };

      searchWithRetry();
    });
  };

  // Create neighbourhood marker
  const createNeighbourhoodMarker = (place: google.maps.places.PlaceResult, type: string) => {
    if (!place.geometry?.location || !mapRef.current) {
      console.warn('Place has no location:', place.name);
      return;
    }

    const placeType = PLACE_TYPES.find(t => t.id === type);
    if (!placeType) {
      console.warn('Unknown place type:', type);
      return;
    }

    console.log('Creating marker for:', place.name, 'at', place.geometry.location.lat(), place.geometry.location.lng(), 'color:', placeType.color);

    // Use custom pin shape similar to Google's example
    const pinPath = 'M13 0C5.817 0 0 5.93 0 13.267c0 7.862 5.59 10.81 9.555 17.624C12.09 35.248 11.342 38 13 38c1.723 0 .975-2.817 3.445-7.043C20.085 24.503 26 21.162 26 13.267 26 5.93 20.183 0 13 0Z';

    const marker = new google.maps.Marker({
      position: place.geometry.location,
      map: mapRef.current,
      icon: {
        path: pinPath,
        fillColor: placeType.color,
        fillOpacity: 1,
        strokeColor: '#FFFFFF',
        strokeWeight: 2,
        scale: 0.8,
        anchor: new google.maps.Point(13, 38),
      },
      title: place.name,
      zIndex: 1000,
      animation: google.maps.Animation.DROP,
    });

    marker.addListener('click', () => {
      if (infoWindowRef.current) {
        const rating = place.rating ? `
          <div style="display:flex;align-items:center;gap:4px;margin-top:4px;">
            <span style="font-weight:600;">${place.rating}</span>
            <span style="color:#FBBC04;">★</span>
            ${place.user_ratings_total ? `<span style="color:#5f6368;font-size:11px;">(${place.user_ratings_total})</span>` : ''}
          </div>
        ` : '';

        infoWindowRef.current.setContent(`
          <div style="font-family:'Roboto',Arial,sans-serif;max-width:240px;padding:4px;">
            <div style="font-weight:600;font-size:15px;margin-bottom:2px;color:#202124;">${place.name}</div>
            <div style="font-size:12px;color:#5f6368;margin-bottom:2px;">${placeType.label}</div>
            ${place.vicinity ? `<div style="font-size:11px;color:#80868b;margin-top:6px;">${place.vicinity}</div>` : ''}
            ${rating}
            ${place.opening_hours?.open_now !== undefined ? `
              <div style="font-size:11px;margin-top:6px;color:${place.opening_hours.open_now ? '#188038' : '#d93025'};">
                ${place.opening_hours.open_now ? '● Open now' : '● Closed'}
              </div>
            ` : ''}
          </div>
        `);
        infoWindowRef.current.open(mapRef.current, marker);
      }
    });

    neighbourhoodMarkersRef.current.push(marker);
    console.log('Marker created. Total markers:', neighbourhoodMarkersRef.current.length);
  };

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

      {/* Neighbourhood Discovery Button */}
      {showDiscoverButton && !travelPlan?.days?.length && (
        <button
          onClick={() => setShowNeighbourhoodModal(true)}
          className="absolute bottom-6 right-6 bg-gradient-to-r from-[#2C5F66] to-[#1A3A3F] text-white 
            px-6 py-3.5 rounded-lg text-sm font-semibold shadow-lg hover:shadow-xl 
            hover:-translate-y-0.5 transition-all duration-300"
        >
          🗺️ Discover Neighbourhood
        </button>
      )}

      {/* Neighbourhood Modal */}
      <NeighbourhoodModal
        isOpen={showNeighbourhoodModal}
        onClose={() => setShowNeighbourhoodModal(false)}
        onApply={handleNeighbourhoodApply}
      />
    </div>
  );
}
