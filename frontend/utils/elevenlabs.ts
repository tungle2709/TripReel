/**
 * ElevenLabs Voice AI Integration
 * Provides text-to-speech and conversational AI for location information
 */

const ELEVENLABS_API_KEY = process.env.NEXT_PUBLIC_ELEVENLABS_API_KEY;
const ELEVENLABS_VOICE_ID = process.env.NEXT_PUBLIC_ELEVENLABS_VOICE_ID || 'SAz9YHcvj6GT2YYXdXww'; // River - Relaxed, Neutral, Informative

export interface VoiceOptions {
  text: string;
  voiceId?: string;
  stability?: number;
  similarityBoost?: number;
}

export interface ConversationMessage {
  role: 'user' | 'assistant';
  content: string;
}

/**
 * Generate speech from text using ElevenLabs API
 */
export async function textToSpeech(options: VoiceOptions): Promise<Blob> {
  if (!ELEVENLABS_API_KEY) {
    throw new Error('ElevenLabs API key not configured. Add NEXT_PUBLIC_ELEVENLABS_API_KEY to .env.local');
  }

  const {
    text,
    voiceId = ELEVENLABS_VOICE_ID,
    stability = 0.5,
    similarityBoost = 0.75,
  } = options;

  const response = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
    {
      method: 'POST',
      headers: {
        'Accept': 'audio/mpeg',
        'Content-Type': 'application/json',
        'xi-api-key': ELEVENLABS_API_KEY,
      },
      body: JSON.stringify({
        text,
        model_id: 'eleven_multilingual_v2',
        voice_settings: {
          stability,
          similarity_boost: similarityBoost,
        },
      }),
    }
  );

  if (!response.ok) {
    const errorBody = await response.text();
    console.error('ElevenLabs API error body:', errorBody);
    throw new Error(`ElevenLabs API error ${response.status}: ${errorBody}`);
  }

  return await response.blob();
}

/**
 * Generate location information text for voice narration
 */
export function generateLocationNarration(location: {
  name: string;
  city?: string;
  formatted_address?: string;
  rating?: number;
  primary_type?: string;
}): string {
  const parts: string[] = [];

  // Introduction
  parts.push(`Let me tell you about ${location.name}.`);

  // Location details
  if (location.city) {
    parts.push(`It's located in ${location.city}.`);
  } else if (location.formatted_address) {
    parts.push(`You can find it at ${location.formatted_address}.`);
  }

  // Type of place
  if (location.primary_type) {
    const typeDescription = formatPlaceType(location.primary_type);
    parts.push(`This is ${typeDescription}.`);
  }

  // Rating
  if (location.rating) {
    parts.push(`It has a rating of ${location.rating} out of 5 stars.`);
  }

  return parts.join(' ');
}

/**
 * Generate conversational response about a location
 */
export function generateLocationResponse(
  question: string,
  location: {
    name: string;
    city?: string;
    formatted_address?: string;
    rating?: number;
    primary_type?: string;
    price_level?: string;
  }
): string {
  const lowerQuestion = question.toLowerCase();

  // Handle different types of questions
  if (lowerQuestion.includes('where') || lowerQuestion.includes('location') || lowerQuestion.includes('address')) {
    if (location.formatted_address) {
      return `${location.name} is located at ${location.formatted_address}.`;
    } else if (location.city) {
      return `${location.name} is in ${location.city}.`;
    }
    return `I don't have the exact address for ${location.name} right now.`;
  }

  if (lowerQuestion.includes('rating') || lowerQuestion.includes('review') || lowerQuestion.includes('good')) {
    if (location.rating) {
      const ratingText = location.rating >= 4.5 ? 'highly rated' : location.rating >= 4 ? 'well-rated' : 'rated';
      return `${location.name} is ${ratingText} with ${location.rating} out of 5 stars. It's definitely worth checking out!`;
    }
    return `I don't have rating information for ${location.name} at the moment.`;
  }

  if (lowerQuestion.includes('price') || lowerQuestion.includes('cost') || lowerQuestion.includes('expensive')) {
    if (location.price_level) {
      const priceDesc = getPriceDescription(location.price_level);
      return `${location.name} is considered ${priceDesc}.`;
    }
    return `I don't have pricing information for ${location.name} right now.`;
  }

  if (lowerQuestion.includes('what') || lowerQuestion.includes('type') || lowerQuestion.includes('kind')) {
    if (location.primary_type) {
      const typeDesc = formatPlaceType(location.primary_type);
      return `${location.name} is ${typeDesc}.`;
    }
    return `${location.name} is a popular destination in the area.`;
  }

  // Default response
  return generateLocationNarration(location);
}

/**
 * Format place type for natural speech
 */
function formatPlaceType(type: string): string {
  const typeMap: Record<string, string> = {
    'restaurant': 'a restaurant',
    'tourist_attraction': 'a tourist attraction',
    'museum': 'a museum',
    'park': 'a park',
    'shopping_mall': 'a shopping mall',
    'cafe': 'a café',
    'bar': 'a bar',
    'hotel': 'a hotel',
    'church': 'a church',
    'temple': 'a temple',
    'mosque': 'a mosque',
    'beach': 'a beach',
    'mountain': 'a mountain',
    'lake': 'a lake',
    'zoo': 'a zoo',
    'aquarium': 'an aquarium',
    'amusement_park': 'an amusement park',
    'art_gallery': 'an art gallery',
    'library': 'a library',
    'stadium': 'a stadium',
  };

  return typeMap[type] || `a ${type.replace(/_/g, ' ')}`;
}

/**
 * Get price level description
 */
function getPriceDescription(priceLevel: string): string {
  const priceMap: Record<string, string> = {
    'PRICE_LEVEL_FREE': 'free to visit',
    'PRICE_LEVEL_INEXPENSIVE': 'inexpensive',
    'PRICE_LEVEL_MODERATE': 'moderately priced',
    'PRICE_LEVEL_EXPENSIVE': 'on the expensive side',
    'PRICE_LEVEL_VERY_EXPENSIVE': 'quite expensive',
  };

  return priceMap[priceLevel] || 'moderately priced';
}

/**
 * Play audio from blob
 */
export function playAudio(audioBlob: Blob): Promise<void> {
  return new Promise((resolve, reject) => {
    const audioUrl = URL.createObjectURL(audioBlob);
    const audio = new Audio(audioUrl);

    audio.onended = () => {
      URL.revokeObjectURL(audioUrl);
      resolve();
    };

    audio.onerror = (error) => {
      URL.revokeObjectURL(audioUrl);
      reject(error);
    };

    audio.play().catch(reject);
  });
}

/**
 * Check if ElevenLabs is configured
 */
export function isElevenLabsConfigured(): boolean {
  return !!ELEVENLABS_API_KEY && ELEVENLABS_API_KEY !== 'your_elevenlabs_api_key';
}
