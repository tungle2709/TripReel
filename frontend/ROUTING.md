# Routing Feature Documentation

## Overview
The routing feature allows users to get directions from their current location to all the destinations shown on the map. It uses the Google Maps Directions API and browser's Geolocation API.

## Features

### 1. Get Current Location
- Click the **"📍 Get My Location"** button to access your current GPS coordinates
- The app will request location permission from your browser
- Your location will be marked with a blue circle on the map

### 2. Route to Destinations
- After getting your location, click **"🚗 Route to Destinations"**
- The app will calculate an optimized route through all mapped locations
- The route will be displayed as a blue line on the map
- Route information (distance and duration) will be shown

### 3. Clear Route
- Click **"✕ Clear Route"** to remove the route from the map
- You can then recalculate or get a new location

## Technical Implementation

### Files Created/Modified

#### `frontend/utils/routing.ts`
Contains utility functions for routing:

- **`getCurrentLocation()`**: Gets user's current GPS location using browser's Geolocation API
- **`getDirections(options)`**: Gets directions between two points using Google Maps Directions API
- **`getOptimizedRoute(origin, destinations, travelMode)`**: Calculates optimized route through multiple destinations

#### `frontend/components/MapView.tsx`
Updated with routing functionality:

- Added state management for routing (user location, route info, routing status)
- Added `directionsRendererRef` to display routes on the map
- Added `userLocationMarkerRef` to show user's current location
- Implemented three handler functions:
  - `handleGetUserLocation()`: Gets and displays user location
  - `handleRouteToDestinations()`: Calculates and displays route
  - `handleClearRoute()`: Clears the route from map

### API Usage

The routing feature uses:
1. **Browser Geolocation API** - to get user's current location
2. **Google Maps Directions API** - to calculate routes
3. **Google Maps DirectionsRenderer** - to display routes on the map

### Travel Modes Supported
Currently set to `DRIVING`, but the utility functions support:
- `DRIVING` (default)
- `WALKING`
- `BICYCLING`
- `TRANSIT`

## User Flow

1. User analyzes a TikTok video with travel locations
2. Locations are displayed on the map
3. User clicks "Get My Location" to enable routing
4. Browser requests location permission
5. User's location is marked on the map
6. User clicks "Route to Destinations"
7. App calculates optimized route through all locations
8. Route is displayed with distance and duration info
9. User can clear route and recalculate if needed

## Error Handling

The feature handles various error scenarios:
- Location permission denied
- Location unavailable
- Geolocation API not supported
- Directions API failures
- No destinations available

## Future Enhancements

Potential improvements:
- Allow users to select specific destinations to route to
- Add travel mode selection (driving, walking, transit, etc.)
- Show turn-by-turn directions
- Add waypoint reordering for better optimization
- Save routes for later reference
- Export routes to Google Maps app
