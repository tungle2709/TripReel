"use client";

import type { ReactNode } from "react";
import LocationCard from "./LocationCard";

interface Location {
  name: string;
  city?: string;
  formatted_address?: string;
  latitude?: number;
  longitude?: number;
  mapped: boolean;
}

interface AnalysisData {
  success: boolean;
  author?: string;
  caption?: string;
  cached?: boolean;
  is_valid: boolean;
  locations?: Location[];
  error?: string;
  message?: string;
  created_at?: string;
  timestamp?: string;
}

interface LocationSidebarProps {
  activeTab: 'locations' | 'history' | 'planner';
  onTabChange: (tab: 'locations' | 'history' | 'planner') => void;
  currentAnalysis: AnalysisData | null;
  locations: Location[];
  selectedIndex: number | null;
  onSelect: (index: number) => void;
  history: AnalysisData[];
  onHistorySelect: (analysis: AnalysisData) => void;
  plannerContent: ReactNode;
}

export default function LocationSidebar({
  activeTab,
  onTabChange,
  currentAnalysis,
  locations,
  selectedIndex,
  onSelect,
  history,
  onHistorySelect,
  plannerContent,
}: LocationSidebarProps) {
  return (
    <div className="w-[360px] min-w-[200px] max-w-[600px] bg-white border-r border-gray-300 flex flex-col shadow-lg">
      {/* Tabs */}
      <div className="flex border-b border-gray-300">
        <button
          onClick={() => onTabChange('locations')}
          className={`flex-1 py-3 text-center text-sm font-semibold transition border-b-2 ${
            activeTab === 'locations'
              ? 'text-blue-600 border-blue-600'
              : 'text-gray-600 border-transparent hover:text-gray-800'
          }`}
        >
          Locations
        </button>
        <button
          onClick={() => onTabChange('history')}
          className={`flex-1 py-3 text-center text-sm font-semibold transition border-b-2 ${
            activeTab === 'history'
              ? 'text-blue-600 border-blue-600'
              : 'text-gray-600 border-transparent hover:text-gray-800'
          }`}
        >
          History
        </button>
        <button
          onClick={() => onTabChange('planner')}
          className={`flex-1 py-3 text-center text-sm font-semibold transition border-b-2 ${
            activeTab === 'planner'
              ? 'text-blue-600 border-blue-600'
              : 'text-gray-600 border-transparent hover:text-gray-800'
          }`}
        >
          Travel Planner
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4">
        {activeTab === 'planner' ? (
          plannerContent
        ) : activeTab === 'locations' ? (
          <>
            {currentAnalysis && (
              <div className="bg-gray-50 rounded-lg p-3 mb-3.5 text-sm text-gray-600">
                <div className="font-semibold text-gray-800 mb-1">
                  @{currentAnalysis.author || 'unknown'}
                </div>
                <div className="leading-snug mb-2 line-clamp-2">
                  {currentAnalysis.caption || ''}
                </div>
                {currentAnalysis.cached && (
                  <span className="inline-block bg-blue-50 text-blue-600 text-xs font-semibold px-2 py-0.5 rounded-full mt-1.5">
                    Cached result
                  </span>
                )}
              </div>
            )}

            {locations.length === 0 ? (
              <div className="status-msg">
                <div className="icon">🗺️</div>
                Paste a TikTok URL above to discover travel locations
              </div>
            ) : !currentAnalysis?.is_valid ? (
              <div className="status-msg">
                <div className="icon">🚫</div>
                This video does not contain travel content.
              </div>
            ) : (
              <div className="space-y-2.5">
                {locations.map((loc, index) => (
                  <LocationCard
                    key={index}
                    location={loc}
                    index={index}
                    isSelected={selectedIndex === index}
                    onClick={() => loc.mapped && onSelect(index)}
                  />
                ))}
              </div>
            )}
          </>
        ) : (
          <>
            {history.length === 0 ? (
              <div className="status-msg">
                <div className="icon">📋</div>
                No analysis history yet
              </div>
            ) : (
              <div>
                {history.map((analysis, index) => {
                  const date = new Date(analysis.created_at || analysis.timestamp || Date.now());
                  const count = (analysis.locations || []).length;

                  return (
                    <div
                      key={index}
                      onClick={() => {
                        onHistorySelect(analysis);
                        onTabChange('locations');
                      }}
                      className="p-3 border-b border-gray-100 cursor-pointer rounded hover:bg-gray-50 transition"
                    >
                      <div className="text-sm font-semibold text-gray-800 mb-0.5">
                        @{analysis.author || 'unknown'}
                      </div>
                      <div className="text-xs text-gray-600 mb-0.5 truncate">
                        {analysis.caption || '(no caption)'}
                      </div>
                      <div className="text-xs text-gray-400">
                        {count} location{count !== 1 ? 's' : ''} · {date.toLocaleDateString()}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
