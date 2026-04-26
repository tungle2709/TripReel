"use client";

import { useState, useEffect, useCallback } from "react";
import MapView from "@/components/MapView";
import LocationSidebar from "@/components/LocationSidebar";
import ReviewsPanel from "@/components/ReviewsPanel";
import Header from "@/components/Header";
import UrlModal from "@/components/UrlModal";
import ImageAnalyzeModal from "@/components/ImageAnalyzeModal";
import TravelPlannerPanel, { TravelPlanData } from "@/components/TravelPlannerPanel";
import TravelPlannerScreen from "@/components/TravelPlannerScreen";

interface Location {
  source?: string;
  source_analysis_id?: string;
  place_id?: string;
  name: string;
  city?: string;
  formatted_address?: string;
  latitude?: number;
  longitude?: number;
  mapped: boolean;
  types?: string[];
  primary_type?: string;
  price_level?: string;
  rating?: number;
  priority?: boolean;
}

interface AnalysisData {
  success: boolean;
  _id?: string;
  source_type?: string;
  source_key?: string;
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

async function readApiJson<T>(response: Response): Promise<T> {
  const raw = await response.text();

  try {
    return JSON.parse(raw) as T;
  } catch {
    const isHtml = raw.trim().startsWith('<');
    throw new Error(
      isHtml
        ? 'Backend returned an HTML page instead of JSON. Make sure the backend on port 3000 is running the latest code.'
        : 'Backend returned invalid JSON.'
    );
  }
}

export default function HomePage() {
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentAnalysis, setCurrentAnalysis] = useState<AnalysisData | null>(null);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [history, setHistory] = useState<AnalysisData[]>([]);
  const [activeTab, setActiveTab] = useState<'locations' | 'history' | 'planner'>('locations');
  const [activeTravelPlan, setActiveTravelPlan] = useState<TravelPlanData | null>(null);
  const [selectedPlanStop, setSelectedPlanStop] = useState<{ dayIndex: number; stopIndex: number } | null>(null);
  const [selectedPlanDayIndex, setSelectedPlanDayIndex] = useState<number | null>(null);
  const [showPlannerScreen, setShowPlannerScreen] = useState(false);
  const [showUrlModal, setShowUrlModal] = useState(false);
  const [showImageModal, setShowImageModal] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [isImageProcessing, setIsImageProcessing] = useState(false);

  useEffect(() => {
    loadHistory();
  }, []);

