"use client";

import LocationCard from "./LocationCard";
import type { Location } from "@/lib/types";

interface Props {
  locations: Location[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

export default function LocationSidebar({ locations, selectedId, onSelect }: Props) {
  return (
    <aside className="absolute left-0 top-0 h-full w-80 z-10 flex flex-col bg-dark-800/90 backdrop-blur-md border-r border-dark-600">
      {/* Header */}
      <div className="px-5 py-4 border-b border-dark-600">
        <h1 className="text-lg font-bold text-white tracking-tight">
          Travel<span className="text-neon-cyan">Map</span>
        </h1>
        <p className="text-xs text-gray-400 mt-0.5">
          {locations.length} location{locations.length !== 1 ? "s" : ""} found
        </p>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto px-4 py-4 scrollbar-thin scrollbar-thumb-dark-600">
        {locations.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center gap-3 pb-16">
            <div className="w-12 h-12 rounded-full bg-dark-700 flex items-center justify-center">
              <svg className="w-6 h-6 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                  d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                  d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </div>
            <p className="text-sm text-gray-500">No locations yet.</p>
            <p className="text-xs text-gray-600">Add a TikTok travel video to get started.</p>
          </div>
        ) : (
          locations.map((loc) => (
            <LocationCard
              key={loc.id}
              location={loc}
              isSelected={selectedId === loc.id}
              onClick={() => onSelect(loc.id)}
            />
          ))
        )}
      </div>
    </aside>
  );
}
