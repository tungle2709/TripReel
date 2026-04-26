import TravelPlan from '../models/travel-plan.model.js';
import googleMapsService from './google-maps.service.js';
import travelEnrichmentService from './travel-enrichment.service.js';
import routeOptimizationService from './route-optimization.service.js';

class TravelPlanService {
  normalizeNumber(value, fallback, min, max) {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) {
      return fallback;
    }
    return Math.min(Math.max(Math.round(parsed), min), max);
  }

  normalizeCandidate(place, city) {
    return {
      source: place.source || 'manual',
      source_analysis_id: place.source_analysis_id || place.analysis_id || '',
      place_id: place.place_id || '',
      name: String(place.name || '').trim(),
      city: place.city || city || '',
      formatted_address: place.formatted_address || '',
      latitude: Number(place.latitude),
      longitude: Number(place.longitude),
      types: Array.isArray(place.types) ? place.types : [],
      primary_type: place.primary_type || '',
      price_level: place.price_level || '',
      rating: typeof place.rating === 'number' ? place.rating : undefined,
      priority: Boolean(place.priority),
      mapped: place.mapped !== false && Number.isFinite(Number(place.latitude)) && Number.isFinite(Number(place.longitude)),
      estimated_visit_minutes: place.estimated_visit_minutes,
      tags: Array.isArray(place.tags) ? place.tags : [],
      budget_estimate: place.budget_estimate || '',
      budget_level: place.budget_level || '',
      recommendation: place.recommendation || '',
      source_urls: Array.isArray(place.source_urls) ? place.source_urls : [],
      enrichment_warning: place.enrichment_warning || ''
    };
  }

  dedupePlaces(places) {
    const seen = new Set();
    const deduped = [];

    for (const place of places) {
      const key = (place.place_id || `${place.name}|${place.formatted_address || place.city}`).toLowerCase();
      if (!key || seen.has(key)) {
        continue;
      }
      seen.add(key);
      deduped.push(place);
    }

    return deduped;
  }

  async normalizePlaces(places, city) {
    const normalized = [];

    for (const place of places || []) {
      if (!place?.name && !place?.place_id) {
        continue;
      }

      if (place.place_id && (!place.latitude || !place.longitude || !place.formatted_address)) {
        try {
          const details = await googleMapsService.getPlaceDetails(place.place_id);
          normalized.push(this.normalizeCandidate({ ...place, ...details }, city));
          continue;
        } catch (error) {
          console.warn(`[TravelPlan] Failed to hydrate place details for ${place.place_id}: ${error.message}`);
        }
      }

      const resolved = await googleMapsService.normalizePlannerPlace(place, city);
      normalized.push(this.normalizeCandidate({ ...place, ...resolved }, city));
    }

    return this.dedupePlaces(normalized).filter((place) => place.mapped);
  }

  collectSourceAnalysisIds(places) {
    return Array.from(new Set(
      places
        .map((place) => place.source_analysis_id)
        .filter(Boolean)
    ));
  }

  formatPlanDocument(plan) {
    const doc = typeof plan.toObject === 'function' ? plan.toObject() : plan;

    return {
      success: true,
      plan_id: doc._id,
      city: doc.city,
      params: doc.params,
      base_place: doc.base_place,
      candidates: doc.candidates,
      days: doc.days,
      skipped_locations: doc.skipped_locations,
      created_at: doc.created_at,
      updated_at: doc.updated_at
    };
  }

  async createPlan(payload) {
    const city = String(payload.city || '').trim();
    if (!city) {
      const error = new Error('city is required');
      error.code = 'MISSING_CITY';
      error.statusCode = 400;
      throw error;
    }

    if (!payload.base_place?.name && !payload.base_place?.place_id) {
      const error = new Error('base_place is required');
      error.code = 'MISSING_BASE_PLACE';
      error.statusCode = 400;
      throw error;
    }

    const days = this.normalizeNumber(payload.days, 2, 1, 7);
    const maxStopsPerDay = this.normalizeNumber(payload.max_stops_per_day, 5, 1, 12);
    const dayStartTime = payload.day_start_time || '09:00';
    const dayEndTime = payload.day_end_time || '19:00';
    const travelMode = payload.travel_mode || 'DRIVING';

    const [basePlace] = await this.normalizePlaces([payload.base_place], city);
    if (!basePlace) {
      const error = new Error('base_place could not be mapped');
      error.code = 'UNMAPPED_BASE_PLACE';
      error.statusCode = 400;
      throw error;
    }

    const normalizedCandidates = await this.normalizePlaces(payload.candidates || [], city);
    if (normalizedCandidates.length === 0) {
      const error = new Error('At least one mapped candidate place is required');
      error.code = 'NO_MAPPED_CANDIDATES';
      error.statusCode = 400;
      throw error;
    }

    const enrichedCandidates = await travelEnrichmentService.enrichPlaces(normalizedCandidates, city);
    const routeResult = await routeOptimizationService.optimize({
      city,
      days,
      base_place: basePlace,
      candidates: enrichedCandidates,
      max_stops_per_day: maxStopsPerDay,
      travel_mode: travelMode,
      day_start_time: dayStartTime,
      day_end_time: dayEndTime
    });

    const travelPlan = new TravelPlan({
      city,
      source_analysis_ids: this.collectSourceAnalysisIds(enrichedCandidates),
      params: {
        days,
        max_stops_per_day: maxStopsPerDay,
        travel_mode: travelMode,
        day_start_time: dayStartTime,
        day_end_time: dayEndTime
      },
      base_place: basePlace,
      candidates: enrichedCandidates,
      days: routeResult.plan.days,
      skipped_locations: routeResult.plan.skipped_locations,
      route_optimization_request: routeResult.request,
      route_optimization_response: routeResult.response,
      ai_enriched_at: new Date(),
      route_optimized_at: new Date()
    });

    const saved = await travelPlan.save();
    return this.formatPlanDocument(saved);
  }

  async getPlans(options = {}) {
    const limit = this.normalizeNumber(options.limit, 20, 1, 100);
    const skip = Math.max(Number(options.skip) || 0, 0);

    const [plans, total] = await Promise.all([
      TravelPlan.find()
        .sort({ created_at: -1 })
        .limit(limit)
        .skip(skip)
        .lean(),
      TravelPlan.countDocuments()
    ]);

    return {
      success: true,
      count: plans.length,
      total,
      plans: plans.map((plan) => this.formatPlanDocument(plan))
    };
  }

  async getPlanById(id) {
    try {
      const plan = await TravelPlan.findById(id).lean();
      if (!plan) {
        const error = new Error('Travel plan not found');
        error.code = 'NOT_FOUND';
        error.statusCode = 404;
        throw error;
      }

      return this.formatPlanDocument(plan);
    } catch (error) {
      if (error.name === 'CastError') {
        const castError = new Error('Invalid travel plan ID format');
        castError.code = 'INVALID_ID';
        castError.statusCode = 400;
        throw castError;
      }

      throw error;
    }
  }
}

export default new TravelPlanService();
