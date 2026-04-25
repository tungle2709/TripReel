"use client";

import { useState } from "react";
import clsx from "clsx";
import type { Location } from "@/lib/types";

interface Props {
  location: Location;
  isSelected: boolean;
  onClick: () => void;
}

export default function LocationCard({ location, isSelected, onClick }: Props) {
  const [expanded, setExpanded] = useState(false);

  return (
    <button
      onClick={onClick}
      className={clsx(
        "w-full text-left rounded-2xl p-4 mb-3 transition-all duration-200 cursor-pointer",
        "bg-white hover:bg-gray-50",
        isSelected
          ? "ring-2 ring-blue-500 shadow-lg"
          : "shadow-sm hover:shadow-md border border-gray-200"
      )}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 mb-1">
        <span className="font-semibold text-gray-900 text-base leading-tight">{location.name}</span>
        <span className="text-green-600 text-sm font-semibold shrink-0">{location.budget}</span>
      </div>

      {/* City / address */}
      <p className="text-sm text-gray-600 mb-2 truncate flex items-center gap-1">
        <svg className="w-3.5 h-3.5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
            d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
            d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
        {location.address || location.city}
      </p>

      {/* Review summary */}
      {location.consensus && (
        <div>
          <p className={clsx("text-sm text-gray-700 leading-relaxed", !expanded && "line-clamp-2")}>
            {location.consensus}
          </p>
          {location.consensus.length > 100 && (
            <button
              onClick={(e) => { e.stopPropagation(); setExpanded(!expanded); }}
              className="text-sm text-blue-600 mt-1 hover:underline font-medium"
            >
              {expanded ? "Show less" : "Show more"}
            </button>
          )}
        </div>
      )}

      {/* Notes chip */}
      {location.notes && (
        <p className="mt-2 text-xs text-gray-500 italic line-clamp-1 bg-gray-100 rounded-lg px-2 py-1">
          {location.notes}
        </p>
      )}
    </button>
  );
}
