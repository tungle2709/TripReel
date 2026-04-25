"use client";

interface Props {
  onClick: () => void;
  disabled?: boolean;
}

export default function FABButton({ onClick, disabled }: Props) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label="Add TikTok video"
      className="
        absolute bottom-8 right-8 z-20
        w-16 h-16 rounded-full
        bg-gradient-to-br from-blue-500 via-purple-500 to-pink-500
        shadow-lg hover:shadow-xl
        flex items-center justify-center
        text-white
        hover:scale-105 active:scale-95
        transition-all duration-200
        disabled:opacity-50 disabled:cursor-not-allowed
      "
    >
      <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
      </svg>
    </button>
  );
}
