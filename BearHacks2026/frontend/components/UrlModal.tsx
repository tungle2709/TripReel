"use client";

import { useState, useEffect, useRef } from "react";
import { validateTikTokUrl } from "@/lib/utils";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (url: string) => Promise<void>;
  error: string | null;
  isProcessing: boolean;
}

export default function UrlModal({ isOpen, onClose, onSubmit, error, isProcessing }: Props) {
  const [url, setUrl] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const isValid = validateTikTokUrl(url);

  useEffect(() => {
    if (isOpen) {
      setUrl("");
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid || isProcessing) return;
    await onSubmit(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-dark-800 border border-dark-600 rounded-2xl p-6 w-full max-w-md mx-4 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-white font-semibold text-base">Add TikTok Video</h2>
            <p className="text-gray-400 text-xs mt-0.5">Paste a TikTok travel video URL to extract locations</p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-white transition-colors p-1"
            aria-label="Close"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="tiktok-url" className="block text-xs text-gray-400 mb-1.5">
              TikTok URL
            </label>
            <input
              ref={inputRef}
              id="tiktok-url"
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://www.tiktok.com/@user/video/..."
              className="
                w-full bg-dark-700 border border-dark-600 rounded-lg px-3 py-2.5
                text-sm text-white placeholder-gray-600
                focus:outline-none focus:border-neon-cyan focus:ring-1 focus:ring-neon-cyan/30
                transition-colors
              "
            />
            {url && !isValid && (
              <p className="text-xs text-red-400 mt-1.5">Please enter a valid TikTok URL</p>
            )}
          </div>

          {error && (
            <div className="bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
              <p className="text-xs text-red-400">{error}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={!isValid || isProcessing}
            className="
              w-full py-2.5 rounded-lg font-medium text-sm
              bg-gradient-to-r from-neon-pink to-neon-purple
              text-white
              hover:opacity-90 active:opacity-80
              disabled:opacity-40 disabled:cursor-not-allowed
              transition-opacity flex items-center justify-center gap-2
            "
          >
            {isProcessing ? (
              <>
                <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                </svg>
                Extracting...
              </>
            ) : (
              "Extract Locations"
            )}
          </button>
        </form>

        {/* TikTok branding hint */}
        <p className="text-center text-xs text-gray-600 mt-4">
          Works with any public TikTok travel video
        </p>
      </div>
    </div>
  );
}
