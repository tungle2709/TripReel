"use client";

import dynamic from "next/dynamic";
import { useLocations } from "@/hooks/useLocations";
import { useAppStore } from "@/lib/store";
import { submitUrl } from "@/lib/utils";
import LocationSidebar from "@/components/LocationSidebar";
import FABButton from "@/components/FABButton";
import UrlModal from "@/components/UrlModal";

// Lazy-load the map to avoid SSR issues with Google Maps
const MapView = dynamic(() => import("@/components/MapView"), { ssr: false });

export default function HomePage() {
  const locations = useLocations();
  const {
    selectedId,
    selectLocation,
    isModalOpen,
    isProcessing,
    error,
    openModal,
    closeModal,
    setProcessing,
    setError,
  } = useAppStore();

  const handleSubmit = async (url: string) => {
    setProcessing(true);
    setError(null);
    const result = await submitUrl(url);
    setProcessing(false);
    if (result.ok) {
      closeModal();
    } else {
      setError(result.error ?? "Something went wrong");
    }
  };

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-dark-900">
      {/* Full-screen map */}
      <div className="absolute inset-0">
        <MapView
          locations={locations}
          selectedId={selectedId}
          onPinClick={selectLocation}
        />
      </div>

      {/* Left sidebar */}
      <LocationSidebar
        locations={locations}
        selectedId={selectedId}
        onSelect={selectLocation}
      />

      {/* FAB — bottom right */}
      <FABButton onClick={openModal} disabled={isProcessing} />

      {/* URL input modal */}
      <UrlModal
        isOpen={isModalOpen}
        onClose={closeModal}
        onSubmit={handleSubmit}
        error={error}
        isProcessing={isProcessing}
      />
    </main>
  );
}
