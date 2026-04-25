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
    <aside className="absolute left-0 top-0 h-full w-80 z-10 flex flex-col bg-white/95 backdrop-blur-lg shadow-xl">
      {/* Header */}
      <div className="px-6 py-5 border-b border-gray-200">
        <h1 className="text-2xl font-semibold bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 bg-clip-text text-transparent">
          TravelMap
        </h1>
        <p className="text-sm text-gray-600 mt-1">
          {locations.length} location{locations.length !== 1 ? "s" : ""} discovered
        </p>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto px-4 py-4 scrollbar-thin">
        {locations.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center gap-4 pb-16">
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-blue-100 to-purple-100 flex items-center justify-center">
              <svg className="w-8 h-8 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                  d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                  d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </div>
            <div>
              <p className="text-base font-medium text-gray-700">No locations yet</p>
              <p className="text-sm text-gray-500 mt-1">Add a TikTok travel video to start exploring</p>
            </div>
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