  const loadHistory = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/analyses`);
      const data = await res.json();
      setHistory(data.analyses || []);
    } catch {
      // Backend not running
    }
  };

  const handleAnalyze = async (url: string) => {
    setIsProcessing(true);
    setError(null);

    try {
      const res = await fetch(`${API_BASE_URL}/analyze-video`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tiktok_url: url }),
      });

      const data: AnalysisData = await readApiJson<AnalysisData>(res);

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
      setActiveTravelPlan(null);
      setSelectedPlanStop(null);
      setSelectedPlanDayIndex(null);
      setShowPlannerScreen(false);
      setActiveTab('locations');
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
    setActiveTravelPlan(null);
    setSelectedPlanStop(null);
    setSelectedPlanDayIndex(null);
    setShowPlannerScreen(false);
  };

  const handleAnalyzeImage = async (imageBase64: string, mimeType: string) => {
    setIsImageProcessing(true);
    setImageError(null);

    try {
      const res = await fetch(`${API_BASE_URL}/analyze-image`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image_base64: imageBase64, mime_type: mimeType }),
      });

      const data: AnalysisData = await readApiJson<AnalysisData>(res);

      if (!data.success) {
        const errorMessages: Record<string, string> = {
          NO_LANDMARK_DETECTED: 'No recognizable landmark was detected in this image.',
          LOW_CONFIDENCE_LANDMARK: 'The landmark match was too uncertain to map.',
          NO_LANDMARK_LOCATION: 'The image was recognized, but no map coordinates were returned.',
          UNSUPPORTED_IMAGE_TYPE: 'Please upload a JPG, PNG, or WEBP image.',
          IMAGE_TOO_LARGE: 'The selected image is too large.',
          GOOGLE_MAPS_KEY_MISSING: 'Google Maps is not configured on the backend.',
          VISION_AUTH_ERROR: 'Cloud Vision authentication is not configured on the backend.',
        };
        const msg = (data.error && errorMessages[data.error]) || data.message || 'Image analysis failed.';
        throw new Error(msg);
      }

      setCurrentAnalysis(data);
      setSelectedIndex(null);
      setActiveTravelPlan(null);
      setSelectedPlanStop(null);
      setSelectedPlanDayIndex(null);
      setShowPlannerScreen(false);
      setActiveTab('locations');
      setShowImageModal(false);
      setImageError(null);
      loadHistory();
    } catch (err) {
      setImageError(err instanceof Error ? err.message : 'Image analysis failed.');
    } finally {
      setIsImageProcessing(false);
    }
  };

  const handlePlanStopClick = useCallback((dayIndex: number, stopIndex: number) => {
    setSelectedPlanDayIndex(dayIndex);
    setSelectedPlanStop({ dayIndex, stopIndex });
  }, []);

  const handlePlanDaySelect = useCallback((dayIndex: number) => {
    setSelectedPlanDayIndex((current) => {
      const next = current === dayIndex ? null : dayIndex;
      if (next !== current) {
        setSelectedPlanStop(null);
      }
      return next;
    });
  }, []);

  const handleTabChange = (tab: 'locations' | 'history' | 'planner') => {
    setActiveTab(tab);
    if (tab === 'planner' && !activeTravelPlan) {
      setShowPlannerScreen(true);
    }
  };

  const locations = currentAnalysis?.locations || [];
  const selectedLocation = selectedIndex !== null ? locations[selectedIndex] : null;
  const isPlannerActive = activeTab === 'planner';

  return (
    <div className="flex flex-col h-screen">
      {/* Header */}
      <Header />

      {/* Main content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left sidebar */}
        <LocationSidebar
          activeTab={activeTab}
          onTabChange={handleTabChange}
          currentAnalysis={currentAnalysis}
          locations={locations}
          selectedIndex={selectedIndex}
          onSelect={setSelectedIndex}
          history={history}
          onHistorySelect={handleHistorySelect}
          plannerContent={
            <TravelPlannerPanel
              apiBaseUrl={API_BASE_URL}
              activePlan={activeTravelPlan}
              selectedPlanDayIndex={selectedPlanDayIndex}
              onOpenPlanner={() => {
                setActiveTab('planner');
                setShowPlannerScreen(true);
              }}
              onPlanGenerated={(plan) => {
                setActiveTravelPlan(plan);
                setSelectedPlanStop(null);
                setSelectedPlanDayIndex(null);
                setActiveTab('planner');
                setShowPlannerScreen(false);
              }}
              onPlanDaySelect={handlePlanDaySelect}
              onPlanStopSelect={handlePlanStopClick}
            />
          }
        />

        {/* Map container */}
        <div className={`flex-1 flex items-center justify-center bg-gradient-to-br from-blue-50 via-white to-purple-50 ${isPlannerActive ? 'p-5' : 'p-8'}`}>
          <div className={`w-full h-full overflow-hidden shadow-2xl border-3 border-white ${isPlannerActive ? 'max-w-none max-h-none rounded-2xl' : 'max-w-[900px] max-h-[650px] rounded-[32px]'}`}>
            {isPlannerActive && showPlannerScreen ? (
              <TravelPlannerScreen
                apiBaseUrl={API_BASE_URL}
                currentAnalysis={currentAnalysis}
                locations={locations}
                history={history}
                initialPlan={activeTravelPlan}
                onCancel={() => setShowPlannerScreen(false)}
                onPlanGenerated={(plan) => {
                  setActiveTravelPlan(plan);
                  setSelectedPlanStop(null);
                  setSelectedPlanDayIndex(null);
                  setActiveTab('planner');
                  setShowPlannerScreen(false);
                }}
              />
            ) : (
              <MapView
                locations={locations}
                selectedIndex={selectedIndex}
                onPinClick={setSelectedIndex}
                travelPlan={isPlannerActive ? activeTravelPlan : null}
                selectedPlanDayIndex={selectedPlanDayIndex}
                selectedPlanStop={selectedPlanStop}
                onPlanStopClick={handlePlanStopClick}
              />
            )}
          </div>
        </div>

        {/* Right reviews panel */}
        {!isPlannerActive && (
          <ReviewsPanel
            selectedLocation={selectedLocation}
            onAnalyzeClick={() => {
              setError(null);
              setShowUrlModal(true);
            }}
            onImageAnalyzeClick={() => {
              setImageError(null);
              setShowImageModal(true);
            }}
          />
        )}
      </div>

      <UrlModal
        isOpen={showUrlModal}
        onClose={() => {
          setShowUrlModal(false);
          setError(null);
        }}
        onSubmit={handleAnalyze}
        error={error}
        isProcessing={isProcessing}
      />

      <ImageAnalyzeModal
        isOpen={showImageModal}
        onClose={() => {
          setShowImageModal(false);
          setImageError(null);
        }}
        onSubmit={handleAnalyzeImage}
        error={imageError}
        isProcessing={isImageProcessing}
      />
    </div>
  );
}
