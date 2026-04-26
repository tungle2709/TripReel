import gcpAIAgentService from './gcp-ai-agent.service.js';

const enrichmentCache = new Map();

const TYPE_TAG_MAP = {
  restaurant: 'restaurant',
  cafe: 'restaurant',
  bakery: 'restaurant',
  bar: 'restaurant',
  meal_takeaway: 'restaurant',
  tourist_attraction: 'attraction',
  museum: 'museum',
  art_gallery: 'museum',
  park: 'park',
  library: 'library',
  shopping_mall: 'shopping',
  store: 'shopping',
  church: 'historic site',
  place_of_worship: 'historic site',
  amusement_park: 'attraction',
  aquarium: 'attraction',
  zoo: 'attraction'
};

class TravelEnrichmentService {
  cacheKey(place, city) {
    return `${place.place_id || place.name}|${city || place.city || ''}`.toLowerCase();
  }

  collectEventText(events = []) {
    const textParts = [];

    for (const event of events) {
      if (!event || event.author === 'user' || event.content?.role === 'user') {
        continue;
      }

      if (typeof event.output === 'string') {
        textParts.push(event.output);
      }

      const parts = event.content?.parts || [];
      for (const part of parts) {
        if (typeof part.text === 'string') {
          textParts.push(part.text);
        }
      }
    }

    return textParts.join('').trim();
  }

  deriveTagsFromPlaces(place) {
    const tags = new Set();

    for (const type of place.types || []) {
      if (TYPE_TAG_MAP[type]) {
        tags.add(TYPE_TAG_MAP[type]);
      }
    }

    if (place.primary_type && TYPE_TAG_MAP[place.primary_type]) {
      tags.add(TYPE_TAG_MAP[place.primary_type]);
    }

    return Array.from(tags);
  }

  normalizeAgentPlace(rawPlace = {}, originalPlace = {}) {
    const duration = Number(rawPlace.estimated_visit_minutes ?? rawPlace.duration_minutes);
    const tags = Array.isArray(rawPlace.tags)
      ? rawPlace.tags.map((tag) => String(tag).trim()).filter(Boolean)
      : [];
    const sourceUrls = Array.isArray(rawPlace.source_urls)
      ? rawPlace.source_urls.map((url) => String(url).trim()).filter(Boolean)
      : [];

    return {
      estimated_visit_minutes: Number.isFinite(duration)
        ? Math.min(Math.max(Math.round(duration), 20), 360)
        : undefined,
      tags,
      budget_estimate: rawPlace.budget_estimate ? String(rawPlace.budget_estimate).trim() : '',
      budget_level: rawPlace.budget_level ? String(rawPlace.budget_level).trim() : '',
      recommendation: rawPlace.recommendation ? String(rawPlace.recommendation).trim() : '',
      source_urls: sourceUrls,
      place_id: rawPlace.place_id || originalPlace.place_id || '',
      name: rawPlace.name || originalPlace.name
    };
  }

  applyTransparentDefaults(place) {
    const placeTags = this.deriveTagsFromPlaces(place);
    const isRestaurant = placeTags.includes('restaurant');
    const estimatedVisitMinutes = isRestaurant ? 75 : 90;

    return {
      estimated_visit_minutes: estimatedVisitMinutes,
      tags: placeTags.length > 0 ? placeTags : ['attraction'],
      budget_estimate: place.price_level || '',
      budget_level: place.price_level || '',
      recommendation: '',
      source_urls: [],
      enrichment_warning: 'AI did not return full enrichment for this place; used transparent planning defaults.'
    };
  }

  buildPrompt(places, city) {
    const placeList = places.map((place, index) => ({
      index,
      place_id: place.place_id || '',
      name: place.name,
      city: place.city || city,
      formatted_address: place.formatted_address || '',
      google_types: place.types || [],
      google_primary_type: place.primary_type || '',
      google_price_level: place.price_level || ''
    }));

    return [
      'You are a travel planning research agent for a TikTok travel map app.',
      'Use Google Search grounding when current web information helps estimate visit duration, budget, or attraction type.',
      `City: ${city}`,
      'For every place below, estimate how long a traveler should spend there and provide concise planning metadata.',
      'Return only raw JSON. No markdown.',
      'Schema:',
      '{"places":[{"index":number,"place_id":string,"name":string,"estimated_visit_minutes":number,"tags":[string],"budget_level":string,"budget_estimate":string,"recommendation":string,"source_urls":[string]}]}',
      'Allowed tag examples: restaurant, attraction, museum, park, library, shopping, historic site, waterfront, market, nightlife.',
      'Keep recommendations under 160 characters each.',
      '',
      JSON.stringify({ places: placeList }, null, 2)
    ].join('\n');
  }

  buildDiscoveryPrompt({ city, existingPlaces, count, days, maxStopsPerDay }) {
    const existing = existingPlaces.map((place) => ({
      name: place.name,
      city: place.city || city,
      formatted_address: place.formatted_address || '',
      tags: place.tags || place.types || []
    }));

    return [
      'You are the master travel planning agent.',
      'If the current itinerary does not have enough destinations, invoke the destination research worker.',
      'The worker must use Google Search grounding when current public web information helps identify high-quality destinations.',
      `City: ${city}`,
      `Needed additional destinations: ${count}`,
      `Trip length: ${days} day(s), ${maxStopsPerDay} stops per day.`,
      'Avoid duplicates of the existing places.',
      'Prefer a balanced mix of attractions, restaurants, museums, parks, markets, libraries, viewpoints, neighborhoods, and local landmarks.',
      'Return only raw JSON. No markdown.',
      'Schema:',
      '{"destinations":[{"name":string,"city":string,"reason":string,"tags":[string],"estimated_visit_minutes":number,"budget_level":string,"budget_estimate":string,"source_urls":[string]}]}',
      '',
      JSON.stringify({ existing_places: existing }, null, 2)
    ].join('\n');
  }

