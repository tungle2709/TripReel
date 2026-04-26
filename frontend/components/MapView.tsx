"use client";

import { useEffect, useRef, useState } from "react";
import NeighbourhoodModal from "./NeighbourhoodModal";
import { getCurrentLocation, getOptimizedRoute } from "@/utils/routing";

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
}: MapViewProps) {
  const mapRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<google.maps.Marker[]>([]);
  const neighbourhoodMarkersRef = useRef<google.maps.Marker[]>([]);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);
  const placesServiceRef = useRef<google.maps.places.PlacesService | null>(null);
  const directionsRendererRef = useRef<google.maps.DirectionsRenderer | null>(null);
  const userLocationMarkerRef = useRef<google.maps.Marker | null>(null);
  const [mapType, setMapType] = useState<google.maps.MapTypeId>(
    typeof google !== 'undefined' ? google.maps.MapTypeId.ROADMAP : 'roadmap' as any
  );
  const [showNeighbourhoodModal, setShowNeighbourhoodModal] = useState(false);
  const [showDiscoverButton, setShowDiscoverButton] = useState(false);
  const [isRoutingActive, setIsRoutingActive] = useState(false);
  const [routeInfo, setRouteInfo] = useState<{ distance: string; duration: string } | null>(null);
  const [userLocation, setUserLocation] = useState<google.maps.LatLngLiteral | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);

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
    placesServiceRef.current = new google.maps.places.PlacesService(mapRef.current);
    
    // Initialize directions renderer
    directionsRendererRef.current = new google.maps.DirectionsRenderer({
      map: mapRef.current,
      suppressMarkers: false,
      polylineOptions: {
        strokeColor: '#4285F4',
        strokeWeight: 5,
        strokeOpacity: 0.8,
      },
    });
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
      setShowDiscoverButton(true);
    } else {
      setShowDiscoverButton(false);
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
            <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.name || '')}&query_place_id=${place.place_id || ''}" 
              target="_blank" rel="noopener noreferrer"
              style="display:inline-block;margin-top:10px;font-size:12px;color:#1a73e8;font-weight:500;text-decoration:none;">
              View on Google Maps ↗
            </a>
          </div>
        `);
        infoWindowRef.current.open(mapRef.current, marker);
      }
    });

    neighbourhoodMarkersRef.current.push(marker);
    console.log('Marker created. Total markers:', neighbourhoodMarkersRef.current.length);
  };

  // Get user's current location and show on map
  const handleGetUserLocation = async () => {
    setLocationError(null);
    const result = await getCurrentLocation();
    
    if (!result.success || !result.location) {
      setLocationError(result.error || 'Failed to get your location');
      return;
    }

    setUserLocation(result.location);

    // Remove existing user location marker
    if (userLocationMarkerRef.current) {
      userLocationMarkerRef.current.setMap(null);
    }

    // Create user location marker
    if (mapRef.current) {
      userLocationMarkerRef.current = new google.maps.Marker({
        position: result.location,
        map: mapRef.current,
        icon: {
          path: google.maps.SymbolPath.CIRCLE,
          fillColor: '#4285F4',
          fillOpacity: 1,
          strokeColor: '#FFFFFF',
          strokeWeight: 3,
          scale: 10,
        },
        title: 'Your Location',
        zIndex: 10000,
      });

      // Pan to user location
      mapRef.current.panTo(result.location);
      mapRef.current.setZoom(14);
    }
  };

  // Route from user location to all destinations
  const handleRouteToDestinations = async () => {
    if (!userLocation) {
      alert('Please get your location first');
      return;
    }

    const destinations = locations
      .filter(loc => loc.mapped && loc.latitude && loc.longitude)
      .map(loc => ({ lat: loc.latitude!, lng: loc.longitude! }));

    if (destinations.length === 0) {
      alert('No destinations available');
      return;
    }

    setIsRoutingActive(true);

    // Try driving first, fall back to transit for international routes
    let result = await getOptimizedRoute(
      userLocation,
      destinations,
      google.maps.TravelMode.DRIVING
    );

    if (!result.success) {
      result = await getOptimizedRoute(
        userLocation,
        destinations,
        google.maps.TravelMode.TRANSIT
      );
    }

    if (result.success && result.route && directionsRendererRef.current) {
      directionsRendererRef.current.setDirections(result.route);
      setRouteInfo({
        distance: result.distance || 'N/A',
        duration: result.duration || 'N/A',
      });
    } else {
      setRouteInfo({ distance: 'No route found', duration: 'Locations may be too far' });
      setIsRoutingActive(true); // keep the clear button visible
    }
  };

  // Clear route
  const handleClearRoute = () => {
    if (directionsRendererRef.current) {
      directionsRendererRef.current.setDirections({ routes: [] } as any);
    }
    setIsRoutingActive(false);
    setRouteInfo(null);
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
      {showDiscoverButton && (
        <button
          onClick={() => setShowNeighbourhoodModal(true)}
          className="absolute bottom-6 right-6 bg-gradient-to-r from-[#2C5F66] to-[#1A3A3F] text-white 
            px-6 py-3.5 rounded-lg text-sm font-semibold shadow-lg hover:shadow-xl 
            hover:-translate-y-0.5 transition-all duration-300"
        >
          Discover Neighbourhood
        </button>
      )}

      {/* Routing Controls */}
      {showDiscoverButton && (
        <div className="absolute bottom-6 left-6 flex flex-col gap-2">
          {locationError && (
            <div className="bg-red-500 text-white px-4 py-2 rounded-lg text-xs shadow-lg">
              {locationError}
            </div>
          )}
          {!userLocation ? (
            <button
              onClick={handleGetUserLocation}
              className="bg-white text-gray-700 px-5 py-3 rounded-lg text-sm font-semibold 
                shadow-lg hover:shadow-xl hover:bg-gray-50 transition-all duration-300 
                flex items-center gap-2"
            >
              Get My Location
            </button>
          ) : !isRoutingActive ? (
            <button
              onClick={handleRouteToDestinations}
              className="bg-gradient-to-r from-blue-500 to-blue-600 text-white px-5 py-3 
                rounded-lg text-sm font-semibold shadow-lg hover:shadow-xl 
                hover:-translate-y-0.5 transition-all duration-300 flex items-center gap-2"
            >
              Route to Destinations
            </button>
          ) : (
            <div className="flex flex-col gap-2">
              <button
                onClick={handleClearRoute}
                className="bg-red-500 text-white px-5 py-3 rounded-lg text-sm font-semibold 
                  shadow-lg hover:shadow-xl hover:bg-red-600 transition-all duration-300"
              >
                ✕ Clear Route
              </button>
              {routeInfo && (
                <div className="bg-white px-4 py-3 rounded-lg shadow-lg text-sm">
                  <div className="font-semibold text-gray-800 mb-1">Route Info</div>
                  <div className="text-gray-600">Distance: {routeInfo.distance}</div>
                  <div className="text-gray-600">Duration: {routeInfo.duration}</div>
                </div>
              )}
            </div>
          )}
        </div>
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
