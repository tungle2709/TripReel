"use client";

import { useEffect, useCallback, useRef } from "react";
import { useConversation } from "@elevenlabs/react";

interface Location {
  name: string;
  city?: string;
  formatted_address?: string;
  rating?: number;
  primary_type?: string;
  price_level?: string;
}

interface VoiceAssistantProps {
  selectedLocation: Location | null;
}

const AGENT_ID = process.env.NEXT_PUBLIC_ELEVENLABS_AGENT_ID || "";

function formatLocationContext(loc: Location): string {
  const parts = [
    `Location name: ${loc.name}`,
    loc.city ? `City: ${loc.city}` : null,
    loc.formatted_address ? `Address: ${loc.formatted_address}` : null,
    loc.rating ? `Rating: ${loc.rating}/5 stars` : null,
    loc.primary_type ? `Type: ${loc.primary_type.replace(/_/g, " ")}` : null,
    loc.price_level ? `Price level: ${loc.price_level.replace("PRICE_LEVEL_", "").toLowerCase()}` : null,
  ].filter(Boolean);
  return parts.join(". ");
}

export default function VoiceAssistant({ selectedLocation }: VoiceAssistantProps) {
  const prevLocationRef = useRef<string | null>(null);

  const conversation = useConversation({
    onConnect: () => console.log("[ElevenLabs] Connected"),
    onDisconnect: () => console.log("[ElevenLabs] Disconnected"),
    onError: (msg) => console.error("[ElevenLabs] Error:", msg),
  });

  const { status, isSpeaking } = conversation;
  const isConnected = status === "connected";
  const isConnecting = status === "connecting";

  // When location changes while connected, push context update
  useEffect(() => {
    if (!selectedLocation || !isConnected) return;
    const key = selectedLocation.name;
    if (prevLocationRef.current === key) return;
    prevLocationRef.current = key;

    const ctx = formatLocationContext(selectedLocation);
    conversation.sendContextualUpdate(
      `The user has now selected a new location. Here are the details: ${ctx}. ` +
      `Please greet them and give a brief, engaging introduction to this place.`
    );
  }, [selectedLocation, isConnected, conversation]);

  const handleStart = useCallback(async () => {
    try {
      await conversation.startSession({ agentId: AGENT_ID });

      // Inject location context right after connecting
      if (selectedLocation) {
        prevLocationRef.current = selectedLocation.name;
        const ctx = formatLocationContext(selectedLocation);
        // Small delay to let the agent initialise
        setTimeout(() => {
          conversation.sendContextualUpdate(
            `The user has selected this location: ${ctx}. ` +
            `Please greet them warmly and give an engaging introduction to this place.`
          );
        }, 1500);
      }
    } catch (err) {
      console.error("Failed to start session:", err);
    }
  }, [conversation, selectedLocation]);

  const handleStop = useCallback(async () => {
    await conversation.endSession();
    prevLocationRef.current = null;
  }, [conversation]);

  // Determine visual state
  const isIdle = status === "disconnected";

  return (
    <div className="border-t border-gray-200">
      {/* Section header */}
      <div className="px-4 pt-3 pb-2 flex items-center gap-2">
        <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
            d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
        </svg>
        <span className="text-sm font-semibold text-gray-800">AI Voice Guide</span>
      </div>

      {/* Main interactive area */}
      <div className="px-4 pb-4">
        {isIdle ? (
          /* ── IDLE: big start button ── */
          <button
            onClick={handleStart}
            disabled={!selectedLocation}
            className="w-full flex items-center justify-center gap-2.5 py-3 rounded-lg
              bg-[#010101] text-white text-sm font-semibold
              hover:bg-gray-800 active:scale-[0.98] transition-all duration-150
              disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
            </svg>
            {selectedLocation ? `Talk about ${selectedLocation.name}` : "Select a location first"}
          </button>
        ) : isConnecting ? (
          /* ── CONNECTING ── */
          <div className="w-full flex items-center justify-center gap-2.5 py-3 rounded-lg
            bg-gray-100 text-gray-500 text-sm font-medium">
            <div className="w-4 h-4 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
            Connecting...
          </div>
        ) : (
          /* ── CONNECTED: live voice UI ── */
          <div className="flex flex-col gap-3">
            {/* Visualiser orb */}
            <div className="flex flex-col items-center gap-2 py-3">
              {/* Animated orb */}
              <div className="relative flex items-center justify-center">
                {/* Outer pulse rings — only when speaking */}
                {isSpeaking && (
                  <>
                    <span className="absolute w-16 h-16 rounded-full bg-gray-200 animate-ping opacity-40" />
                    <span className="absolute w-12 h-12 rounded-full bg-gray-300 animate-ping opacity-30"
                      style={{ animationDelay: "150ms" }} />
                  </>
                )}
                {/* Core orb */}
                <div className={`relative w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300
                  ${isSpeaking
                    ? "bg-[#010101] scale-110"
                    : "bg-gray-200"
                  }`}>
                  <svg
                    className={`w-5 h-5 transition-colors duration-300 ${isSpeaking ? "text-white" : "text-gray-500"}`}
                    fill="none" stroke="currentColor" viewBox="0 0 24 24"
                  >
                    {isSpeaking ? (
                      /* Speaker wave */
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                        d="M15.536 8.464a5 5 0 010 7.072M17.95 6.05a8 8 0 010 11.9M6.5 8.5L10 5v14l-3.5-3.5H3a1 1 0 01-1-1v-5a1 1 0 011-1h3.5z" />
                    ) : (
                      /* Mic — listening */
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                        d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                    )}
                  </svg>
                </div>
              </div>

              {/* Status label */}
              <p className="text-xs text-gray-500 font-medium">
                {isSpeaking ? "AI is speaking…" : "Listening — speak now"}
              </p>

              {/* Live waveform bars */}
              <div className="flex items-end gap-0.5 h-5">
                {Array.from({ length: 12 }).map((_, i) => (
                  <div
                    key={i}
                    className={`w-1 rounded-full transition-all duration-100 ${
                      isSpeaking ? "bg-[#010101]" : "bg-gray-300"
                    }`}
                    style={{
                      height: isSpeaking
                        ? `${Math.max(4, Math.sin((Date.now() / 120 + i * 0.8)) * 10 + 12)}px`
                        : "4px",
                      animationDelay: `${i * 60}ms`,
                    }}
                  />
                ))}
              </div>
            </div>

            {/* End call button */}
            <button
              onClick={handleStop}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg
                border border-gray-200 text-gray-600 text-sm font-medium
                hover:bg-gray-50 hover:border-gray-300 active:scale-[0.98] transition-all"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12" />
              </svg>
              End conversation
            </button>
          </div>
        )}

        {/* Hint text */}
        {isIdle && selectedLocation && (
          <p className="text-xs text-gray-400 text-center mt-2">
            Tap to start a live voice conversation about this place
          </p>
        )}
      </div>
    </div>
  );
}
