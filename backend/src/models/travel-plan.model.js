import mongoose from 'mongoose';

const placeSnapshotSchema = new mongoose.Schema({
  source: String,
  source_analysis_id: String,
  place_id: String,
  name: {
    type: String,
    required: true
  },
  city: String,
  formatted_address: String,
  latitude: Number,
  longitude: Number,
  types: [String],
  primary_type: String,
  price_level: String,
  rating: Number,
  priority: {
    type: Boolean,
    default: false
  },
  mapped: {
    type: Boolean,
    default: true
  },
  estimated_visit_minutes: Number,
  tags: [String],
  budget_estimate: String,
  budget_level: String,
  recommendation: String,
  source_urls: [String],
  ai_discovered: {
    type: Boolean,
    default: false
  },
  required: {
    type: Boolean,
    default: false
  },
  enrichment_warning: String
}, { _id: false });

const itineraryStopSchema = new mongoose.Schema({
  stop_number: Number,
  place: placeSnapshotSchema,
  arrival_time: String,
  departure_time: String,
  display_arrival_time: String,
  display_departure_time: String,
  travel_minutes_from_previous: Number,
  distance_meters_from_previous: Number,
  transition_polyline: String
}, { _id: false });

const itineraryDaySchema = new mongoose.Schema({
  day_index: Number,
  label: String,
  vehicle_label: String,
  route_polyline: String,
  vehicle_start_time: String,
  vehicle_end_time: String,
  display_start_time: String,
  display_end_time: String,
  total_travel_minutes: Number,
  total_distance_meters: Number,
  stops: [itineraryStopSchema]
}, { _id: false });

const skippedLocationSchema = new mongoose.Schema({
  place: placeSnapshotSchema,
  reasons: [String],
  penalty_cost: Number
}, { _id: false });

const travelPlanSchema = new mongoose.Schema({
  city: {
    type: String,
    required: true,
    index: true
  },
  source_analysis_ids: [String],
  params: {
    days: Number,
    max_stops_per_day: Number,
    travel_mode: String,
    day_start_time: String,
    day_end_time: String
  },
  base_place: placeSnapshotSchema,
  candidates: [placeSnapshotSchema],
  days: [itineraryDaySchema],
  skipped_locations: [skippedLocationSchema],
  planner_notes: [String],
  route_optimization_request: mongoose.Schema.Types.Mixed,
  route_optimization_response: mongoose.Schema.Types.Mixed,
  ai_enriched_at: Date,
  route_optimized_at: Date
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

travelPlanSchema.index({ created_at: -1 });

const TravelPlan = mongoose.model('TravelPlan', travelPlanSchema);

export default TravelPlan;
