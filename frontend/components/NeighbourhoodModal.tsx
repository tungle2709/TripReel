"use client";

import { useState } from "react";

interface PlaceType {
  id: string;
  label: string;
}

const PLACE_TYPES: PlaceType[] = [
  { id: 'restaurant', label: 'Restaurants and cafes' },
  { id: 'atm', label: 'ATMs and banks' },
  { id: 'movie_theater', label: 'Arts and entertainment' },
  { id: 'tourist_attraction', label: 'Tourist attractions' },
  { id: 'school', label: 'Schools' },
  { id: 'laundry', label: 'Laundrette' },
  { id: 'grocery_or_supermarket', label: 'Groceries' },
  { id: 'post_office', label: 'Post Office' },
  { id: 'shopping_mall', label: 'Shopping' },
  { id: 'library', label: 'Library' },
  { id: 'park', label: 'Parks and gyms' },
  { id: 'hospital', label: 'Hospitals & pharmacies' },
  { id: 'night_club', label: 'Nightlife' },
  { id: 'police', label: 'Police & fire station' },
];

interface NeighbourhoodModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApply: (selectedTypes: string[], density: number) => void;
}

export default function NeighbourhoodModal({
  isOpen,
  onClose,
  onApply,
}: NeighbourhoodModalProps) {
  const [selectedTypes, setSelectedTypes] = useState<Set<string>>(new Set());
  const [density, setDensity] = useState(5);

  const handleCheckboxChange = (typeId: string) => {
    const newSelected = new Set(selectedTypes);
    if (newSelected.has(typeId)) {
      newSelected.delete(typeId);
    } else {
      newSelected.add(typeId);
    }
    setSelectedTypes(newSelected);
  };

  const handleApply = () => {
    if (selectedTypes.size === 0) {
      alert('Please select at least one place type');
      return;
    }
    onApply(Array.from(selectedTypes), density);
    onClose();
  };

  const handleClearAll = () => setSelectedTypes(new Set());

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl p-8 max-w-lg w-[90%] max-h-[85vh] overflow-y-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-gray-800 text-xl font-semibold">Neighbourhood Discovery</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <p className="text-gray-500 text-sm mb-6 leading-relaxed">
          Select the types of places you want to explore in the neighbourhood.
        </p>

        {/* Place types grid */}
        <div className="grid grid-cols-2 gap-2 mb-7">
          {PLACE_TYPES.map((type) => (
            <label
              key={type.id}
              className={`flex items-center gap-3 p-3 rounded-lg cursor-pointer border transition ${
                selectedTypes.has(type.id)
                  ? 'bg-gray-100 border-gray-400'
                  : 'bg-gray-50 border-gray-200 hover:bg-gray-100 hover:border-gray-300'
              }`}
            >
              <input
                type="checkbox"
                checked={selectedTypes.has(type.id)}
                onChange={() => handleCheckboxChange(type.id)}
                className="w-4 h-4 cursor-pointer accent-gray-700"
              />
              <span className="text-gray-700 text-sm">{type.label}</span>
            </label>
          ))}
        </div>

        {/* Density slider */}
        <div className="mb-7">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-gray-800 text-sm font-semibold">Place Density</h3>
            <span className="text-gray-500 text-xs">{density} per type</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-gray-400 text-xs">Low</span>
            <input
              type="range"
              min="1"
              max="10"
              value={density}
              onChange={(e) => setDensity(parseInt(e.target.value))}
              className="flex-1 h-1.5 bg-gray-200 rounded-full appearance-none cursor-pointer
                [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4
                [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-gray-700
                [&::-webkit-slider-thumb]:cursor-pointer
                [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:rounded-full
                [&::-moz-range-thumb]:bg-gray-700 [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:cursor-pointer"
            />
            <span className="text-gray-400 text-xs">High</span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-3">
          <button
            onClick={handleClearAll}
            className="flex-1 px-3 py-3 bg-gray-100 text-gray-700 rounded-lg text-sm font-semibold
              hover:bg-gray-200 transition"
          >
            Clear All
          </button>
          <button
            onClick={handleApply}
            className="flex-1 px-3 py-3 bg-gray-700 text-white rounded-lg text-sm font-semibold
              hover:bg-gray-800 transition"
          >
            Apply
          </button>
        </div>
      </div>
    </div>
  );
}
