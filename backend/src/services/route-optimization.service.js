import axios from 'axios';
import { GoogleAuth } from 'google-auth-library';

const DEFAULT_DAY_START = '09:00';
const DEFAULT_DAY_END = '19:00';
const DEFAULT_TRAVEL_MODE = 'DRIVING';

class RouteOptimizationService {
  constructor() {
    this.projectId = process.env.GCP_PROJECT_ID;
    this.endpoint = this.projectId
      ? `https://routeoptimization.googleapis.com/v1/projects/${this.projectId}:optimizeTours`
      : null;
    this.auth = new GoogleAuth({
      keyFilename: process.env.GOOGLE_APPLICATION_CREDENTIALS,
      scopes: ['https://www.googleapis.com/auth/cloud-platform']
    });
  }

  async getAccessToken() {
    const client = await this.auth.getClient();
    const tokenResponse = await client.getAccessToken();
    return tokenResponse.token;
  }

  parseTimeToMinutes(value) {
    const [hour = '0', minute = '0'] = String(value || '').split(':');
    return Number(hour) * 60 + Number(minute);
  }

  minutesBetween(start, end) {
    return Math.max(this.parseTimeToMinutes(end) - this.parseTimeToMinutes(start), 0);
  }

  durationString(minutes) {
    return `${Math.max(Math.round(minutes * 60), 0)}s`;
  }

  parseDurationSeconds(value) {
    if (!value) {
      return 0;
    }
    const match = String(value).match(/^([0-9.]+)s$/);
    return match ? Number(match[1]) : 0;
  }

  parseDurationMinutes(value) {
    return Math.round(this.parseDurationSeconds(value) / 60);
  }

  addMinutesToTimestamp(timestamp, minutes) {
    return new Date(new Date(timestamp).getTime() + minutes * 60 * 1000).toISOString();
  }

