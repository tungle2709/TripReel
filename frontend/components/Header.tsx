"use client";

export default function Header() {
  return (
    <div className="bg-gradient-to-r from-[#0f0f0f] to-[#1a1a2e] px-6 py-4 z-50 flex items-center gap-3 shadow-lg">
      {/* TikTok Icon */}
      <div className="bg-white/10 rounded-lg p-1.5">
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V8.69a8.18 8.18 0 004.78 1.52V6.76a4.85 4.85 0 01-1.01-.07z" fill="white"/>
        </svg>
      </div>
      <div>
        <h1 className="text-white text-base font-semibold leading-tight tracking-wide">TikTok Travel Analyzer</h1>
        <p className="text-white/40 text-xs">Discover locations from travel videos</p>
      </div>
    </div>
  );
}
