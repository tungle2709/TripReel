"use client";

import { useEffect, useMemo, useState } from "react";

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
  estimated_visit_minutes?: number;
  tags?: string[];
  budget_estimate?: string;
  budget_level?: string;
  recommendation?: string;
  source_urls?: string[];
}

interface AnalysisData {
  _id?: string;
  author?: string;
  caption?: string;
  is_valid: boolean;
  locations?: PlannerPlace[];
  created_at?: string;
  timestamp?: string;
}

export interface TravelPlanStop {
  stop_number: number;
  place: PlannerPlace;
  arrival_time?: string;
  departure_time?: string;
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
  display_start_time?: string;
  display_end_time?: string;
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
  currentAnalysis: AnalysisData | null;
  locations: PlannerPlace[];
  history: AnalysisData[];
  activePlan: TravelPlanData | null;
  onPlanGenerated: (plan: TravelPlanData) => void;
  onPlanStopSelect: (dayIndex: number, stopIndex: number) => void;
}

function candidateKey(place: PlannerPlace) {
  return (place.place_id || `${place.name}|${place.formatted_address || place.city || ""}`).toLowerCase();
}

function toPlannerPlace(place: PlannerPlace, source: string, analysisId?: string): PlannerPlace {
  return {
    ...place,
    source,
    source_analysis_id: analysisId,
    priority: Boolean(place.priority),
    mapped: place.mapped !== false && typeof place.latitude === "number" && typeof place.longitude === "number",
  };
}

