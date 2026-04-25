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
        w-14 h-14 rounded-full
        bg-gradient-to-br from-neon-pink to-neon-purple
        shadow-[0_0_24px_rgba(224,64,251,0.5)]
        flex items-center justify-center
        text-white text-2xl font-light
        hover:scale-110 active:scale-95
        transition-transform duration-150
        disabled:opacity-50 disabled:cursor-not-allowed
      "
    >
      <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
      </svg>
    </button>
  );
}
