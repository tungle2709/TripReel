"use client";

import { useState, useEffect } from "react";
import MapView from "@/components/MapView";
import LocationSidebar from "@/components/LocationSidebar";
import ReviewsPanel from "@/components/ReviewsPanel";
import Header from "@/components/Header";
import UrlModal from "@/components/UrlModal";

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

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';

console.log('=== ENVIRONMENT CHECK ===');
console.log('NEXT_PUBLIC_API_URL:', process.env.NEXT_PUBLIC_API_URL);
console.log('API_BASE_URL:', API_BASE_URL);
console.log('========================');

export default function HomePage() {
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentAnalysis, setCurrentAnalysis] = useState<AnalysisData | null>(null);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [history, setHistory] = useState<AnalysisData[]>([]);
  const [showUrlModal, setShowUrlModal] = useState(false);

  useEffect(() => {
    loadHistory();
  }, []);

  const loadHistory = async () => {
    try {
      console.log('Loading history from:', `${API_BASE_URL}/analyses`);
      const res = await fetch(`${API_BASE_URL}/analyses`);
      console.log('History response status:', res.status);
      const data = await res.json();
      console.log('History data:', data);
      setHistory(data.analyses || []);
    } catch (err) {
      console.error('Failed to load history:', err);
      // Backend not running
    }
  };

  const handleAnalyze = async (url: string) => {
    setIsProcessing(true);
    setError(null);

    try {
      console.log('API_BASE_URL:', API_BASE_URL);
      console.log('Fetching:', `${API_BASE_URL}/analyze-video`);
      
      const res = await fetch(`${API_BASE_URL}/analyze-video`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tiktok_url: url }),
      });

      console.log('Response status:', res.status);
      const data: AnalysisData = await res.json();
      console.log('Response data:', data);

      if (!data.success) {
        const errorMessages: Record<string, string> = {
          NOT_TRAVEL_VIDEO: 'This video does not contain travel recommendations or location showcases.',
          RATE_LIMIT_EXCEEDED: 'RapidAPI rate limit exceeded. Please try again later.',
          NOT_FOUND: 'Analysis not found.',
        };
        const msg = (data.error && errorMessages[data.error]) || data.message || 'Analysis failed.';
        throw new Error(msg);
      }

      setCurrentAnalysis(data);
      setSelectedIndex(null);
      setError(null);
      setShowUrlModal(false);
      loadHistory();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Analysis failed.';
      setError(errorMessage);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleHistorySelect = (analysis: AnalysisData) => {
    setCurrentAnalysis(analysis);
    setSelectedIndex(null);
  };

  const locations = currentAnalysis?.locations || [];
  const selectedLocation = selectedIndex !== null ? locations[selectedIndex] : null;

  return (
    <div className="flex flex-col h-screen">
      {/* Header */}
      <Header />

      {/* Main content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left sidebar */}
        <LocationSidebar
          currentAnalysis={currentAnalysis}
          locations={locations}
          selectedIndex={selectedIndex}
          onSelect={setSelectedIndex}
          history={history}
          onHistorySelect={handleHistorySelect}
        />

        {/* Map container */}
        <div className="flex-1 flex items-center justify-center p-8 bg-gradient-to-br from-blue-50 via-white to-purple-50">
          <div className="w-full max-w-[900px] h-full max-h-[650px] rounded-[32px] overflow-hidden shadow-2xl border-3 border-white">
            <MapView
              locations={locations}
              selectedIndex={selectedIndex}
              onPinClick={setSelectedIndex}
            />
          </div>
        </div>

        {/* Right reviews panel */}
        <ReviewsPanel
          selectedLocation={selectedLocation}
          onAnalyzeClick={() => { setError(null); setShowUrlModal(true); }}
        />
      </div>

      {/* URL Modal */}
      <UrlModal
        isOpen={showUrlModal}
        onClose={() => { setShowUrlModal(false); setError(null); }}
        onSubmit={handleAnalyze}
        error={error}
        isProcessing={isProcessing}
      />
    </div>
  );
}
