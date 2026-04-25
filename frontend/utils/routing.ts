/**
 * Routing utilities for Google Maps Directions API
 */

export interface RouteOptions {
  origin: google.maps.LatLngLiteral | string;
  destination: google.maps.LatLngLiteral | string;
  travelMode?: google.maps.TravelMode;
  waypoints?: google.maps.DirectionsWaypoint[];
}

export interface RouteResult {
  success: boolean;
  route?: google.maps.DirectionsResult;
  distance?: string;
  duration?: string;
  error?: string;
}

/**
 * Get directions from origin to destination using Google Maps Directions API
 */
export async function getDirections(
  options: RouteOptions
): Promise<RouteResult> {
  return new Promise((resolve) => {
    if (typeof google === 'undefined' || !google.maps) {
      resolve({
        success: false,
        error: 'Google Maps API not loaded',
      });
      return;
    }

    const directionsService = new google.maps.DirectionsService();

    const request: google.maps.DirectionsRequest = {
      origin: options.origin,
      destination: options.destination,
      travelMode: options.travelMode || google.maps.TravelMode.DRIVING,
      waypoints: options.waypoints,
    };

    directionsService.route(request, (result, status) => {
      if (status === google.maps.DirectionsStatus.OK && result) {
        const route = result.routes[0];
        const leg = route.legs[0];

        resolve({
          success: true,
          route: result,
          distance: leg.distance?.text,
          duration: leg.duration?.text,
        });
      } else {
        resolve({
          success: false,
          error: `Directions request failed: ${status}`,
        });
      }
    });
  });
}

/**
 * Get user's current location using browser geolocation API
 */
export async function getCurrentLocation(): Promise<{
  success: boolean;
  location?: google.maps.LatLngLiteral;
  error?: string;
}> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve({
        success: false,
        error: 'Geolocation is not supported by your browser',
      });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          success: true,
          location: {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          },
        });
      },
      (error) => {
        let errorMessage = 'Unable to retrieve your location';
        
        switch (error.code) {
          case error.PERMISSION_DENIED:
            errorMessage = 'Location permission denied';
            break;
          case error.POSITION_UNAVAILABLE:
            errorMessage = 'Location information unavailable';
            break;
          case error.TIMEOUT:
            errorMessage = 'Location request timed out';
            break;
        }

        resolve({
          success: false,
          error: errorMessage,
        });
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  });
}

/**
 * Calculate optimized route through multiple destinations
 */
export async function getOptimizedRoute(
  origin: google.maps.LatLngLiteral | string,
  destinations: google.maps.LatLngLiteral[],
  travelMode: google.maps.TravelMode = google.maps.TravelMode.DRIVING
): Promise<RouteResult> {
  if (destinations.length === 0) {
    return {
      success: false,
      error: 'No destinations provided',
    };
  }

  // If only one destination, route directly
  if (destinations.length === 1) {
    return getDirections({
      origin,
      destination: destinations[0],
      travelMode,
    });
  }

  // For multiple destinations, use waypoints
  const waypoints: google.maps.DirectionsWaypoint[] = destinations
    .slice(0, -1)
    .map((location) => ({
      location,
      stopover: true,
    }));

  return getDirections({
    origin,
    destination: destinations[destinations.length - 1],
    waypoints,
    travelMode,
  });
}
