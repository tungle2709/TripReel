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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white rounded-3xl p-8 w-full max-w-md mx-4 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-gray-900 font-semibold text-xl">Add TikTok Video</h2>
            <p className="text-gray-600 text-sm mt-1">Paste a travel video URL to discover locations</p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors p-1 rounded-full hover:bg-gray-100"
            aria-label="Close"
          >
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="tiktok-url" className="block text-sm font-medium text-gray-700 mb-2">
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
                w-full bg-gray-50 border border-gray-300 rounded-xl px-4 py-3
                text-sm text-gray-900 placeholder-gray-400
                focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20
                transition-all
              "
            />
            {url && !isValid && (
              <p className="text-sm text-red-500 mt-2 flex items-center gap-1">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Please enter a valid TikTok URL
              </p>
            )}
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3">
              <p className="text-sm text-red-600">{error}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={!isValid || isProcessing}
            className="
              w-full py-3 rounded-xl font-semibold text-base
              bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500
              text-white
              hover:shadow-lg active:scale-[0.98]
              disabled:opacity-50 disabled:cursor-not-allowed
              transition-all flex items-center justify-center gap-2
            "
          >
            {isProcessing ? (
              <>
                <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                </svg>
                Extracting locations...
              </>
            ) : (
              "Extract Locations"
            )}
          </button>
        </form>

        {/* TikTok branding hint */}
        <p className="text-center text-sm text-gray-500 mt-5">
          Works with any public TikTok travel video
        </p>
      </div>
    </div>
  );
}
