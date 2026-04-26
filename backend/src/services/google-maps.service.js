import axios from 'axios';

/**
 * Google Maps Places API geocoding service.
 * Uses Find Place from Text to resolve AI-extracted location names to map pins.
 */

class GoogleMapsService {
  constructor() {
    this.apiKey = process.env.GOOGLE_MAPS_API_KEY;
    this.endpoint = 'https://maps.googleapis.com/maps/api/place/findplacefromtext/json';
    this.placesTextSearchEndpoint = 'https://places.googleapis.com/v1/places:searchText';
    this.placesAutocompleteEndpoint = 'https://places.googleapis.com/v1/places:autocomplete';
    this.placesDetailsEndpoint = 'https://places.googleapis.com/v1/places';
    this.placesFieldMask = [
      'places.id',
      'places.displayName',
      'places.formattedAddress',
      'places.location',
      'places.types',
      'places.primaryType',
      'places.priceLevel',
      'places.rating'
    ].join(',');
    this.placeDetailsFieldMask = [
      'id',
      'displayName',
      'formattedAddress',
      'location',
      'types',
      'primaryType',
      'priceLevel',
      'rating'
    ].join(',');
    this.cityAutocompleteFieldMask = [
      'suggestions.placePrediction.placeId',
      'suggestions.placePrediction.text.text',
      'suggestions.placePrediction.structuredFormat.mainText.text',
      'suggestions.placePrediction.structuredFormat.secondaryText.text'
    ].join(',');
  }

  normalizePlace(place = {}) {
    const displayName = place.displayName?.text || place.display_name || place.name || '';
    const latitude = place.location?.latitude ?? place.latitude ?? place.lat;
    const longitude = place.location?.longitude ?? place.longitude ?? place.lng;

    return {
      place_id: place.id || place.place_id || '',
      name: String(displayName || '').trim(),
      formatted_address: place.formattedAddress || place.formatted_address || '',
      latitude: typeof latitude === 'number' ? latitude : Number(latitude),
      longitude: typeof longitude === 'number' ? longitude : Number(longitude),
      types: Array.isArray(place.types) ? place.types : [],
      primary_type: place.primaryType || place.primary_type || '',
      price_level: place.priceLevel || place.price_level || '',
      rating: typeof place.rating === 'number' ? place.rating : undefined,
      mapped: Number.isFinite(Number(latitude)) && Number.isFinite(Number(longitude))
    };
  }

  inferCityFromAddress(address = '') {
    const parts = String(address).split(',').map((part) => part.trim()).filter(Boolean);
    return parts.length >= 2 ? parts[parts.length - 3] || parts[parts.length - 2] : '';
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
          fields: 'formatted_address,geometry,place_id,name',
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
            place_id: candidate.place_id,
            name: location.name || candidate.name,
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

  async searchPlaces(query, options = {}) {
    if (!this.apiKey) {
      const error = new Error('GOOGLE_MAPS_API_KEY is not set');
      error.code = 'GOOGLE_MAPS_KEY_MISSING';
      error.statusCode = 500;
      throw error;
    }

    const textQuery = [query, options.city].filter(Boolean).join(', ').trim();
    if (!textQuery) {
      const error = new Error('query is required');
      error.code = 'MISSING_QUERY';
      error.statusCode = 400;
      throw error;
    }

    const response = await axios.post(
      this.placesTextSearchEndpoint,
      {
        textQuery,
        pageSize: Math.min(Math.max(Number(options.limit) || 5, 1), 10)
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': this.apiKey,
          'X-Goog-FieldMask': this.placesFieldMask
        },
        timeout: 15000
      }
    );

    return (response.data?.places || [])
      .map((place) => {
        const normalized = this.normalizePlace(place);
        return {
          ...normalized,
          city: options.city || this.inferCityFromAddress(normalized.formatted_address)
        };
      })
      .filter((place) => place.name && place.mapped);
  }

  async autocompleteCities(input, options = {}) {
    if (!this.apiKey) {
      const error = new Error('GOOGLE_MAPS_API_KEY is not set');
      error.code = 'GOOGLE_MAPS_KEY_MISSING';
      error.statusCode = 500;
      throw error;
    }

    const textInput = String(input || '').trim();
    if (!textInput) {
      const error = new Error('input is required');
      error.code = 'MISSING_INPUT';
      error.statusCode = 400;
      throw error;
    }

    const response = await axios.post(
      this.placesAutocompleteEndpoint,
      {
        input: textInput,
        includedPrimaryTypes: ['(cities)']
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': this.apiKey,
          'X-Goog-FieldMask': this.cityAutocompleteFieldMask
        },
        timeout: 15000
      }
    );

    const limit = Math.min(Math.max(Number(options.limit) || 5, 1), 5);

    return (response.data?.suggestions || [])
      .map((suggestion) => {
        const prediction = suggestion.placePrediction || {};
        const text = prediction.text?.text || '';
        const name = prediction.structuredFormat?.mainText?.text || text.split(',')[0] || '';
        const secondaryText = prediction.structuredFormat?.secondaryText?.text || text.replace(name, '').replace(/^,\s*/, '');

        return {
          place_id: prediction.placeId || '',
          name: String(name).trim(),
          text: String(text || name).trim(),
          secondary_text: String(secondaryText || '').trim()
        };
      })
      .filter((city) => city.place_id && city.name)
      .slice(0, limit);
  }

  async getPlaceDetails(placeId) {
    if (!this.apiKey) {
      const error = new Error('GOOGLE_MAPS_API_KEY is not set');
      error.code = 'GOOGLE_MAPS_KEY_MISSING';
      error.statusCode = 500;
      throw error;
    }

    if (!placeId) {
      const error = new Error('place_id is required');
      error.code = 'MISSING_PLACE_ID';
      error.statusCode = 400;
      throw error;
    }

    const response = await axios.get(`${this.placesDetailsEndpoint}/${encodeURIComponent(placeId)}`, {
      headers: {
        'X-Goog-Api-Key': this.apiKey,
        'X-Goog-FieldMask': this.placeDetailsFieldMask
      },
      timeout: 15000
    });

    return this.normalizePlace(response.data || {});
  }

  async normalizePlannerPlace(place, city) {
    const normalized = this.normalizePlace(place);
    const hasCoordinates = normalized.mapped;

    if (hasCoordinates) {
      return {
        ...place,
        ...normalized,
        city: place.city || city || this.inferCityFromAddress(normalized.formatted_address)
      };
    }

    const name = place?.name || place?.displayName?.text;
    if (!name) {
      return {
        ...place,
        mapped: false
      };
    }

    const matches = await this.searchPlaces(name, { city, limit: 1 });
    return matches[0] ? { ...place, ...matches[0], city: place.city || matches[0].city || city } : {
      ...place,
      mapped: false
    };
  }
}

export default new GoogleMapsService();