export default function TravelPlannerPanel({
  apiBaseUrl,
  currentAnalysis,
  locations,
  history,
  activePlan,
  onPlanGenerated,
  onPlanStopSelect,
}: TravelPlannerPanelProps) {
  const [city, setCity] = useState("");
  const [days, setDays] = useState(2);
  const [maxStopsPerDay, setMaxStopsPerDay] = useState(5);
  const [baseQuery, setBaseQuery] = useState("");
  const [baseResults, setBaseResults] = useState<PlannerPlace[]>([]);
  const [basePlace, setBasePlace] = useState<PlannerPlace | null>(null);
  const [placeQuery, setPlaceQuery] = useState("");
  const [placeResults, setPlaceResults] = useState<PlannerPlace[]>([]);
  const [candidates, setCandidates] = useState<PlannerPlace[]>([]);
  const [savedPlans, setSavedPlans] = useState<TravelPlanData[]>([]);
  const [loadingBase, setLoadingBase] = useState(false);
  const [loadingPlace, setLoadingPlace] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const historyPlaces = useMemo(() => {
    const places: PlannerPlace[] = [];
    for (const analysis of history) {
      for (const location of analysis.locations || []) {
        if (location.mapped !== false && typeof location.latitude === "number" && typeof location.longitude === "number") {
          places.push(toPlannerPlace(location, "history", analysis._id));
        }
      }
    }
    return places;
  }, [history]);

  useEffect(() => {
    const mappedLocations = locations
      .filter((location) => location.mapped !== false && typeof location.latitude === "number" && typeof location.longitude === "number")
      .map((location) => toPlannerPlace(location, "analysis", currentAnalysis?._id));

    if (mappedLocations.length > 0) {
      setCandidates(mappedLocations);
      const inferredCity = mappedLocations.find((location) => location.city)?.city || "";
      setCity((current) => current || inferredCity);
    }
  }, [currentAnalysis?._id, locations]);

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
      // Planner history is optional while backend is starting.
    }
  };

  const addCandidate = (place: PlannerPlace) => {
    setCandidates((current) => {
      const key = candidateKey(place);
      if (current.some((candidate) => candidateKey(candidate) === key)) {
        return current;
      }
      return [...current, { ...place, priority: Boolean(place.priority), mapped: true }];
    });
  };

  const removeCandidate = (place: PlannerPlace) => {
    const key = candidateKey(place);
    setCandidates((current) => current.filter((candidate) => candidateKey(candidate) !== key));
  };

  const togglePriority = (place: PlannerPlace) => {
    const key = candidateKey(place);
    setCandidates((current) =>
      current.map((candidate) =>
        candidateKey(candidate) === key ? { ...candidate, priority: !candidate.priority } : candidate
      )
    );
  };

  const searchPlaces = async (query: string, target: "base" | "place") => {
    if (!query.trim()) return;
    setError(null);
    target === "base" ? setLoadingBase(true) : setLoadingPlace(true);

    try {
      const response = await fetch(`${apiBaseUrl}/places/search`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, city, limit: 5 }),
      });
      const data = await response.json();
      if (!data.success) {
        throw new Error(data.message || "Place search failed.");
      }
      target === "base" ? setBaseResults(data.places || []) : setPlaceResults(data.places || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Place search failed.");
    } finally {
      setLoadingBase(false);
      setLoadingPlace(false);
    }
  };

  const generatePlan = async () => {
    if (!city.trim()) {
      setError("Choose a city before generating a plan.");
      return;
    }
    if (!basePlace) {
      setError("Choose a base or hotel before generating a plan.");
      return;
    }
    if (candidates.length === 0) {
      setError("Add at least one mapped place.");
      return;
    }

    setGenerating(true);
    setError(null);

    try {
      const response = await fetch(`${apiBaseUrl}/travel-plans`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          city,
          days,
          max_stops_per_day: maxStopsPerDay,
          travel_mode: "DRIVING",
          day_start_time: "09:00",
          day_end_time: "19:00",
          base_place: basePlace,
          candidates,
        }),
      });
      const data: TravelPlanData = await response.json();
      if (!data.success) {
        throw new Error(data.message || "Travel plan generation failed.");
      }
      onPlanGenerated(data);
      await loadSavedPlans();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Travel plan generation failed.");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-semibold text-gray-900">Travel Planner</h2>
        <p className="mt-1 text-xs leading-5 text-gray-600">
          Build a multi-day route from extracted places, history, and Google Places search.
        </p>
      </div>

      {error && (
        <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs font-semibold text-gray-700">
          City
          <input
            value={city}
            onChange={(event) => setCity(event.target.value)}
            className="mt-1 w-full rounded border border-gray-300 px-2 py-2 text-sm font-normal text-gray-900 outline-none focus:border-blue-500"
            placeholder="Toronto"
          />
        </label>
        <label className="text-xs font-semibold text-gray-700">
          Days
          <input
            type="number"
            min={1}
            max={7}
            value={days}
            onChange={(event) => setDays(Number(event.target.value))}
            className="mt-1 w-full rounded border border-gray-300 px-2 py-2 text-sm font-normal text-gray-900 outline-none focus:border-blue-500"
          />
        </label>
        <label className="text-xs font-semibold text-gray-700">
          Stops per day
          <input
            type="number"
            min={1}
            max={12}
            value={maxStopsPerDay}
            onChange={(event) => setMaxStopsPerDay(Number(event.target.value))}
            className="mt-1 w-full rounded border border-gray-300 px-2 py-2 text-sm font-normal text-gray-900 outline-none focus:border-blue-500"
          />
        </label>
        <div className="rounded border border-gray-200 px-2 py-2 text-xs text-gray-600">
          <div className="font-semibold text-gray-700">Hours</div>
          <div>9:00 AM to 7:00 PM</div>
        </div>
      </div>

      <section className="space-y-2">
        <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Base / Hotel</div>
        {basePlace ? (
          <div className="rounded border border-blue-200 bg-blue-50 p-3">
            <div className="text-sm font-semibold text-gray-900">{basePlace.name}</div>
            <div className="mt-1 text-xs text-gray-600">{basePlace.formatted_address}</div>
            <button
              onClick={() => setBasePlace(null)}
              className="mt-2 text-xs font-semibold text-blue-700 hover:text-blue-900"
            >
              Change base
            </button>
          </div>
        ) : (
          <>
            <div className="flex gap-2">
              <input
                value={baseQuery}
                onChange={(event) => setBaseQuery(event.target.value)}
                className="min-w-0 flex-1 rounded border border-gray-300 px-2 py-2 text-sm outline-none focus:border-blue-500"
                placeholder="Hotel, address, or station"
              />
              <button
                onClick={() => searchPlaces(baseQuery, "base")}
                disabled={loadingBase}
                className="rounded bg-gray-900 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                {loadingBase ? "..." : "Search"}
              </button>
            </div>
            {baseResults.map((place) => (
              <button
                key={candidateKey(place)}
                onClick={() => setBasePlace(place)}
                className="block w-full rounded border border-gray-200 p-2 text-left hover:bg-gray-50"
              >
                <div className="text-sm font-semibold text-gray-800">{place.name}</div>
                <div className="text-xs text-gray-500">{place.formatted_address}</div>
              </button>
            ))}
          </>
        )}
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Candidate Places</div>
          <div className="text-xs text-gray-500">{candidates.length} selected</div>
        </div>

        <div className="flex gap-2">
          <input
            value={placeQuery}
            onChange={(event) => setPlaceQuery(event.target.value)}
            className="min-w-0 flex-1 rounded border border-gray-300 px-2 py-2 text-sm outline-none focus:border-blue-500"
            placeholder="Add a place"
          />
          <button
            onClick={() => searchPlaces(placeQuery, "place")}
            disabled={loadingPlace}
            className="rounded bg-gray-900 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            {loadingPlace ? "..." : "Search"}
          </button>
        </div>

        {placeResults.map((place) => (
          <div key={candidateKey(place)} className="flex items-center gap-2 rounded border border-gray-200 p-2">
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold text-gray-800">{place.name}</div>
              <div className="truncate text-xs text-gray-500">{place.formatted_address}</div>
            </div>
            <button
              onClick={() => addCandidate({ ...place, source: "places" })}
              className="rounded border border-blue-200 px-2 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50"
            >
              Add
            </button>
          </div>
        ))}

        <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
          {candidates.map((place) => (
            <div key={candidateKey(place)} className="rounded border border-gray-200 p-2">
              <div className="flex items-start gap-2">
                <input
                  type="checkbox"
                  checked={Boolean(place.priority)}
                  onChange={() => togglePriority(place)}
                  className="mt-1"
                  aria-label={`Prioritize ${place.name}`}
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold text-gray-900">{place.name}</div>
                  <div className="truncate text-xs text-gray-500">{place.formatted_address || place.city}</div>
                  <div className="mt-1 text-xs text-gray-500">{place.priority ? "Priority stop" : "Flexible stop"}</div>
                </div>
                <button
                  onClick={() => removeCandidate(place)}
                  className="rounded border border-gray-200 px-2 py-1 text-xs text-gray-600 hover:bg-gray-50"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {historyPlaces.length > 0 && (
        <section className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Add From History</div>
          <div className="max-h-32 space-y-2 overflow-y-auto pr-1">
            {historyPlaces.slice(0, 12).map((place) => (
              <div key={candidateKey(place)} className="flex items-center gap-2 rounded border border-gray-200 p-2">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold text-gray-800">{place.name}</div>
                  <div className="truncate text-xs text-gray-500">{place.city || place.formatted_address}</div>
                </div>
                <button
                  onClick={() => addCandidate(place)}
                  className="rounded border border-blue-200 px-2 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                >
                  Add
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <button
        onClick={generatePlan}
        disabled={generating}
        className="w-full rounded bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
      >
        {generating ? "Generating route..." : "Generate Travel Plan"}
      </button>

      {activePlan && activePlan.days?.length > 0 && (
        <section className="space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Daily Timeline</div>
          {activePlan.days.map((day) => (
            <div key={day.day_index} className="rounded border border-gray-200">
              <div className="border-b border-gray-100 bg-gray-50 px-3 py-2">
                <div className="text-sm font-semibold text-gray-900">{day.label}</div>
                <div className="text-xs text-gray-500">
                  {day.stops.length} stops
                  {day.total_travel_minutes ? ` - ${day.total_travel_minutes} min driving` : ""}
                </div>
              </div>
              <div className="divide-y divide-gray-100">
                {day.stops.map((stop, stopIndex) => (
                  <button
                    key={`${day.day_index}-${stop.stop_number}`}
                    onClick={() => onPlanStopSelect(day.day_index, stopIndex)}
                    className="block w-full px-3 py-2 text-left hover:bg-blue-50"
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
      )}

      {activePlan?.skipped_locations && activePlan.skipped_locations.length > 0 && (
        <section className="rounded border border-amber-200 bg-amber-50 p-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-amber-800">Skipped</div>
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
