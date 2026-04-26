import assert from 'node:assert/strict';
import { RouteOptimizationService } from '../src/services/route-optimization.service.js';

const service = new RouteOptimizationService();

const torontoPlaces = [
  ['p1', 'The Distillery District', 43.6503, -79.3596, true, 120, true],
  ['p2', 'Casa Loma', 43.6780, -79.4094, true, 120],
  ['p3', 'Kensington Market', 43.6545, -79.4015, false, 90],
  ['p4', 'Toronto Island', 43.6205, -79.3787, false, 180],
  ['p5', 'St. Lawrence Market', 43.6487, -79.3715, false, 75],
  ['p6', 'The Hockey Hall of Fame', 43.6469, -79.3772, false, 90],
  ['p7', 'Toronto Harbourfront', 43.6387, -79.3817, false, 90],
  ['p8', 'The Legislative Assembly of Ontario', 43.6625, -79.3914, false, 75]
].map(([placeId, name, latitude, longitude, priority, estimatedVisitMinutes, required]) => ({
  place_id: placeId,
  name,
  city: 'Toronto',
  latitude,
  longitude,
  priority,
  required: Boolean(required),
  estimated_visit_minutes: estimatedVisitMinutes,
  tags: ['attraction']
}));

const input = {
  city: 'Toronto',
  days: 2,
  max_stops_per_day: 4,
  travel_mode: 'DRIVING',
  day_start_time: '09:00',
  day_end_time: '19:00',
  base_place: {
    place_id: 'base',
    name: 'Union Station',
    latitude: 43.6453,
    longitude: -79.3806
  },
  candidates: torontoPlaces
};

const request = service.buildOptimizeToursRequest(input);

assert.equal(request.model.vehicles.length, 2, 'creates one vehicle per day');
assert.equal(request.model.shipments.length, 8, 'creates one shipment per Toronto location');
assert.equal(request.model.vehicles[0].loadLimits.stop_count.maxLoad, '4', 'enforces max stops per day');
assert.equal(request.model.vehicles[0].travelMode, 'DRIVING');
assert.equal(request.model.shipments[0].penaltyCost, undefined, 'required stops are mandatory');
assert.equal(request.model.shipments[2].penaltyCost, 25000, 'flexible stops get normal skip penalty');
assert.equal(request.model.shipments[0].pickups[0].duration, '7200s', 'uses AI visit duration in seconds');
assert.equal(request.considerRoadTraffic, true);
assert.equal(request.populateTransitionPolylines, true);

const parsed = service.parseOptimizedPlan(
  {
    routes: [
      {
        vehicleLabel: 'day-1',
        vehicleStartTime: '2026-05-01T09:00:00Z',
        vehicleEndTime: '2026-05-01T12:30:00Z',
        routePolyline: { points: 'abc' },
        visits: [
          {
            shipmentIndex: 0,
            shipmentLabel: 'p1',
            startTime: '2026-05-01T09:30:00Z'
          }
        ],
        transitions: [
          {
            travelDuration: '900s',
            travelDistanceMeters: 1200,
            routePolyline: { points: 'def' }
          },
          {
            travelDuration: '600s',
            travelDistanceMeters: 900
          }
        ],
        metrics: {
          travelDuration: '1500s',
          travelDistanceMeters: 2100
        }
      }
    ],
    skippedShipments: [
      {
        index: 1,
        label: 'p2',
        penaltyCost: 100000,
        reasons: [{ code: 'DEMAND_EXCEEDS_VEHICLE_CAPACITY' }]
      }
    ]
  },
  input,
  request
);

assert.equal(parsed.days.length, 1, 'parses route day');
assert.equal(parsed.days[0].stops[0].place.name, 'The Distillery District');
assert.equal(parsed.days[0].stops[0].travel_minutes_from_previous, 15);
assert.equal(parsed.skipped_locations[0].place.name, 'Casa Loma');
assert.deepEqual(parsed.skipped_locations[0].reasons, ['DEMAND_EXCEEDS_VEHICLE_CAPACITY']);

console.log('Route optimization service tests passed');