  displayTime(timestamp) {
    if (!timestamp) {
      return '';
    }

    return new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone: 'UTC'
    }).format(new Date(timestamp));
  }

  buildSyntheticDate(dayIndex) {
    const base = new Date();
    base.setUTCDate(base.getUTCDate() + 14 + dayIndex);
    base.setUTCHours(0, 0, 0, 0);
    return base.toISOString().slice(0, 10);
  }

  toTimestamp(dayIndex, time) {
    return `${this.buildSyntheticDate(dayIndex)}T${time}:00Z`;
  }

  normalizeLatLng(place, label) {
    const latitude = Number(place?.latitude ?? place?.lat);
    const longitude = Number(place?.longitude ?? place?.lng);

    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      const error = new Error(`${label} must include numeric latitude and longitude`);
      error.code = 'INVALID_LOCATION';
      error.statusCode = 400;
      throw error;
    }

    return { latitude, longitude };
  }

  buildOptimizeToursRequest({ city, days, base_place, candidates, max_stops_per_day, travel_mode, day_start_time, day_end_time }) {
    const dayCount = Math.min(Math.max(Number(days) || 1, 1), 7);
    const maxStopsPerDay = Math.min(Math.max(Number(max_stops_per_day) || 5, 1), 12);
    const startTime = day_start_time || DEFAULT_DAY_START;
    const endTime = day_end_time || DEFAULT_DAY_END;
    const travelMode = travel_mode || DEFAULT_TRAVEL_MODE;
    const routeDurationMinutes = this.minutesBetween(startTime, endTime);
    const baseLocation = this.normalizeLatLng(base_place, 'base_place');
    const validCandidates = candidates.filter((place) => {
      const latitude = Number(place?.latitude ?? place?.lat);
      const longitude = Number(place?.longitude ?? place?.lng);
      return place?.name && Number.isFinite(latitude) && Number.isFinite(longitude);
    });

    if (validCandidates.length === 0) {
      const error = new Error('At least one mapped candidate place is required');
      error.code = 'NO_MAPPED_CANDIDATES';
      error.statusCode = 400;
      throw error;
    }

    const globalStartTime = this.toTimestamp(0, startTime);
    const globalEndTime = this.toTimestamp(dayCount - 1, endTime);

    const vehicles = Array.from({ length: dayCount }, (_, index) => {
      const vehicleStart = this.toTimestamp(index, startTime);
      const vehicleEnd = this.toTimestamp(index, endTime);

      return {
        label: `day-${index + 1}`,
        travelMode,
        startLocation: baseLocation,
        endLocation: baseLocation,
        startTimeWindows: [
          {
            startTime: vehicleStart,
            endTime: this.addMinutesToTimestamp(vehicleStart, 15)
          }
        ],
        endTimeWindows: [
          {
            startTime: vehicleStart,
            endTime: vehicleEnd
          }
        ],
        routeDurationLimit: {
          maxDuration: this.durationString(routeDurationMinutes)
        },
        loadLimits: {
          stop_count: {
            maxLoad: String(maxStopsPerDay)
          }
        },
        costPerHour: 8,
        costPerTraveledHour: 20,
        costPerKilometer: 0.08
      };
    });

    const shipments = validCandidates.map((place, index) => {
      const durationMinutes = Math.min(Math.max(Number(place.estimated_visit_minutes) || 90, 20), 360);
      const latLng = this.normalizeLatLng(place, `candidate ${place.name}`);
      const label = place.place_id || `candidate-${index}`;
      const shipment = {
        displayName: place.name.slice(0, 63),
        pickups: [
          {
            arrivalLocation: latLng,
            duration: this.durationString(durationMinutes),
            loadDemands: {
              stop_count: {
                amount: '1'
              }
            },
            label,
            tags: place.tags || []
          }
        ],
        label
      };

      if (!place.required) {
        shipment.penaltyCost = place.priority ? 100000 : 25000;
      }

      return shipment;
    });

    return {
      timeout: '30s',
      model: {
        globalStartTime,
        globalEndTime,
        shipments,
        vehicles
      },
      considerRoadTraffic: true,
      populatePolylines: true,
      populateTransitionPolylines: true,
      label: `travel-planner-${city || 'city'}`
    };
  }

  parseOptimizedPlan(response, input, request) {
    const candidatesByLabel = new Map();
    input.candidates.forEach((place, index) => {
      candidatesByLabel.set(place.place_id || `candidate-${index}`, place);
    });

    const candidatesByIndex = input.candidates;
    const routes = response.routes || [];
    const days = routes.map((route, routeIndex) => {
      const dayIndex = Number(String(route.vehicleLabel || '').replace('day-', '')) || routeIndex + 1;
      const transitions = route.transitions || [];
      const visits = route.visits || [];
      const stops = visits.map((visit, visitIndex) => {
        const place = candidatesByLabel.get(visit.shipmentLabel) || candidatesByIndex[visit.shipmentIndex] || {};
        const durationMinutes = Number(place.estimated_visit_minutes) || 90;
        const transition = transitions[visitIndex] || {};
        const departureTime = this.addMinutesToTimestamp(visit.startTime, durationMinutes);

        return {
          stop_number: visitIndex + 1,
          place,
          arrival_time: visit.startTime,
          departure_time: departureTime,
          display_arrival_time: this.displayTime(visit.startTime),
          display_departure_time: this.displayTime(departureTime),
          travel_minutes_from_previous: this.parseDurationMinutes(transition.travelDuration),
          distance_meters_from_previous: Math.round(Number(transition.travelDistanceMeters) || 0),
          transition_polyline: transition.routePolyline?.points || ''
        };
      });

      const metrics = route.metrics || {};
      const vehicleStartTime = route.vehicleStartTime || request.model.vehicles[routeIndex]?.startTimeWindows?.[0]?.startTime;
      const vehicleEndTime = route.vehicleEndTime || request.model.vehicles[routeIndex]?.endTimeWindows?.[0]?.endTime;

      return {
        day_index: dayIndex,
        label: `Day ${dayIndex}`,
        vehicle_label: route.vehicleLabel || `day-${dayIndex}`,
        route_polyline: route.routePolyline?.points || transitions.map((transition) => transition.routePolyline?.points).filter(Boolean).join('|'),
        vehicle_start_time: vehicleStartTime,
        vehicle_end_time: vehicleEndTime,
        display_start_time: this.displayTime(vehicleStartTime),
        display_end_time: this.displayTime(vehicleEndTime),
        total_travel_minutes: this.parseDurationMinutes(metrics.travelDuration || metrics.travel_duration),
        total_distance_meters: Math.round(Number(metrics.travelDistanceMeters || metrics.travel_distance_meters) || 0),
        stops
      };
    }).sort((a, b) => a.day_index - b.day_index);

    const skipped_locations = (response.skippedShipments || []).map((skipped) => {
      const place = candidatesByLabel.get(skipped.label) || candidatesByIndex[skipped.index] || {};
      return {
        place,
        reasons: (skipped.reasons || []).map((reason) => reason.code).filter(Boolean),
        penalty_cost: skipped.penaltyCost
      };
    });

    return {
      days,
      skipped_locations
    };
  }

  async optimize(input) {
    if (!this.projectId || !this.endpoint) {
      const error = new Error('GCP_PROJECT_ID is required for Route Optimization');
      error.code = 'GCP_PROJECT_MISSING';
      error.statusCode = 500;
      throw error;
    }

    const request = this.buildOptimizeToursRequest(input);
    const accessToken = await this.getAccessToken();

    const response = await axios.post(this.endpoint, request, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      timeout: 60000
    });

    return {
      request,
      response: response.data,
      plan: this.parseOptimizedPlan(response.data || {}, input, request)
    };
  }

  splitCandidatesIntoDays(candidates, days, maxStopsPerDay) {
    const dayCount = Math.min(Math.max(Number(days) || 1, 1), 7);
    const limit = Math.min(Math.max(Number(maxStopsPerDay) || 5, 1), 12);
    const buckets = Array.from({ length: dayCount }, () => []);
    const selected = candidates.slice(0, dayCount * limit);

    selected.forEach((candidate, index) => {
      buckets[index % dayCount].push(candidate);
    });

    return buckets.map((bucket) => bucket.slice(0, limit));
  }

  async optimizeBalanced(input) {
    if (!this.projectId || !this.endpoint) {
      const error = new Error('GCP_PROJECT_ID is required for Route Optimization');
      error.code = 'GCP_PROJECT_MISSING';
      error.statusCode = 500;
      throw error;
    }

    const buckets = this.splitCandidatesIntoDays(input.candidates, input.days, input.max_stops_per_day);
    const dailyRequests = [];
    const dailyResponses = [];
    const days = [];
    const skippedLocations = [];

    for (let index = 0; index < buckets.length; index++) {
      const dayCandidates = buckets[index];
      const dayIndex = index + 1;

      if (dayCandidates.length === 0) {
        days.push({
          day_index: dayIndex,
          label: `Day ${dayIndex}`,
          vehicle_label: `day-${dayIndex}`,
          route_polyline: '',
          display_start_time: this.displayTime(this.toTimestamp(index, input.day_start_time || DEFAULT_DAY_START)),
          display_end_time: this.displayTime(this.toTimestamp(index, input.day_end_time || DEFAULT_DAY_END)),
          total_travel_minutes: 0,
          total_distance_meters: 0,
          stops: []
        });
        continue;
      }

      const dayInput = {
        ...input,
        days: 1,
        candidates: dayCandidates
      };
      const request = this.buildOptimizeToursRequest(dayInput);
      const accessToken = await this.getAccessToken();
      const response = await axios.post(this.endpoint, request, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        timeout: 60000
      });
      const parsed = this.parseOptimizedPlan(response.data || {}, dayInput, request);
      const parsedDay = parsed.days[0] || {
        day_index: 1,
        label: 'Day 1',
        vehicle_label: 'day-1',
        stops: []
      };

      days.push({
        ...parsedDay,
        day_index: dayIndex,
        label: `Day ${dayIndex}`,
        vehicle_label: `day-${dayIndex}`
      });
      skippedLocations.push(...parsed.skipped_locations);
      dailyRequests.push(request);
      dailyResponses.push(response.data);
    }

    return {
      request: {
        strategy: 'balanced-daily-route-optimization',
        dailyRequests
      },
      response: {
        dailyResponses
      },
      plan: {
        days,
        skipped_locations: skippedLocations
      }
    };
  }
}

export default new RouteOptimizationService();
export { RouteOptimizationService };
