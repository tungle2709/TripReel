"use client";

import { useEffect, useState } from "react";
import VoiceAssistant from "./VoiceAssistant";

interface Location {
  name: string;
  city?: string;
  formatted_address?: string;
  latitude?: number;
  longitude?: number;
  mapped: boolean;
  rating?: number;
  primary_type?: string;
  price_level?: string;
}

interface ReviewsPanelProps {
  selectedLocation: Location | null;
  onAnalyzeClick: () => void;
}

export default function ReviewsPanel({ selectedLocation, onAnalyzeClick }: ReviewsPanelProps) {
  const [placeDetails, setPlaceDetails] = useState<google.maps.places.PlaceResult | null>(null);
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedLocation?.latitude || !selectedLocation?.longitude) {
      setPlaceDetails(null);
      setPhotoUrls([]);
      return;
    }
    loadDetails(selectedLocation);
  }, [selectedLocation]);

  const loadDetails = (location: Location) => {
    if (typeof window === "undefined" || !window.google) return;

    setLoading(true);
    setPhotoUrls([]);

    const placesService = new google.maps.places.PlacesService(
      document.createElement("div")
    );

    placesService.textSearch(
      {
        location: new google.maps.LatLng(location.latitude!, location.longitude!),
        radius: 50,
        query: location.name,
      },
      (results, status) => {
        if (
          status === google.maps.places.PlacesServiceStatus.OK &&
          results?.[0]?.place_id
        ) {
          placesService.getDetails(
            {
              placeId: results[0].place_id!,
              fields: ["name", "rating", "reviews", "user_ratings_total", "photos"],
            },
            (place, detailStatus) => {
              if (
                detailStatus === google.maps.places.PlacesServiceStatus.OK &&
                place
              ) {
                setPlaceDetails(place);
                if (place.photos?.length) {
                  setPhotoUrls(
                    place.photos
                      .slice(0, 6)
                      .map((p) => p.getUrl({ maxWidth: 400, maxHeight: 300 }))
                  );
                }
              }
              setLoading(false);
            }
          );
        } else {
          setLoading(false);
        }
      }
    );
  };

  return (
    <div className="w-[360px] min-w-[200px] max-w-[600px] bg-white border-l border-gray-300 flex flex-col shadow-lg">
      {/* Header */}
      <div className="px-4 py-4 border-b border-gray-300 bg-gray-50">
        <h2 className="text-base font-semibold text-gray-800 mb-1">Google Reviews</h2>
        <div className="text-xs text-gray-600">Select a location to see reviews</div>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto">
        {!selectedLocation ? (
          <div className="no-reviews p-4">
            <div className="icon">⭐</div>
            <div>Select a location on the map to view Google reviews</div>
          </div>
        ) : loading ? (
          <div className="status-msg p-4">
            <div className="icon">⏳</div>
            Loading...
          </div>
        ) : (
          <>
            {/* ── Photo strip ── */}
            {photoUrls.length > 0 && (
              <div className="p-3 border-b border-gray-100">
                {/* Main photo */}
                <div
                  className="w-full h-44 rounded-lg overflow-hidden mb-2 cursor-pointer bg-gray-100"
                  onClick={() => setSelectedPhoto(photoUrls[0])}
                >
                  <img
                    src={photoUrls[0]}
                    alt={selectedLocation.name}
                    className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                  />
                </div>

                {/* Thumbnail row */}
                {photoUrls.length > 1 && (
                  <div className="flex gap-1.5">
                    {photoUrls.slice(1).map((url, i) => (
                      <div
                        key={i}
                        className="flex-1 h-14 rounded-md overflow-hidden cursor-pointer bg-gray-100"
                        onClick={() => setSelectedPhoto(url)}
                      >
                        <img
                          src={url}
                          alt={`${selectedLocation.name} photo ${i + 2}`}
                          className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ── Rating summary ── */}
            {placeDetails?.rating && (
              <div className="px-4 py-3 border-b border-gray-100 flex items-center gap-3">
                <div className="text-3xl font-bold text-gray-800">
                  {placeDetails.rating.toFixed(1)}
                </div>
                <div>
                  <div className="flex gap-0.5">
                    {Array.from({ length: 5 }, (_, i) => (
                      <span
                        key={i}
                        className={`text-base ${
                          i < Math.round(placeDetails.rating!)
                            ? "text-yellow-400"
                            : "text-gray-200"
                        }`}
                      >
                        ★
                      </span>
                    ))}
                  </div>
                  <div className="text-xs text-gray-500 mt-0.5">
                    {placeDetails.user_ratings_total?.toLocaleString() || 0} reviews
                  </div>
                </div>
              </div>
            )}

            {/* ── Reviews ── */}
            <div className="p-4">
              {!placeDetails?.reviews || placeDetails.reviews.length === 0 ? (
                <div className="no-reviews">
                  <div className="icon">📝</div>
                  <div>No reviews available for this location</div>
                </div>
              ) : (
                placeDetails.reviews.slice(0, 5).map((review, index) => (
                  <div key={index} className="review-item">
                    <div className="review-header">
                      {review.profile_photo_url ? (
                        <img
                          src={review.profile_photo_url}
                          alt={review.author_name || ""}
                          className="w-8 h-8 rounded-full object-cover flex-shrink-0"
                        />
                      ) : (
                        <div className="review-avatar">
                          {review.author_name?.charAt(0).toUpperCase() || "?"}
                        </div>
                      )}
                      <div className="flex-1">
                        <div className="review-author-name">
                          {review.author_name || "Anonymous"}
                        </div>
                        <div className="review-date">
                          {review.relative_time_description || ""}
                        </div>
                      </div>
                    </div>
                    <div className="review-rating">
                      {Array.from({ length: 5 }, (_, i) => (
                        <span
                          key={i}
                          className={i < (review.rating || 0) ? "star" : "star empty"}
                        >
                          ★
                        </span>
                      ))}
                    </div>
                    <div className="review-text">{review.text || "No review text"}</div>
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </div>

      {/* Voice Assistant */}
      <VoiceAssistant selectedLocation={selectedLocation} />

      {/* Analyze button */}
      <div className="px-4 py-4 border-t border-gray-200">
        <button
          onClick={onAnalyzeClick}
          className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-[#010101] text-white rounded-lg text-sm font-semibold hover:bg-gray-800 transition"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none">
            <path
              d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V8.69a8.18 8.18 0 004.78 1.52V6.76a4.85 4.85 0 01-1.01-.07z"
              fill="white"
            />
          </svg>
          Analyze TikTok Video
        </button>
      </div>

      {/* ── Lightbox ── */}
      {selectedPhoto && (
        <div
          className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4"
          onClick={() => setSelectedPhoto(null)}
        >
          <div
            className="relative max-w-3xl w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={selectedPhoto}
              alt="Place photo"
              className="w-full max-h-[80vh] object-contain rounded-xl shadow-2xl"
            />
            <button
              onClick={() => setSelectedPhoto(null)}
              className="absolute top-3 right-3 bg-black/50 text-white rounded-full w-8 h-8 flex items-center justify-center hover:bg-black/70 transition"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>

            {/* Dot navigation */}
            {photoUrls.length > 1 && (
              <div className="flex justify-center gap-2 mt-3">
                {photoUrls.map((url, i) => (
                  <button
                    key={i}
                    onClick={() => setSelectedPhoto(url)}
                    className={`w-2 h-2 rounded-full transition-all ${
                      selectedPhoto === url ? "bg-white scale-125" : "bg-white/40"
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
