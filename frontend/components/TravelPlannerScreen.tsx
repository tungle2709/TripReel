"use client";

import { useEffect, useMemo, useState } from "react";
import type { PlannerPlace, TravelPlanData } from "./TravelPlannerPanel";

interface AnalysisData {
  _id?: string;
  author?: string;
  caption?: string;
  is_valid: boolean;
  locations?: PlannerPlace[];
  created_at?: string;
  timestamp?: string;
}

interface CitySuggestion {
  place_id: string;
  name: string;
  text: string;
  secondary_text?: string;
}

interface TravelPlannerScreenProps {
  apiBaseUrl: string;
  currentAnalysis: AnalysisData | null;
  locations: PlannerPlace[];
  history: AnalysisData[];
  initialPlan?: TravelPlanData | null;
  onCancel: () => void;
  onPlanGenerated: (plan: TravelPlanData) => void;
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
    required: source !== "ai-discovery",
    mapped: place.mapped !== false && typeof place.latitude === "number" && typeof place.longitude === "number",
  };
}

function uniquePlaces(places: PlannerPlace[]) {
  const seen = new Set<string>();
  return places.filter((place) => {
    const key = candidateKey(place);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export default function TravelPlannerScreen({
  apiBaseUrl,
  currentAnalysis,
  locations,
  history,
  initialPlan = null,
  onCancel,
  onPlanGenerated,
}: TravelPlannerScreenProps) {
  const [city, setCity] = useState("");
  const [selectedCity, setSelectedCity] = useState<CitySuggestion | null>(null);
  const [cityResults, setCityResults] = useState<CitySuggestion[]>([]);
  const [days, setDays] = useState(2);
  const [maxStopsPerDay, setMaxStopsPerDay] = useState(5);
  const [baseQuery, setBaseQuery] = useState("");
  const [baseResults, setBaseResults] = useState<PlannerPlace[]>([]);
  const [basePlace, setBasePlace] = useState<PlannerPlace | null>(null);
  const [placeQuery, setPlaceQuery] = useState("");
  const [placeResults, setPlaceResults] = useState<PlannerPlace[]>([]);
  const [candidates, setCandidates] = useState<PlannerPlace[]>([]);
  const [loadingCity, setLoadingCity] = useState(false);
  const [loadingBase, setLoadingBase] = useState(false);
  const [loadingPlace, setLoadingPlace] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const targetStops = days * maxStopsPerDay;
  const selectedShortfall = Math.max(targetStops - candidates.length, 0);
  const isEditingPlan = Boolean(initialPlan);

  const historyPlaces = useMemo(() => {
    const places: PlannerPlace[] = [];
    for (const analysis of history) {
      for (const location of analysis.locations || []) {
        if (location.mapped !== false && typeof location.latitude === "number" && typeof location.longitude === "number") {
          places.push(toPlannerPlace(location, "history", analysis._id));
        }
      }
    }
    return uniquePlaces(places);
  }, [history]);

  useEffect(() => {
    if (initialPlan) {
      const planCity = initialPlan.city || "";
      setCity(planCity);
      setSelectedCity(planCity ? { place_id: "", name: planCity, text: planCity } : null);
      setDays(initialPlan.params?.days || initialPlan.days?.length || 2);
      setMaxStopsPerDay(initialPlan.params?.max_stops_per_day || 5);
      setBasePlace(initialPlan.base_place || null);
      setBaseQuery("");
      setBaseResults([]);
      setPlaceQuery("");
      setPlaceResults([]);
      setCandidates(
        uniquePlaces(
          (initialPlan.candidates || [])
            .filter((place) => place.mapped !== false && typeof place.latitude === "number" && typeof place.longitude === "number")
            .map((place) => ({ ...place, required: true }))
        )
      );
      return;
    }

    const mappedLocations = locations
      .filter((location) => location.mapped !== false && typeof location.latitude === "number" && typeof location.longitude === "number")
      .map((location) => toPlannerPlace(location, "analysis", currentAnalysis?._id));
    const detectedCity = mappedLocations.find((location) => location.city)?.city || "";

    setCandidates(mappedLocations);
    setCity(detectedCity);
    setSelectedCity(detectedCity ? { place_id: "", name: detectedCity, text: detectedCity } : null);
    setBasePlace(null);
    setBaseQuery("");
    setBaseResults([]);
    setPlaceQuery("");
    setPlaceResults([]);
  }, [currentAnalysis?._id, initialPlan, locations]);

  useEffect(() => {
    const input = city.trim();
    if (input.length < 2 || selectedCity?.name === input || selectedCity?.text === input) {
      setCityResults([]);
      setLoadingCity(false);
      return;
    }

    let cancelled = false;
    setLoadingCity(true);
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`${apiBaseUrl}/places/cities`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ input, limit: 5 }),
        });
        const data = await response.json();
        if (!cancelled) {
          setCityResults(data.success ? data.cities || [] : []);
        }
      } catch {
        if (!cancelled) setCityResults([]);
      } finally {
        if (!cancelled) setLoadingCity(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [apiBaseUrl, city, selectedCity]);

  useEffect(() => {
    const query = baseQuery.trim();
    if (basePlace || query.length < 2) {
      setBaseResults([]);
      setLoadingBase(false);
      return;
    }

    let cancelled = false;
    setLoadingBase(true);
    const timer = window.setTimeout(async () => {
      try {
        const places = await searchPlaces(query, 6);
        if (!cancelled) setBaseResults(places);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Base search failed.");
      } finally {
        if (!cancelled) setLoadingBase(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [basePlace, baseQuery, city]);

  useEffect(() => {
    const query = placeQuery.trim();
    if (query.length < 2) {
      setPlaceResults([]);
      setLoadingPlace(false);
      return;
    }

    let cancelled = false;
    setLoadingPlace(true);
    const timer = window.setTimeout(async () => {
      try {
        const places = await searchPlaces(query, 6);
        if (!cancelled) setPlaceResults(places);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Place search failed.");
      } finally {
        if (!cancelled) setLoadingPlace(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [placeQuery, city]);

  const searchPlaces = async (query: string, limit: number) => {
    const response = await fetch(`${apiBaseUrl}/places/search`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query, city: selectedCity?.name || city, limit }),
    });
    const data = await response.json();
    if (!data.success) {
      throw new Error(data.message || "Place search failed.");
    }
    return data.places || [];
  };

  const addCandidate = (place: PlannerPlace) => {
    setCandidates((current) => {
      const key = candidateKey(place);
      if (current.some((candidate) => candidateKey(candidate) === key)) {
        return current;
      }
      return [...current, { ...place, required: true, mapped: true }];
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

  const handleCityChange = (value: string) => {
    setCity(value);
    if (selectedCity && value !== selectedCity.name && value !== selectedCity.text) {
      setSelectedCity(null);
    }
  };

  const chooseCity = (suggestion: CitySuggestion) => {
    setCity(suggestion.name);
    setSelectedCity(suggestion);
    setCityResults([]);
  };

  const chooseBase = (place: PlannerPlace) => {
    setBasePlace(place);
    setBaseQuery("");
    setBaseResults([]);
  };

  const choosePlace = (place: PlannerPlace) => {
    addCandidate({ ...place, source: "places", required: true });
    setPlaceQuery("");
    setPlaceResults([]);
  };

  const generatePlan = async () => {
    if (!city.trim()) {
      setError("Choose a city before generating a plan.");
      return;
    }
    if (!selectedCity) {
      setError("Select a city from the Google Maps suggestions.");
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
          city: selectedCity.name || city,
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
    } catch (err) {
      setError(err instanceof Error ? err.message : "Travel plan generation failed.");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="h-full w-full overflow-y-auto bg-[#f8fafc]">
      <div className="mx-auto flex min-h-full max-w-6xl flex-col px-6 py-6">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-950">{isEditingPlan ? "Edit Your Route" : "Plan Your Route"}</h1>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-gray-600">
              Choose your city, base, required stops, and trip rhythm. If your selected places do not fill the schedule, the ADK planner will research more destinations.
            </p>
          </div>
          <button
            onClick={onCancel}
            className="rounded border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-white"
          >
            Back to Map
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="grid flex-1 grid-cols-[minmax(280px,360px)_1fr] gap-5">
          <section className="space-y-4 rounded border border-gray-200 bg-white p-4 shadow-sm">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Trip Setup</div>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <label className="relative text-xs font-semibold text-gray-700">
                  City
                  <input
                    value={city}
                    onChange={(event) => handleCityChange(event.target.value)}
                    className="mt-1 w-full rounded border border-gray-300 px-3 py-2 text-sm font-normal text-gray-900 outline-none focus:border-blue-500"
                    placeholder="Toronto"
                    autoComplete="off"
                  />
                  {(cityResults.length > 0 || loadingCity) && (
                    <div className="absolute left-0 right-0 z-20 mt-1 max-h-56 overflow-y-auto rounded border border-gray-200 bg-white shadow-lg">
                      {loadingCity && <div className="px-3 py-2 text-xs text-gray-500">Searching cities...</div>}
                      {cityResults.map((suggestion) => (
                        <button
                          key={suggestion.place_id}
                          type="button"
                          onClick={() => chooseCity(suggestion)}
                          className="block w-full px-3 py-2 text-left hover:bg-blue-50"
                        >
                          <div className="truncate text-sm font-semibold text-gray-900">{suggestion.name}</div>
                          <div className="truncate text-xs text-gray-500">{suggestion.secondary_text || suggestion.text}</div>
                        </button>
                      ))}
                    </div>
                  )}
                </label>
                <label className="text-xs font-semibold text-gray-700">
                  Days
                  <input
                    type="number"
                    min={1}
                    max={7}
                    value={days}
                    onChange={(event) => setDays(Number(event.target.value))}
                    className="mt-1 w-full rounded border border-gray-300 px-3 py-2 text-sm font-normal text-gray-900 outline-none focus:border-blue-500"
                  />
                </label>
                <label className="text-xs font-semibold text-gray-700">
                  Stops per day
                  <input
                    type="number"
                    min={1}
                    max={8}
                    value={maxStopsPerDay}
                    onChange={(event) => setMaxStopsPerDay(Number(event.target.value))}
                    className="mt-1 w-full rounded border border-gray-300 px-3 py-2 text-sm font-normal text-gray-900 outline-none focus:border-blue-500"
                  />
                </label>
                <div className="rounded border border-gray-200 px-3 py-2 text-xs text-gray-600">
                  <div className="font-semibold text-gray-700">Hours</div>
                  <div>9:00 AM to 7:00 PM</div>
                </div>
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Base / Hotel</div>
              {basePlace ? (
                <div className="mt-2 rounded border border-blue-200 bg-blue-50 p-3">
                  <div className="text-sm font-semibold text-gray-900">{basePlace.name}</div>
                  <div className="mt-1 text-xs text-gray-600">{basePlace.formatted_address}</div>
                  <button
                    type="button"
                    onClick={() => {
                      setBaseQuery(basePlace.name);
                      setBasePlace(null);
                    }}
                    className="mt-2 text-xs font-semibold text-blue-700"
                  >
                    Change base
                  </button>
                </div>
              ) : (
                <div className="relative mt-2">
                  <input
                    value={baseQuery}
                    onChange={(event) => setBaseQuery(event.target.value)}
                    className="w-full rounded border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                    placeholder="Hotel, address, or station"
                    autoComplete="off"
                  />
                  {(baseResults.length > 0 || loadingBase) && (
                    <div className="absolute left-0 right-0 z-20 mt-1 max-h-64 overflow-y-auto rounded border border-gray-200 bg-white shadow-lg">
                      {loadingBase && <div className="px-3 py-2 text-xs text-gray-500">Searching places...</div>}
                      {baseResults.map((place) => (
                        <button
                          key={candidateKey(place)}
                          type="button"
                          onClick={() => chooseBase(place)}
                          className="block w-full px-3 py-2 text-left hover:bg-blue-50"
                        >
                          <div className="truncate text-sm font-semibold text-gray-800">{place.name}</div>
                          <div className="truncate text-xs text-gray-500">{place.formatted_address}</div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="rounded border border-gray-200 bg-gray-50 p-3 text-sm text-gray-700">
              <div className="font-semibold">{candidates.length} of {targetStops} requested stops selected</div>
              <div className="mt-1 text-xs leading-5 text-gray-600">
                {selectedShortfall > 0
                  ? `AI destination research will look for ${selectedShortfall} more mapped stop${selectedShortfall === 1 ? "" : "s"} in ${city || "the city"}.`
                  : "You have enough stops for the requested plan."}
              </div>
            </div>

            <button
              onClick={generatePlan}
              disabled={generating}
              className="w-full rounded bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
            >
              {generating
                ? "Researching and optimizing..."
                : isEditingPlan
                  ? "Regenerate Travel Plan"
                  : "Generate Travel Plan"}
            </button>
          </section>

          <section className="grid grid-cols-2 gap-5">
            <div className="rounded border border-gray-200 bg-white p-4 shadow-sm">
              <div className="mb-3">
                <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Required Stops</div>
                <div className="mt-1 text-sm text-gray-600">Selected places are treated as required.</div>
              </div>

              <div className="relative mb-4">
                <input
                  value={placeQuery}
                  onChange={(event) => setPlaceQuery(event.target.value)}
                  className="w-full rounded border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
                  placeholder="Add a place"
                  autoComplete="off"
                />
                {(placeResults.length > 0 || loadingPlace) && (
                  <div className="absolute left-0 right-0 z-20 mt-1 max-h-64 overflow-y-auto rounded border border-gray-200 bg-white shadow-lg">
                    {loadingPlace && <div className="px-3 py-2 text-xs text-gray-500">Searching places...</div>}
                    {placeResults.map((place) => (
                      <button
                        key={candidateKey(place)}
                        type="button"
                        onClick={() => choosePlace(place)}
                        className="block w-full px-3 py-2 text-left hover:bg-blue-50"
                      >
                        <div className="truncate text-sm font-semibold text-gray-800">{place.name}</div>
                        <div className="truncate text-xs text-gray-500">{place.formatted_address}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="max-h-[520px] space-y-2 overflow-y-auto pr-1">
                {candidates.map((place) => (
                  <div key={candidateKey(place)} className="rounded border border-gray-200 p-3">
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
                        <div className="mt-1 text-xs text-gray-500">{place.priority ? "Priority required stop" : "Required stop"}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeCandidate(place)}
                        className="rounded border border-gray-200 px-2 py-1 text-xs text-gray-600 hover:bg-gray-50"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded border border-gray-200 bg-white p-4 shadow-sm">
              <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Add From History</div>
              <div className="mt-1 text-sm text-gray-600">Bring in mapped places from previous videos.</div>
              <div className="mt-4 max-h-[560px] space-y-2 overflow-y-auto pr-1">
                {historyPlaces.length === 0 ? (
                  <div className="rounded border border-gray-200 bg-gray-50 p-4 text-sm text-gray-600">
                    No mapped history places yet.
                  </div>
                ) : (
                  historyPlaces.map((place) => (
                    <div key={candidateKey(place)} className="flex items-center gap-2 rounded border border-gray-200 p-2">
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold text-gray-800">{place.name}</div>
                        <div className="truncate text-xs text-gray-500">{place.city || place.formatted_address}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => addCandidate(place)}
                        className="rounded border border-blue-200 px-2 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                      >
                        Add
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
