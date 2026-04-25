"use client";

import { useState } from "react";

interface PlaceType {
  id: string;
  label: string;
  color: string;
}

const PLACE_TYPES: PlaceType[] = [
  { id: 'restaurant', label: 'Restaurants and cafes', color: '#E74C3C' },
  { id: 'atm', label: 'ATMs and banks', color: '#3498DB' },
  { id: 'movie_theater', label: 'Arts and entertainment', color: '#9B59B6' },
  { id: 'tourist_attraction', label: 'Tourist attractions', color: '#E67E22' },
  { id: 'school', label: 'Schools', color: '#2980B9' },
  { id: 'laundry', label: 'Laundrette', color: '#16A085' },
  { id: 'grocery_or_supermarket', label: 'Groceries', color: '#27AE60' },
  { id: 'post_office', label: 'Post Office', color: '#D35400' },
  { id: 'shopping_mall', label: 'Shopping', color: '#8E44AD' },
  { id: 'library', label: 'Library', color: '#2C3E50' },
  { id: 'park', label: 'Parks and gyms', color: '#27AE60' },
  { id: 'hospital', label: 'Hospitals & pharmacies', color: '#C0392B' },
  { id: 'night_club', label: 'Nightlife', color: '#9B59B6' },
  { id: 'police', label: 'Police & fire station', color: '#34495E' }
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
    onClose(); // Close modal immediately after applying
  };

  const handleClearAll = () => {
    setSelectedTypes(new Set());
  };

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center"
      onClick={onClose}
    >
      <div 
        className="bg-[#1E2A2E] rounded-xl p-8 max-w-lg w-[90%] max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <div className="bg-[#4A9EFF] text-white w-8 h-8 rounded-full flex items-center justify-center font-bold text-base">
            1
          </div>
          <h2 className="text-white text-xl font-semibold">Neighbourhood Discovery</h2>
        </div>

        <p className="text-[#A0B0B8] text-sm mb-6 leading-relaxed">
          Customize your map with local knowledge. Select the types of places you want to explore in the neighbourhood.
        </p>

        {/* Place types grid */}
        <div className="grid grid-cols-2 gap-3 mb-7">
          {PLACE_TYPES.map((type) => (
            <label
              key={type.id}
              className="flex items-center gap-3 p-3 bg-[#2A3A3E] rounded-lg cursor-pointer hover:bg-[#344448] transition"
            >
              <input
                type="checkbox"
                checked={selectedTypes.has(type.id)}
                onChange={() => handleCheckboxChange(type.id)}
                className="w-5 h-5 cursor-pointer accent-[#4A9EFF]"
              />
              <span className="text-white text-sm">{type.label}</span>
            </label>
          ))}
        </div>

        {/* Density slider */}
        <div className="mb-7">
          <h3 className="text-white text-base font-semibold mb-4">Place Density</h3>
          <div className="flex items-center gap-4">
            <span className="text-[#A0B0B8] text-sm min-w-[40px]">Low</span>
            <input
              type="range"
              min="1"
              max="10"
              value={density}
              onChange={(e) => setDensity(parseInt(e.target.value))}
              className="flex-1 h-1.5 bg-[#2A3A3E] rounded-full appearance-none cursor-pointer
                [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:h-5 
                [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[#4A9EFF] 
                [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:shadow-[0_2px_8px_rgba(74,158,255,0.4)]
                [&::-moz-range-thumb]:w-5 [&::-moz-range-thumb]:h-5 [&::-moz-range-thumb]:rounded-full 
                [&::-moz-range-thumb]:bg-[#4A9EFF] [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:cursor-pointer"
            />
            <span className="text-[#A0B0B8] text-sm min-w-[40px] text-right">High</span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-3">
          <button
            onClick={handleClearAll}
            className="flex-1 px-3 py-3 bg-[#2A3A3E] text-white rounded-lg text-sm font-semibold 
              hover:bg-[#344448] transition"
          >
            Clear All
          </button>
          <button
            onClick={handleApply}
            className="flex-1 px-3 py-3 bg-[#4A9EFF] text-white rounded-lg text-sm font-semibold 
              hover:bg-[#3A8EEF] transition"
          >
            Apply
          </button>
        </div>
      </div>
    </div>
  );
}
