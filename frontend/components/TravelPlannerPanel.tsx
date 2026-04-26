"use client";

import { useEffect, useState } from "react";

export interface PlannerPlace {
  source?: string;
  source_analysis_id?: string;
  place_id?: string;
  name: string;
  city?: string;
  formatted_address?: string;
  latitude?: number;
  longitude?: number;
  mapped?: boolean;
  types?: string[];
  primary_type?: string;
  price_level?: string;
  rating?: number;
  priority?: boolean;
  required?: boolean;
  ai_discovered?: boolean;
  estimated_visit_minutes?: number;
  tags?: string[];
  budget_estimate?: string;
  budget_level?: string;
  recommendation?: string;
  source_urls?: string[];
}

export interface TravelPlanStop {
  stop_number: number;
  place: PlannerPlace;
  display_arrival_time?: string;
  display_departure_time?: string;
  travel_minutes_from_previous?: number;
  distance_meters_from_previous?: number;
  transition_polyline?: string;
}

export interface TravelPlanDay {
  day_index: number;
  label: string;
  route_polyline?: string;
  total_travel_minutes?: number;
  total_distance_meters?: number;
  stops: TravelPlanStop[];
}

export interface TravelPlanData {
  success: boolean;
  plan_id?: string;
  city: string;
  base_place?: PlannerPlace;
  candidates?: PlannerPlace[];
  days: TravelPlanDay[];
  skipped_locations?: Array<{ place: PlannerPlace; reasons?: string[] }>;
  planner_notes?: string[];
  params?: {
    days: number;
    max_stops_per_day: number;
    travel_mode: string;
    day_start_time: string;
    day_end_time: string;
  };
  message?: string;
  error?: string;
}

interface TravelPlannerPanelProps {
  apiBaseUrl: string;
  activePlan: TravelPlanData | null;
  selectedPlanDayIndex: number | null;
  onOpenPlanner: () => void;
  onPlanGenerated: (plan: TravelPlanData) => void;
  onPlanDaySelect: (dayIndex: number) => void;
  onPlanStopSelect: (dayIndex: number, stopIndex: number) => void;
}

function candidateKey(place: PlannerPlace) {
  return (place.place_id || `${place.name}|${place.formatted_address || place.city || ""}`).toLowerCase();
}

export default function TravelPlannerPanel({
  apiBaseUrl,
  activePlan,
  selectedPlanDayIndex,
  onOpenPlanner,
  onPlanGenerated,
  onPlanDaySelect,
  onPlanStopSelect,
}: TravelPlannerPanelProps) {
  const [savedPlans, setSavedPlans] = useState<TravelPlanData[]>([]);

  useEffect(() => {
    loadSavedPlans();
  }, []);

  const loadSavedPlans = async () => {
    try {
      const response = await fetch(`${apiBaseUrl}/travel-plans?limit=8`);
      const data = await response.json();
      if (data.success) {
        setSavedPlans(data.plans || []);
      }
    } catch {
      // Saved plans are optional while the backend is starting.
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-semibold text-gray-900">Travel Planner</h2>
        <p className="mt-1 text-xs leading-5 text-gray-600">
          Build or review optimized daily routes.
        </p>
      </div>

      <button
        onClick={onOpenPlanner}
        className="w-full rounded bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
      >
        {activePlan ? "Edit Places & Regenerate" : "Plan a Trip"}
      </button>

      {activePlan?.planner_notes && activePlan.planner_notes.length > 0 && (
        <section className="rounded border border-blue-200 bg-blue-50 p-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-blue-800">Planner Notes</div>
          <div className="mt-2 space-y-1 text-xs leading-5 text-blue-900">
            {activePlan.planner_notes.map((note) => (
              <div key={note}>{note}</div>
            ))}
          </div>
        </section>
      )}

      {activePlan && activePlan.days?.length > 0 ? (
        <section className="space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Daily Timeline</div>
          {activePlan.days.map((day) => (
            <div
              key={day.day_index}
              className={`rounded border ${
                selectedPlanDayIndex === day.day_index ? "border-blue-400 shadow-sm" : "border-gray-200"
              }`}
            >
              <button
                onClick={() => onPlanDaySelect(day.day_index)}
                className={`block w-full border-b px-3 py-2 text-left ${
                  selectedPlanDayIndex === day.day_index
                    ? "border-blue-100 bg-blue-50"
                    : "border-gray-100 bg-gray-50 hover:bg-gray-100"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm font-semibold text-gray-900">{day.label}</div>
                  <div className="text-xs font-semibold text-blue-700">
                    {selectedPlanDayIndex === day.day_index ? "Hide route" : "Show route"}
                  </div>
                </div>
                <div className="text-xs text-gray-500">
                  {day.stops.length} stops
                  {day.total_travel_minutes ? ` - ${day.total_travel_minutes} min driving` : ""}
                </div>
              </button>
              <div className="divide-y divide-gray-100">
                {day.stops.map((stop, stopIndex) => (
                  <button
                    key={`${day.day_index}-${stop.stop_number}`}
                    onClick={() => onPlanStopSelect(day.day_index, stopIndex)}
                    className={`block w-full px-3 py-2 text-left hover:bg-blue-50 ${
                      selectedPlanDayIndex === day.day_index ? "bg-white" : ""
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <div className="mt-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
                        {stop.stop_number}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold text-gray-900">{stop.place.name}</div>
                        <div className="text-xs text-gray-500">
                          {stop.display_arrival_time} to {stop.display_departure_time}
                        </div>
                        {stop.place.ai_discovered && (
                          <div className="mt-1 text-xs font-semibold text-blue-700">Added by AI destination research</div>
                        )}
                        {stop.place.tags && stop.place.tags.length > 0 && (
                          <div className="mt-1 truncate text-xs text-gray-500">{stop.place.tags.join(", ")}</div>
                        )}
                        {stop.place.recommendation && (
                          <div className="mt-1 text-xs leading-5 text-gray-600">{stop.place.recommendation}</div>
                        )}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </section>
      ) : (
        <div className="rounded border border-gray-200 bg-gray-50 p-4 text-sm leading-6 text-gray-600">
          Open the planner to choose a city, base, trip length, required stops, and candidate places.
        </div>
      )}

      {activePlan?.skipped_locations && activePlan.skipped_locations.length > 0 && (
        <section className="rounded border border-amber-200 bg-amber-50 p-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-amber-800">Not Scheduled</div>
          <div className="mt-2 space-y-1 text-xs text-amber-800">
            {activePlan.skipped_locations.map((item) => (
              <div key={candidateKey(item.place)}>{item.place.name}</div>
            ))}
          </div>
        </section>
      )}

      {savedPlans.length > 0 && (
        <section className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Saved Plans</div>
          {savedPlans.slice(0, 4).map((plan) => (
            <button
              key={plan.plan_id}
              onClick={() => onPlanGenerated(plan)}
              className="block w-full rounded border border-gray-200 p-2 text-left hover:bg-gray-50"
            >
              <div className="text-sm font-semibold text-gray-800">{plan.city}</div>
              <div className="text-xs text-gray-500">
                {plan.days?.length || 0} days - {plan.days?.reduce((sum, day) => sum + day.stops.length, 0) || 0} stops
              </div>
            </button>
          ))}
        </section>
      )}
    </div>
  );
}
