import axios from 'axios';

/**
 * Google Maps Places API geocoding service.
 * Uses Find Place from Text to resolve AI-extracted location names to map pins.
 */

class GoogleMapsService {
  constructor() {
    this.apiKey = process.env.GOOGLE_MAPS_API_KEY;
    this.endpoint = 'https://maps.googleapis.com/maps/api/place/findplacefromtext/json';
    this.reverseGeocodeEndpoint = 'https://maps.googleapis.com/maps/api/geocode/json';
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

    const requestBody = {
      textQuery,
      pageSize: Math.min(Math.max(Number(options.limit) || 5, 1), 10)
    };

    const biasLatitude = Number(options.locationBias?.latitude);
    const biasLongitude = Number(options.locationBias?.longitude);
    if (Number.isFinite(biasLatitude) && Number.isFinite(biasLongitude)) {
      requestBody.locationBias = {
        circle: {
          center: {
            latitude: biasLatitude,
            longitude: biasLongitude
          },
          radius: Math.min(Math.max(Number(options.locationBias?.radius) || 1500, 1), 50000)
        }
      };
    }

    const response = await axios.post(
      this.placesTextSearchEndpoint,
      requestBody,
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

  extractCityFromAddressComponents(components = []) {
    const preferredTypes = [
      'locality',
      'postal_town',
      'administrative_area_level_3',
      'administrative_area_level_2',
      'administrative_area_level_1'
    ];

    for (const type of preferredTypes) {
      const component = components.find((item) => item.types?.includes(type));
      if (component?.long_name) {
        return component.long_name;
      }
    }

    return '';
  }

  async reverseGeocodeCoordinates(latitude, longitude) {
    if (!this.apiKey) {
      const error = new Error('GOOGLE_MAPS_API_KEY is not set');
      error.code = 'GOOGLE_MAPS_KEY_MISSING';
      error.statusCode = 500;
      throw error;
    }

    const lat = Number(latitude);
    const lng = Number(longitude);

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      const error = new Error('latitude and longitude are required');
      error.code = 'INVALID_COORDINATES';
      error.statusCode = 400;
      throw error;
    }

    const response = await axios.get(this.reverseGeocodeEndpoint, {
      params: {
        latlng: `${lat},${lng}`,
        key: this.apiKey
      },
      timeout: 15000
    });

    const { status, results = [], error_message: errorMessage } = response.data || {};

    if (status === 'OK' && results.length > 0) {
      const result = results[0];
      return {
        place_id: result.place_id || '',
        formatted_address: result.formatted_address || '',
        city: this.extractCityFromAddressComponents(result.address_components || []) ||
          this.inferCityFromAddress(result.formatted_address),
        types: result.types || []
      };
    }

    const error = new Error(errorMessage || `Reverse geocoding returned ${status || 'UNKNOWN'}`);
    error.code = status || 'REVERSE_GEOCODE_ERROR';
    error.statusCode = status === 'ZERO_RESULTS' ? 422 : 502;
    throw error;
  }

  async identifyPlaceFromCoordinates({ name, latitude, longitude, textHints = [] }) {
    const label = String(name || '').trim();
    const lat = Number(latitude);
    const lng = Number(longitude);

    if (!label) {
      const error = new Error('Landmark name is required');
      error.code = 'MISSING_LANDMARK_NAME';
      error.statusCode = 400;
      throw error;
    }

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      const error = new Error('Landmark coordinates are required');
      error.code = 'INVALID_COORDINATES';
      error.statusCode = 400;
      throw error;
    }

    const reverse = await this.reverseGeocodeCoordinates(lat, lng);
    let placeMatch = null;
    const queries = [...new Set([
      label,
      ...textHints
        .map((hint) => String(hint || '').trim())
        .filter((hint) => hint && hint.toLowerCase() !== label.toLowerCase())
    ])].slice(0, 6);

    for (const query of queries) {
      try {
        const matches = await this.searchPlaces(query, {
          city: reverse.city,
          limit: 1,
          locationBias: {
            latitude: lat,
            longitude: lng,
            radius: 3000
          }
        });
        placeMatch = matches[0] || null;
        if (placeMatch) {
          break;
        }
      } catch (error) {
        console.warn(`[GoogleMaps] Place search failed for Vision hint "${query}": ${error.message}`);
      }
    }

    if (placeMatch) {
      return {
        ...placeMatch,
        city: placeMatch.city || reverse.city,
        formatted_address: placeMatch.formatted_address || reverse.formatted_address,
        mapped: true
      };
    }

    if (!reverse.formatted_address) {
      const error = new Error('Google Maps could not identify an address for this landmark');
      error.code = 'NO_REVERSE_GEOCODE_RESULT';
      error.statusCode = 422;
      throw error;
    }

    return {
      place_id: reverse.place_id,
      name: label,
      city: reverse.city,
      latitude: lat,
      longitude: lng,
      formatted_address: reverse.formatted_address,
      types: reverse.types,
      primary_type: reverse.types?.[0] || '',
      mapped: true
    };
  }

  async identifyPlaceFromHints({ name, textHints = [] }) {
    const queries = [...new Set([
      name,
      ...textHints
    ]
      .map((hint) => String(hint || '').replace(/\s+/g, ' ').trim())
      .filter((hint) => hint.length >= 3)
    )].slice(0, 8);

    if (queries.length === 0) {
      const error = new Error('No usable Vision text or web hints were found for Google Maps search');
      error.code = 'NO_VISION_SEARCH_HINTS';
      error.statusCode = 422;
      throw error;
    }

    for (const query of queries) {
      try {
        const matches = await this.searchPlaces(query, { limit: 1 });
        const place = matches[0] || null;
        if (place?.mapped) {
          return {
            ...place,
            mapped: true
          };
        }
      } catch (error) {
        console.warn(`[GoogleMaps] Place search failed for Vision web/text hint "${query}": ${error.message}`);
      }
    }

    const error = new Error('Google Maps could not identify a place from the Vision text or web hints');
    error.code = 'NO_MAPS_PLACE_FROM_HINTS';
    error.statusCode = 422;
    throw error;
  }

  async identifyPlaceFromAgentCandidates(candidates = []) {
    const queries = [];

    for (const candidate of candidates) {
      const name = String(candidate?.name || '').trim();
      const city = String(candidate?.city || '').trim();
      const country = String(candidate?.country || '').trim();
      const query = String(candidate?.query || '').trim();

      if (query) {
        queries.push({ query, city });
      }

      if (name) {
        queries.push({
          query: [name, city, country].filter(Boolean).join(' '),
          city
        });
      }
    }

    const seen = new Set();
    const uniqueQueries = queries.filter((item) => {
      const key = `${item.query}|${item.city}`.toLowerCase();
      if (seen.has(key) || !item.query) {
        return false;
      }
      seen.add(key);
      return true;
    });

    for (const item of uniqueQueries) {
      try {
        const matches = await this.searchPlaces(item.query, {
          city: item.city,
          limit: 1
        });
        const place = matches[0] || null;
        if (place?.mapped) {
          return {
            ...place,
            mapped: true
          };
        }
      } catch (error) {
        console.warn(`[GoogleMaps] Place search failed for AI candidate "${item.query}": ${error.message}`);
      }
    }

    const error = new Error('Google Maps could not validate any AI image location candidate');
    error.code = 'NO_MAPS_PLACE_FROM_AI_CANDIDATES';
    error.statusCode = 422;
    throw error;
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