  normalizeDiscoveredDestination(rawDestination = {}, city) {
    const duration = Number(rawDestination.estimated_visit_minutes ?? rawDestination.duration_minutes);
    const tags = Array.isArray(rawDestination.tags)
      ? rawDestination.tags.map((tag) => String(tag).trim()).filter(Boolean)
      : [];
    const sourceUrls = Array.isArray(rawDestination.source_urls)
      ? rawDestination.source_urls.map((url) => String(url).trim()).filter(Boolean)
      : [];

    return {
      source: 'ai-discovery',
      ai_discovered: true,
      required: false,
      priority: false,
      name: String(rawDestination.name || '').trim(),
      city: String(rawDestination.city || city || '').trim(),
      notes: rawDestination.reason ? String(rawDestination.reason).trim() : '',
      recommendation: rawDestination.reason ? String(rawDestination.reason).trim() : '',
      tags,
      estimated_visit_minutes: Number.isFinite(duration)
        ? Math.min(Math.max(Math.round(duration), 20), 240)
        : undefined,
      budget_level: rawDestination.budget_level ? String(rawDestination.budget_level).trim() : '',
      budget_estimate: rawDestination.budget_estimate ? String(rawDestination.budget_estimate).trim() : '',
      source_urls: sourceUrls
    };
  }

  parseDestinationDiscovery(responseText, city) {
    const parsed = gcpAIAgentService.parseJsonFromText(responseText);
    const rawDestinations = Array.isArray(parsed.destinations)
      ? parsed.destinations
      : Array.isArray(parsed.places)
        ? parsed.places
        : Array.isArray(parsed.locations)
          ? parsed.locations
          : [];

    return rawDestinations
      .map((destination) => this.normalizeDiscoveredDestination(destination, city))
      .filter((destination) => destination.name && destination.city);
  }

  async discoverDestinations({ city, existingPlaces, count, days, maxStopsPerDay }) {
    if (count <= 0) {
      return [];
    }

    const message = {
      role: 'user',
      parts: [
        {
          text: this.buildDiscoveryPrompt({
            city,
            existingPlaces,
            count,
            days,
            maxStopsPerDay
          })
        }
      ]
    };

    try {
      const events = await gcpAIAgentService.queryAgent(message);
      const responseText = this.collectEventText(events);
      return this.parseDestinationDiscovery(responseText, city).slice(0, count);
    } catch (error) {
      const discoveryError = new Error(`Failed to discover additional destinations with AI agent: ${error.message}`);
      discoveryError.code = 'DESTINATION_DISCOVERY_FAILED';
      discoveryError.statusCode = error.response?.status || error.statusCode || 502;
      throw discoveryError;
    }
  }

  async enrichPlaces(places, city) {
    const uncached = [];
    const enrichedByKey = new Map();

    for (const place of places) {
      const key = this.cacheKey(place, city);
      if (enrichmentCache.has(key)) {
        enrichedByKey.set(key, { ...place, ...enrichmentCache.get(key) });
      } else {
        uncached.push(place);
      }
    }

    if (uncached.length === 0) {
      return places.map((place) => enrichedByKey.get(this.cacheKey(place, city)));
    }

    const message = {
      role: 'user',
      parts: [
        { text: this.buildPrompt(uncached, city) }
      ]
    };

    let agentPlaces = [];
    try {
      const events = await gcpAIAgentService.queryAgent(message);
      const responseText = this.collectEventText(events);
      const parsed = gcpAIAgentService.parseJsonFromText(responseText);
      agentPlaces = Array.isArray(parsed.places) ? parsed.places : [];
    } catch (error) {
      const enrichmentError = new Error(`Failed to enrich travel places with AI agent: ${error.message}`);
      enrichmentError.code = 'TRAVEL_ENRICHMENT_FAILED';
      enrichmentError.statusCode = error.response?.status || error.statusCode || 502;
      throw enrichmentError;
    }

    const byIndex = new Map();
    for (const rawPlace of agentPlaces) {
      if (Number.isInteger(rawPlace.index)) {
        byIndex.set(rawPlace.index, rawPlace);
      }
    }

    uncached.forEach((place, index) => {
      const agentEnrichment = this.normalizeAgentPlace(byIndex.get(index), place);
      const complete = agentEnrichment.estimated_visit_minutes && agentEnrichment.tags.length > 0;
      const defaults = complete ? null : this.applyTransparentDefaults(place);
      const normalized = complete
        ? agentEnrichment
        : {
          ...defaults,
          ...agentEnrichment,
          estimated_visit_minutes: agentEnrichment.estimated_visit_minutes || defaults.estimated_visit_minutes,
          tags: agentEnrichment.tags.length > 0 ? agentEnrichment.tags : defaults.tags
        };

      const cacheValue = {
        estimated_visit_minutes: normalized.estimated_visit_minutes,
        tags: normalized.tags,
        budget_estimate: normalized.budget_estimate,
        budget_level: normalized.budget_level,
        recommendation: normalized.recommendation,
        source_urls: normalized.source_urls,
        enrichment_warning: normalized.enrichment_warning
      };

      enrichmentCache.set(this.cacheKey(place, city), cacheValue);
      enrichedByKey.set(this.cacheKey(place, city), { ...place, ...cacheValue });
    });

    return places.map((place) => enrichedByKey.get(this.cacheKey(place, city)));
  }
}

export default new TravelEnrichmentService();
