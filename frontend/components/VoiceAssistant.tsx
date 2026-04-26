"use client";

import { useState, useRef, useEffect } from "react";
import {
  textToSpeech,
  generateLocationResponse,
  generateLocationNarration,
  playAudio,
  isElevenLabsConfigured,
} from "@/utils/elevenlabs";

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

export default function VoiceAssistant({ selectedLocation }: VoiceAssistantProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [userInput, setUserInput] = useState("");
  const [conversation, setConversation] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([]);
  const [error, setError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Check if ElevenLabs is configured
  const isConfigured = isElevenLabsConfigured();

  useEffect(() => {
    // Reset conversation when location changes
    if (selectedLocation) {
      setConversation([]);
      setError(null);
    }
  }, [selectedLocation]);

  const handleSpeak = async (text: string, addToConversation: boolean = true) => {
    if (!isConfigured) {
      setError('ElevenLabs API key not configured. Please add your API key to .env.local');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const audioBlob = await textToSpeech({ text });

      if (!audioBlob) {
        throw new Error('Failed to generate speech');
      }

      if (addToConversation) {
        setConversation(prev => [...prev, { role: 'assistant', content: text }]);
      }

      setIsPlaying(true);
      await playAudio(audioBlob);
      setIsPlaying(false);
    } catch (err) {
      console.error('Speech error:', err);
      setError('Failed to generate speech. Please try again.');
      setIsPlaying(false);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAskQuestion = async () => {
    if (!userInput.trim() || !selectedLocation) return;

    const question = userInput.trim();
    setUserInput("");

    // Add user message to conversation
    setConversation(prev => [...prev, { role: 'user', content: question }]);

    // Generate response
    const response = generateLocationResponse(question, selectedLocation);

    // Speak the response
    await handleSpeak(response);
  };

  const handleIntroduce = async () => {
    if (!selectedLocation) return;

    const narration = generateLocationNarration(selectedLocation);
    await handleSpeak(narration, false);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleAskQuestion();
    }
  };

  if (!selectedLocation) {
    return null;
  }

  return (
    <>
      {/* Voice Assistant Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="fixed bottom-6 right-6 bg-gradient-to-r from-purple-600 to-blue-600 text-white 
          p-4 rounded-full shadow-2xl hover:shadow-3xl hover:scale-110 transition-all duration-300 z-50"
        title="Voice Assistant"
      >
        <svg
          className="w-6 h-6"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z"
          />
        </svg>
      </button>

      {/* Voice Assistant Panel */}
      {isOpen && (
        <div className="fixed bottom-24 right-6 w-96 bg-white rounded-2xl shadow-2xl z-50 overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-r from-purple-600 to-blue-600 text-white p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={`w-3 h-3 rounded-full ${isPlaying ? 'bg-green-400 animate-pulse' : 'bg-white/50'}`} />
                <div>
                  <h3 className="font-semibold">Voice Assistant</h3>
                  <p className="text-xs text-white/80">Ask me about {selectedLocation.name}</p>
                </div>
              </div>
              <button
                onClick={() => setIsOpen(false)}
                className="text-white/80 hover:text-white transition"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>

          {/* Configuration Warning */}
          {!isConfigured && (
            <div className="bg-yellow-50 border-l-4 border-yellow-400 p-3 text-sm">
              <p className="text-yellow-800">
                <strong>Setup Required:</strong> Add your ElevenLabs API key to use voice features.
              </p>
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div className="bg-red-50 border-l-4 border-red-400 p-3 text-sm">
              <p className="text-red-800">{error}</p>
            </div>
          )}

          {/* Quick Actions */}
          <div className="p-4 border-b">
            <button
              onClick={handleIntroduce}
              disabled={isLoading || isPlaying || !isConfigured}
              className="w-full bg-gradient-to-r from-purple-500 to-blue-500 text-white py-2.5 px-4 
                rounded-lg font-medium hover:from-purple-600 hover:to-blue-600 transition-all
                disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Generating...
                </>
              ) : isPlaying ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Speaking...
                </>
              ) : (
                <>
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                  </svg>
                  Tell me about this place
                </>
              )}
            </button>
          </div>

          {/* Conversation */}
          <div className="h-64 overflow-y-auto p-4 space-y-3 bg-gray-50">
            {conversation.length === 0 ? (
              <div className="text-center text-gray-500 py-8">
                <svg className="w-12 h-12 mx-auto mb-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
                <p className="text-sm">Ask me anything about this location!</p>
                <p className="text-xs mt-2 text-gray-400">
                  Try: "Where is it?", "What's the rating?", "Tell me more"
                </p>
              </div>
            ) : (
              conversation.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[80%] rounded-2xl px-4 py-2.5 ${
                      msg.role === 'user'
                        ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white'
                        : 'bg-white text-gray-800 shadow-sm'
                    }`}
                  >
                    <p className="text-sm">{msg.content}</p>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Input */}
          <div className="p-4 border-t bg-white">
            <div className="flex gap-2">
              <input
                type="text"
                value={userInput}
                onChange={(e) => setUserInput(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="Ask about this place..."
                disabled={isLoading || isPlaying || !isConfigured}
                className="flex-1 px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none 
                  focus:ring-2 focus:ring-purple-500 focus:border-transparent text-sm
                  disabled:bg-gray-100 disabled:cursor-not-allowed"
              />
              <button
                onClick={handleAskQuestion}
                disabled={!userInput.trim() || isLoading || isPlaying || !isConfigured}
                className="bg-gradient-to-r from-purple-600 to-blue-600 text-white px-4 py-2.5 
                  rounded-lg hover:from-purple-700 hover:to-blue-700 transition-all
                  disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
