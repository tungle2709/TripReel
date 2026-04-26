"use client";

import { useEffect, useMemo, useState } from "react";
import { PlannerPlace, TravelPlanData } from "./TravelPlannerPanel";

interface AnalysisData {
  _id?: string;
  tiktok_url?: string;
  author?: string;
  caption?: string;
  locations?: PlannerPlace[];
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

function candidateKey(p: PlannerPlace) {
  return (p.place_id || `${p.name}|${p.formatted_address || p.city || ""}`).toLowerCase();
}
function toPlannerPlace(p: PlannerPlace, source: string, id?: string): PlannerPlace {
  return { ...p, source, source_analysis_id: id };
}
function uniquePlaces(places: PlannerPlace[]) {
  const seen = new Set<string>();
  return places.filter((p) => {
    const k = candidateKey(p);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

export default function TravelPlannerScreen({
  apiBaseUrl, currentAnalysis, locations, history,
  initialPlan = null, onCancel, onPlanGenerated,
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
  const [activeTab, setActiveTab] = useState<"stops" | "history">("stops");

  const targetStops = days * maxStopsPerDay;
  const progressPct = Math.min((candidates.length / Math.max(targetStops, 1)) * 100, 100);
  const selectedShortfall = Math.max(targetStops - candidates.length, 0);
  const isEditingPlan = Boolean(initialPlan);

  const historyPlaces = useMemo(() => {
    const places: PlannerPlace[] = [];
    for (const analysis of history) {
      for (const loc of analysis.locations || []) {
        if (loc.mapped !== false && typeof loc.latitude === "number" && typeof loc.longitude === "number")
          places.push(toPlannerPlace(loc, "history", analysis._id));
      }
    }
    return uniquePlaces(places);
  }, [history]);

  const historyByCity = useMemo(() => {
    const map = new Map<string, PlannerPlace[]>();
    for (const p of historyPlaces) {
      const k = p.city || "Other";
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(p);
    }
    return map;
  }, [historyPlaces]);

  useEffect(() => {
    if (initialPlan) {
      const planCity = initialPlan.city || "";
      setCity(planCity);
      setSelectedCity(planCity ? { place_id: "", name: planCity, text: planCity } : null);
      setDays(initialPlan.params?.days || initialPlan.days?.length || 2);
      setMaxStopsPerDay(initialPlan.params?.max_stops_per_day || 5);
      setBasePlace(initialPlan.base_place || null);
      setBaseQuery(""); setBaseResults([]); setPlaceQuery(""); setPlaceResults([]);
      setCandidates(uniquePlaces((initialPlan.candidates || []).filter((p) => p.mapped !== false && typeof p.latitude === "number" && typeof p.longitude === "number").map((p) => ({ ...p, required: true }))));
      return;
    }
    const mapped = locations.filter((l) => l.mapped !== false && typeof l.latitude === "number" && typeof l.longitude === "number").map((l) => toPlannerPlace(l, "analysis", currentAnalysis?._id));
    const detectedCity = mapped.find((l) => l.city)?.city || "";
    setCandidates(mapped); setCity(detectedCity);
    setSelectedCity(detectedCity ? { place_id: "", name: detectedCity, text: detectedCity } : null);
    setBasePlace(null); setBaseQuery(""); setBaseResults([]); setPlaceQuery(""); setPlaceResults([]);
  }, [currentAnalysis?._id, initialPlan, locations]);

  useEffect(() => {
    const input = city.trim();
    if (input.length < 2 || selectedCity?.name === input || selectedCity?.text === input) { setCityResults([]); setLoadingCity(false); return; }
    let cancelled = false; setLoadingCity(true);
    const t = window.setTimeout(async () => {
      try { const r = await fetch(`${apiBaseUrl}/places/cities`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ input, limit: 5 }) }); const d = await r.json(); if (!cancelled) setCityResults(d.success ? d.cities || [] : []); }
      catch { if (!cancelled) setCityResults([]); } finally { if (!cancelled) setLoadingCity(false); }
    }, 300);
    return () => { cancelled = true; window.clearTimeout(t); };
  }, [apiBaseUrl, city, selectedCity]);

  useEffect(() => {
    const q = baseQuery.trim();
    if (basePlace || q.length < 2) { setBaseResults([]); setLoadingBase(false); return; }
    let cancelled = false; setLoadingBase(true);
    const t = window.setTimeout(async () => {
      try { const p = await searchPlaces(q, 6); if (!cancelled) setBaseResults(p); }
      catch (e) { if (!cancelled) setError(e instanceof Error ? e.message : "Base search failed."); } finally { if (!cancelled) setLoadingBase(false); }
    }, 300);
    return () => { cancelled = true; window.clearTimeout(t); };
  }, [basePlace, baseQuery, city]);

  useEffect(() => {
    const q = placeQuery.trim();
    if (q.length < 2) { setPlaceResults([]); setLoadingPlace(false); return; }
    let cancelled = false; setLoadingPlace(true);
    const t = window.setTimeout(async () => {
      try { const p = await searchPlaces(q, 6); if (!cancelled) setPlaceResults(p); }
      catch (e) { if (!cancelled) setError(e instanceof Error ? e.message : "Place search failed."); } finally { if (!cancelled) setLoadingPlace(false); }
    }, 300);
    return () => { cancelled = true; window.clearTimeout(t); };
  }, [placeQuery, city]);

  const searchPlaces = async (query: string, limit: number) => {
    const r = await fetch(`${apiBaseUrl}/places/search`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query, city: selectedCity?.name || city, limit }) });
    const d = await r.json();
    if (!d.success) throw new Error(d.message || "Place search failed.");
    return d.places || [];
  };

  const addCandidate = (p: PlannerPlace) => setCandidates((cur) => { const k = candidateKey(p); if (cur.some((c) => candidateKey(c) === k)) return cur; return [...cur, { ...p, required: true, mapped: true }]; });
  const removeCandidate = (p: PlannerPlace) => { const k = candidateKey(p); setCandidates((cur) => cur.filter((c) => candidateKey(c) !== k)); };
  const togglePriority = (p: PlannerPlace) => { const k = candidateKey(p); setCandidates((cur) => cur.map((c) => candidateKey(c) === k ? { ...c, priority: !c.priority } : c)); };
  const handleCityChange = (v: string) => { setCity(v); if (selectedCity && v !== selectedCity.name && v !== selectedCity.text) setSelectedCity(null); };
  const chooseCity = (s: CitySuggestion) => { setCity(s.name); setSelectedCity(s); setCityResults([]); };
  const chooseBase = (p: PlannerPlace) => { setBasePlace(p); setBaseQuery(""); setBaseResults([]); };
  const choosePlace = (p: PlannerPlace) => { addCandidate({ ...p, source: "places", required: true }); setPlaceQuery(""); setPlaceResults([]); };

  const generatePlan = async () => {
    if (!city.trim()) { setError("Choose a city."); return; }
    if (!selectedCity) { setError("Select a city from suggestions."); return; }
    if (!basePlace) { setError("Choose a base or hotel."); return; }
    if (candidates.length === 0) { setError("Add at least one place."); return; }
    setGenerating(true); setError(null);
    try {
      const r = await fetch(`${apiBaseUrl}/travel-plans`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ city: selectedCity.name || city, days, max_stops_per_day: maxStopsPerDay, travel_mode: "DRIVING", day_start_time: "09:00", day_end_time: "19:00", base_place: basePlace, candidates }) });
      const data: TravelPlanData = await r.json();
      if (!data.success) throw new Error(data.message || "Travel plan generation failed.");
      onPlanGenerated(data);
    } catch (e) { setError(e instanceof Error ? e.message : "Travel plan generation failed."); }
    finally { setGenerating(false); }
  };

  const inputCls = "w-full rounded-lg border border-white/20 bg-white/10 px-3 py-2.5 text-sm text-white placeholder:text-white/40 outline-none backdrop-blur-sm transition-all duration-200 focus:border-white/40 focus:bg-white/15 focus:ring-2 focus:ring-white/20 focus:scale-105 hover:bg-white/12 hover:border-white/30";
  const dropdownCls = "absolute left-0 right-0 z-[80] mt-1.5 max-h-60 overflow-y-auto rounded-xl border border-gray-100 bg-white shadow-2xl";
  const dropdownItemCls = "block w-full px-3 py-2.5 text-left transition-colors duration-100 hover:bg-blue-50 first:rounded-t-xl last:rounded-b-xl";

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-gray-50">

      {/* ── DARK HEADER WITH 5 CONFIG FIELDS ── */}
      <div className="relative z-20 shrink-0 overflow-visible px-8 py-6" style={{ background: "linear-gradient(135deg, #1f2937 0%, #111827 100%)" }}>
        {/* Grid overlay */}
        <div className="pointer-events-none absolute inset-0 opacity-[0.03]" style={{ backgroundImage: "linear-gradient(white 1px, transparent 1px), linear-gradient(90deg, white 1px, transparent 1px)", backgroundSize: "40px 40px" }} />
        
        {/* Falling particles */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {[...Array(20)].map((_, i) => (
            <div
              key={i}
              className="absolute h-1 w-1 rounded-full bg-white/20"
              style={{
                left: `${Math.random() * 100}%`,
                top: `-${Math.random() * 20}%`,
                animation: `fall ${5 + Math.random() * 10}s linear infinite`,
                animationDelay: `${Math.random() * 5}s`,
              }}
            />
          ))}
        </div>
        <style jsx>{`
          @keyframes fall {
            to {
              transform: translateY(120vh);
              opacity: 0;
            }
          }
        `}</style>
        
        <div className="relative z-0 mb-5 flex items-start justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gray-400">Travel Planner</p>
            <h1 className="mt-1 text-2xl font-bold text-white">{isEditingPlan ? "Edit Your Route" : "Plan Your Route"}</h1>
          </div>
          <button onClick={onCancel} className="rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-white/80 backdrop-blur-sm transition-all duration-200 hover:bg-white/10 hover:text-white hover:border-white/20 hover:-translate-y-0.5 hover:shadow-lg active:translate-y-0">
            Back to Map
          </button>
        </div>

        {/* 5 config fields in a row */}
        <div className="relative z-10 grid grid-cols-5 gap-3">
          {/* City */}
          <div className="relative">
            <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-gray-400">City</label>
            <input value={city} onChange={(e) => handleCityChange(e.target.value)} className={inputCls} placeholder="Tokyo" autoComplete="off" />
            {(cityResults.length > 0 || loadingCity) && (
              <div className={dropdownCls}>
                {loadingCity && <div className="px-3 py-2.5 text-xs text-gray-400">Searching…</div>}
                {cityResults.map((s) => (
                  <button key={s.place_id} type="button" onClick={() => chooseCity(s)} className={dropdownItemCls}>
                    <div className="text-sm font-semibold text-gray-900 truncate">{s.name}</div>
                    <div className="text-xs text-gray-400 truncate">{s.secondary_text || s.text}</div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Base */}
          <div className="relative">
            <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-gray-400">Base / Hotel</label>
            {basePlace ? (
              <div className="rounded-lg border border-white/20 bg-white/10 px-3 py-2.5 backdrop-blur-sm">
                <div className="text-sm font-semibold text-white truncate">{basePlace.name}</div>
                <button type="button" onClick={() => { setBaseQuery(basePlace.name); setBasePlace(null); }} className="mt-1 text-xs text-gray-300 hover:text-white">Change</button>
              </div>
            ) : (
              <>
                <input value={baseQuery} onChange={(e) => setBaseQuery(e.target.value)} className={inputCls} placeholder="Hotel or address" autoComplete="off" />
                {(baseResults.length > 0 || loadingBase) && (
                  <div className={dropdownCls}>
                    {loadingBase && <div className="px-3 py-2.5 text-xs text-gray-400">Searching…</div>}
                    {baseResults.map((p) => (
                      <button key={candidateKey(p)} type="button" onClick={() => chooseBase(p)} className={dropdownItemCls}>
                        <div className="text-sm font-semibold text-gray-900 truncate">{p.name}</div>
                        <div className="text-xs text-gray-400 truncate">{p.formatted_address}</div>
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Days */}
          <div>
            <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-gray-400">Days</label>
            <input type="number" min={1} max={7} value={days} onChange={(e) => setDays(Number(e.target.value))} className={inputCls} />
          </div>

          {/* Stops/day */}
          <div>
            <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-gray-400">Stops / Day</label>
            <input type="number" min={1} max={8} value={maxStopsPerDay} onChange={(e) => setMaxStopsPerDay(Number(e.target.value))} className={inputCls} />
          </div>

          {/* Stops progress + Generate */}
          <div className="flex flex-col">
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Stops</label>
              <span className="text-xs font-bold text-white/80">{candidates.length}/{targetStops}</span>
            </div>
            <div className="mb-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div className={`h-full rounded-full transition-all duration-700 ${progressPct >= 100 ? "bg-emerald-400" : "bg-white/60"}`} style={{ width: `${progressPct}%` }} />
            </div>
            <button
              onClick={generatePlan}
              disabled={generating}
              className="group relative flex-1 overflow-hidden rounded-lg text-sm font-bold text-white transition-all duration-200 hover:shadow-lg hover:shadow-blue-500/30 disabled:opacity-50"
              style={{ background: "linear-gradient(135deg, #3b82f6, #2563eb)" }}
            >
              <span className="pointer-events-none absolute inset-0 -translate-x-full skew-x-[-15deg] bg-white/20 transition-transform duration-500 group-hover:translate-x-[200%]" />
              <span className="relative">{generating ? "Generating…" : "Generate Plan"}</span>
            </button>
          </div>
        </div>

        {error && <div className="mt-3 rounded-lg border border-red-400/30 bg-red-500/10 px-4 py-2 text-sm text-red-300 backdrop-blur-sm">{error}</div>}
      </div>

      {/* ── MAIN CONTENT: TABS + SIDEBAR ── */}
      <div className="relative z-10 flex flex-1 overflow-hidden">
        
        {/* Left: Tabbed content */}
        <div className="flex flex-1 flex-col overflow-hidden">
          {/* Tab bar */}
          <div className="flex items-center gap-1 border-b border-gray-200 bg-white px-6 pt-3">
            {(["stops", "history"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`relative px-4 pb-3 text-sm font-semibold transition-colors ${activeTab === tab ? "text-gray-900" : "text-gray-400 hover:text-gray-600"}`}
              >
                {tab === "stops" ? `Stops (${candidates.length})` : `History (${historyPlaces.length})`}
                {activeTab === tab && <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-gray-900" />}
              </button>
            ))}
            {activeTab === "stops" && (
              <div className="relative ml-auto mb-2 w-64">
                <input
                  value={placeQuery}
                  onChange={(e) => setPlaceQuery(e.target.value)}
                  className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-1.5 text-sm outline-none transition-all focus:border-gray-900 focus:bg-white focus:ring-2 focus:ring-gray-200 placeholder:text-gray-400"
                  placeholder="Search and add a place…"
                  autoComplete="off"
                />
                {(placeResults.length > 0 || loadingPlace) && (
                  <div className={dropdownCls}>
                    {loadingPlace && <div className="px-3 py-2.5 text-xs text-gray-400">Searching…</div>}
                    {placeResults.map((p) => (
                      <button key={candidateKey(p)} type="button" onClick={() => choosePlace(p)} className={dropdownItemCls}>
                        <div className="text-sm font-semibold text-gray-800 truncate">{p.name}</div>
                        <div className="text-xs text-gray-400 truncate">{p.formatted_address}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Tab content */}
          <div className="flex-1 overflow-y-auto bg-white p-5">
            {activeTab === "stops" && (
              <>
                {candidates.length === 0 ? (
                  <div className="flex h-full items-center justify-center rounded-xl border-2 border-dashed border-gray-200 text-center">
                    <div>
                      <p className="text-sm font-semibold text-gray-400">No stops added yet</p>
                      <p className="mt-1 text-xs text-gray-300">Search above or switch to History</p>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-3">
                    {candidates.map((place) => (
                      <div key={candidateKey(place)} className="group relative rounded-xl border border-gray-100 bg-gray-50 p-4 transition-all duration-200 hover:border-gray-300 hover:bg-white hover:shadow-lg hover:-translate-y-1 hover:scale-[1.02]">
                        <button type="button" onClick={() => removeCandidate(place)} className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold text-gray-300 opacity-0 transition-all duration-200 group-hover:bg-red-50 group-hover:text-red-400 group-hover:opacity-100 hover:scale-110 hover:rotate-90">✕</button>
                        <div className="mb-2 flex items-start gap-2 pr-6">
                          <div className={`mt-0.5 h-2 w-2 shrink-0 rounded-full ${place.priority ? "bg-gray-900 ring-2 ring-gray-300" : "bg-gray-300"}`} />
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-gray-900">{place.name}</div>
                            <div className="mt-0.5 text-xs text-gray-400 truncate">{place.city}</div>
                          </div>
                        </div>
                        <button type="button" onClick={() => togglePriority(place)} className={`mt-2 rounded-lg px-2 py-0.5 text-[10px] font-bold transition-all duration-200 hover:scale-105 active:scale-95 ${place.priority ? "bg-gray-900 text-white shadow-sm" : "bg-gray-100 text-gray-400 hover:bg-gray-200"}`}>
                          {place.priority ? "Priority" : "Set priority"}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {activeTab === "history" && (
              <>
                {historyPlaces.length === 0 ? (
                  <div className="flex h-full items-center justify-center rounded-xl border-2 border-dashed border-gray-200 text-center">
                    <div>
                      <p className="text-sm font-semibold text-gray-400">No history yet</p>
                      <p className="mt-1 text-xs text-gray-300">Analyze a video first</p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {Array.from(historyByCity.entries()).map(([cityName, places]) => (
                      <div key={cityName}>
                        <div className="mb-3 flex items-center gap-3">
                          <span className="text-xs font-bold uppercase tracking-wider text-gray-500">{cityName}</span>
                          <div className="h-px flex-1 bg-gradient-to-r from-gray-200 to-transparent" />
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          {places.map((place) => {
                            const added = candidates.some((c) => candidateKey(c) === candidateKey(place));
                            return (
                              <div key={candidateKey(place)} className="flex items-center gap-3 rounded-xl border border-gray-100 bg-gray-50 p-3 transition-all duration-200 hover:border-gray-300 hover:bg-white hover:shadow-lg hover:-translate-y-1">
                                <div className="min-w-0 flex-1">
                                  <div className="text-sm font-semibold text-gray-800 truncate">{place.name}</div>
                                </div>
                                <button type="button" onClick={() => !added && addCandidate(place)} disabled={added}
                                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-sm font-bold transition-all duration-200 active:scale-90 hover:scale-110 ${added ? "bg-emerald-50 text-emerald-500 border border-emerald-200 cursor-default" : "border border-gray-900 bg-white text-gray-900 hover:bg-gray-900 hover:text-white hover:shadow-md"}`}>
                                  {added ? "✓" : "+"}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Right: Summary sidebar */}
        <div className="w-64 shrink-0 space-y-3 overflow-y-auto border-l border-gray-200 bg-white p-5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Trip Summary</p>
          {[
            { label: "Days", value: String(days) },
            { label: "Stops / day", value: String(maxStopsPerDay) },
            { label: "Total stops", value: `${candidates.length} / ${targetStops}` },
            { label: "Hours", value: "9:00 AM – 7:00 PM" },
          ].map(({ label, value }) => (
            <div key={label} className="flex justify-between rounded-lg bg-gray-50 px-3 py-2 text-xs transition-all duration-200 hover:bg-gray-100 hover:shadow-sm">
              <span className="text-gray-400">{label}</span>
              <span className="font-semibold text-gray-800">{value}</span>
            </div>
          ))}
          {selectedShortfall > 0 && (
            <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 text-xs text-gray-700">
              AI will research <span className="font-bold">{selectedShortfall}</span> more stop{selectedShortfall === 1 ? "" : "s"} in {city || "the city"}.
            </div>
          )}
          <div className="flex flex-col items-center gap-2 pt-4">
            <svg width="80" height="80" viewBox="0 0 80 80">
              <circle cx="40" cy="40" r="32" fill="none" stroke="#e5e7eb" strokeWidth="8" />
              <circle cx="40" cy="40" r="32" fill="none" stroke={progressPct >= 100 ? "#10b981" : "#111827"} strokeWidth="8" strokeLinecap="round"
                strokeDasharray={`${2 * Math.PI * 32}`} strokeDashoffset={`${2 * Math.PI * 32 * (1 - progressPct / 100)}`}
                transform="rotate(-90 40 40)" style={{ transition: "stroke-dashoffset 0.7s ease-out, stroke 0.3s" }} />
              <text x="40" y="44" textAnchor="middle" fontSize="14" fontWeight="700" fill={progressPct >= 100 ? "#10b981" : "#111827"}>{Math.round(progressPct)}%</text>
            </svg>
            <span className="text-xs text-gray-400">stops filled</span>
          </div>
        </div>
      </div>
    </div>
  );
}
