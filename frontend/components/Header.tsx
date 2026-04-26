"use client";

import { useState } from "react";

interface HeaderProps {
  onAnalyze: (url: string) => void;
  isProcessing: boolean;
  error: string | null;
  onImageAnalyzeClick?: () => void;
}

export default function Header({ onAnalyze, isProcessing, error, onImageAnalyzeClick }: HeaderProps) {
  const [url, setUrl] = useState("");

  const handleSubmit = () => {
    if (url.trim()) {
      onAnalyze(url.trim());
      setUrl("");
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSubmit();
    }
  };

  return (
    <div className="bg-white shadow-md px-6 py-3.5 z-50">
      <div className="flex items-center gap-3 mb-2.5">
        {/* TikTok Icon */}
        <svg className="w-7 h-7" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V8.69a8.18 8.18 0 004.78 1.52V6.76a4.85 4.85 0 01-1.01-.07z" fill="#010101"/>
        </svg>
        <h1 className="text-xl font-semibold text-gray-800">TikTok Travel Video Analyzer</h1>
      </div>
      
      <div className="flex gap-2.5">
        <input
          type="text"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyPress={handleKeyPress}
          placeholder="Paste a TikTok URL to analyze travel locations..."
          className={`flex-1 px-3.5 py-2.5 border rounded text-sm outline-none transition ${
            error ? 'border-red-500' : 'border-gray-300 focus:border-blue-500'
          }`}
          disabled={isProcessing}
        />
        {onImageAnalyzeClick && (
          <button
            onClick={onImageAnalyzeClick}
            disabled={isProcessing}
            title="Identify location from image"
            className="px-3.5 py-2.5 border border-gray-300 rounded text-gray-600 hover:bg-gray-50 hover:border-blue-400 disabled:opacity-50 transition"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </button>
        )}
        <button
          onClick={handleSubmit}
          disabled={isProcessing || !url.trim()}
          className="px-5 py-2.5 bg-blue-600 text-white rounded text-sm font-semibold hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition whitespace-nowrap"
        >
          {isProcessing ? (
            <>
              <span className="spinner" />
              Analyzing...
            </>
          ) : (
            'Analyze'
          )}
        </button>
      </div>
      
      {error && (
        <div className="mt-3 bg-red-50 text-red-600 px-3.5 py-2.5 rounded text-sm">
          {error}
        </div>
      )}
    </div>
  );
}
