import axios from 'axios';

/**
 * Google Maps Places API geocoding service.
 * Uses Find Place from Text to resolve AI-extracted location names to map pins.
 */

class GoogleMapsService {
  constructor() {
    this.apiKey = process.env.GOOGLE_MAPS_API_KEY;
    this.endpoint = 'https://maps.googleapis.com/maps/api/place/findplacefromtext/json';
  }

  /**
   * Geocode one location using Google Places Find Place from Text.
   * @param {Object} location - AI-extracted location
   * @returns {Promise<Object>} Location with mapped flag and coordinates when found
   */
  async geocodeLocation(location) {
    const baseLocation = {
      ...location,
      mapped: false
    };

    if (!this.apiKey) {
      console.warn('[GoogleMaps] GOOGLE_MAPS_API_KEY is not set; marking location unmapped');
      return baseLocation;
    }

    const name = String(location?.name || '').trim();
    const city = String(location?.city || '').trim();

    if (!name || !city) {
      console.warn('[GoogleMaps] Missing location name or city; marking unmapped:', location);
      return baseLocation;
    }

    const input = `${name}, ${city}`;

    try {
      console.log(`[GoogleMaps] Geocoding: ${input}`);

      const response = await axios.get(this.endpoint, {
        params: {
          input,
          inputtype: 'textquery',
          fields: 'formatted_address,geometry',
          key: this.apiKey
        },
        timeout: 15000
      });

      const { status, candidates = [], error_message: errorMessage } = response.data || {};

      if (status === 'OK' && candidates.length > 0) {
        const candidate = candidates[0];
        const coordinates = candidate.geometry?.location;

        if (typeof coordinates?.lat === 'number' && typeof coordinates?.lng === 'number') {
          return {
            ...location,
            latitude: coordinates.lat,
            longitude: coordinates.lng,
            formatted_address: candidate.formatted_address,
            mapped: true
          };
        }

        console.warn(`[GoogleMaps] OK response without geometry for ${input}; marking unmapped`);
        return baseLocation;
      }

      if (['ZERO_RESULTS', 'OVER_QUERY_LIMIT', 'INVALID_REQUEST', 'REQUEST_DENIED', 'UNKNOWN_ERROR'].includes(status)) {
        console.warn(`[GoogleMaps] ${status} for ${input}${errorMessage ? `: ${errorMessage}` : ''}`);
        return baseLocation;
      }

      console.warn(`[GoogleMaps] Unexpected status ${status || 'UNKNOWN'} for ${input}${errorMessage ? `: ${errorMessage}` : ''}`);
      return baseLocation;
    } catch (error) {
      console.warn(`[GoogleMaps] Network/API error for ${input}: ${error.message}`);
      return baseLocation;
    }
  }

  /**
   * Geocode a list of locations.
   * @param {Array<Object>} locations - AI-extracted locations
   * @returns {Promise<Array<Object>>} Geocoded locations
   */
  async geocodeLocations(locations = []) {
    const geocoded = [];

    for (const location of locations) {
      geocoded.push(await this.geocodeLocation(location));
    }

    return geocoded;
  }
}

export default new GoogleMapsService();
