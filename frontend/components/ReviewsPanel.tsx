"use client";

import { useEffect, useState } from "react";

interface Location {
  name: string;
  city?: string;
  formatted_address?: string;
  latitude?: number;
  longitude?: number;
  mapped: boolean;
}

interface ReviewsPanelProps {
  selectedLocation: Location | null;
  onAnalyzeClick: () => void;
  onImageAnalyzeClick?: () => void;
}

export default function ReviewsPanel({ selectedLocation, onAnalyzeClick, onImageAnalyzeClick }: ReviewsPanelProps) {
  const [reviews, setReviews] = useState<google.maps.places.PlaceResult | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!selectedLocation || !selectedLocation.latitude || !selectedLocation.longitude) {
      setReviews(null);
      return;
    }

    loadReviews(selectedLocation);
  }, [selectedLocation]);

  const loadReviews = async (location: Location) => {
    if (typeof window === 'undefined' || !window.google) return;

    setLoading(true);

    const placesService = new google.maps.places.PlacesService(
      document.createElement('div')
    );

    const request: google.maps.places.TextSearchRequest = {
      location: new google.maps.LatLng(location.latitude!, location.longitude!),
      radius: 50,
      query: location.name,
    };

    placesService.textSearch(request, (results, status) => {
      if (status === google.maps.places.PlacesServiceStatus.OK && results && results[0]) {
        const placeId = results[0].place_id;
        if (!placeId) {
          setLoading(false);
          return;
        }

        placesService.getDetails(
          { placeId, fields: ['name', 'rating', 'reviews', 'user_ratings_total'] },
          (place, detailStatus) => {
            if (detailStatus === google.maps.places.PlacesServiceStatus.OK && place) {
              setReviews(place);
            }
            setLoading(false);
          }
        );
      } else {
        setLoading(false);
      }
    });
  };

  return (
    <div className="w-[360px] min-w-[200px] max-w-[600px] bg-white border-l border-gray-300 flex flex-col shadow-lg">
      <div className="px-4 py-4 border-b border-gray-300 bg-gray-50">
        <h2 className="text-base font-semibold text-gray-800 mb-1">Google Reviews</h2>
        <div className="text-xs text-gray-600">Select a location to see reviews</div>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {!selectedLocation ? (
          <div className="no-reviews">
            <div className="icon">⭐</div>
            <div>Select a location on the map to view Google reviews</div>
          </div>
        ) : loading ? (
          <div className="status-msg">
            <div className="icon">⏳</div>
            Loading reviews...
          </div>
        ) : !reviews || !reviews.reviews || reviews.reviews.length === 0 ? (
          <div className="no-reviews">
            <div className="icon">📝</div>
            <div>No reviews available for this location</div>
          </div>
        ) : (
          <>
            {reviews.rating && (
              <div className="p-3 bg-gray-50 rounded-lg mb-4">
                <div className="text-2xl font-semibold text-gray-800 mb-1">
                  {reviews.rating.toFixed(1)} ⭐
                </div>
                <div className="text-xs text-gray-600">
                  {reviews.user_ratings_total || 0} reviews
                </div>
              </div>
            )}

            {reviews.reviews.slice(0, 5).map((review, index) => {
              const initial = review.author_name?.charAt(0).toUpperCase() || '?';
              const stars = Array.from({ length: 5 }, (_, i) => (
                <span key={i} className={i < (review.rating || 0) ? 'star' : 'star empty'}>
                  ★
                </span>
              ));

              return (
                <div key={index} className="review-item">
                  <div className="review-header">
                    <div className="review-avatar">{initial}</div>
                    <div className="flex-1">
                      <div className="review-author-name">{review.author_name || 'Anonymous'}</div>
                      <div className="review-date">{review.relative_time_description || ''}</div>
                    </div>
                  </div>
                  <div className="review-rating">{stars}</div>
                  <div className="review-text">{review.text || 'No review text'}</div>
                </div>
              );
            })}
          </>
        )}
      </div>

      <div className="px-4 py-4 border-t border-gray-200 flex flex-col gap-2">
        <button
          onClick={onAnalyzeClick}
          className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-[#010101] text-white rounded-lg text-sm font-semibold hover:bg-gray-800 transition"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V8.69a8.18 8.18 0 004.78 1.52V6.76a4.85 4.85 0 01-1.01-.07z" fill="white"/>
          </svg>
          Analyze TikTok Video
        </button>
        {onImageAnalyzeClick && (
          <button
            onClick={onImageAnalyzeClick}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-blue-600 text-white rounded-lg text-sm font-semibold hover:bg-blue-700 transition"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            Identify Location from Image
          </button>
        )}
      </div>
    </div>
  );
}
