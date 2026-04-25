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
        "w-full text-left rounded-xl p-4 mb-3 border transition-all duration-200 cursor-pointer",
        "bg-dark-700 hover:bg-dark-600",
        isSelected
          ? "border-neon-cyan shadow-[0_0_12px_rgba(0,229,255,0.3)]"
          : "border-dark-600 hover:border-dark-500"
      )}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 mb-1">
        <span className="font-semibold text-white text-sm leading-tight">{location.name}</span>
        <span className="text-neon-pink text-xs font-bold shrink-0">{location.budget}</span>
      </div>

      {/* City / address */}
      <p className="text-xs text-gray-400 mb-2 truncate">{location.address || location.city}</p>

      {/* Review summary */}
      {location.consensus && (
        <div>
          <p className={clsx("text-xs text-gray-300 leading-relaxed", !expanded && "line-clamp-2")}>
            {location.consensus}
          </p>
          {location.consensus.length > 100 && (
            <button
              onClick={(e) => { e.stopPropagation(); setExpanded(!expanded); }}
              className="text-xs text-neon-cyan mt-1 hover:underline"
            >
              {expanded ? "Show less" : "Show more"}
            </button>
          )}
        </div>
      )}

      {/* Notes chip */}
      {location.notes && (
        <p className="mt-2 text-xs text-gray-500 italic line-clamp-1">{location.notes}</p>
      )}
    </button>
  );
}
