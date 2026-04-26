import axios from 'axios';

/**
 * RapidAPI Service for TikTok Video Ingestion
 * Fetches TikTok video metadata and download URL using RapidAPI
 */

class RapidAPIService {
  constructor() {
    this.apiKey = process.env.RAPIDAPI_KEY;
    this.apiHost = process.env.RAPIDAPI_HOST || 'tiktok-downloader-download-tiktok-videos-without-watermark.p.rapidapi.com';
    this.baseUrl = `https://${this.apiHost}/rich_response/index`;
  }

  /**
   * Fetch TikTok video information from RapidAPI
   * @param {string} tiktokUrl - The TikTok video URL
   * @returns {Promise<Object>} Video metadata including CDN URL, author, and caption
   * @throws {Error} If API request fails or returns invalid data
   */
  async fetchVideoInfo(tiktokUrl) {
    try {
      // Validate input
      if (!tiktokUrl) {
        throw new Error('TikTok URL is required');
      }

      if (!this.apiKey) {
        throw new Error('RAPIDAPI_KEY environment variable is not set');
      }

      // Encode the TikTok URL for query parameter
      const encodedUrl = encodeURIComponent(tiktokUrl);

      console.log(`[RapidAPI] Fetching video info for: ${tiktokUrl}`);

      // Make request to RapidAPI
      // Note: The URL is passed as a query parameter, already encoded
      const response = await axios.get(`${this.baseUrl}?url=${encodedUrl}`, {
        headers: {
          'Content-Type': 'application/json',
          'x-rapidapi-host': this.apiHost,
          'x-rapidapi-key': this.apiKey
        },
        timeout: 30000 // 30 second timeout
      });

      // Validate response
      if (!response.data) {
        throw new Error('Empty response from RapidAPI');
      }

      const data = response.data;

      // Check if it's a video
      if (data.is_video === false) {
        const error = new Error('The provided URL does not point to a video');
        error.code = 'NOT_A_VIDEO';
        error.statusCode = 400;
        throw error;
      }

      // Extract video URL from array
      const videoUrl = data.video && data.video.length > 0 ? data.video[0] : null;
      if (!videoUrl) {
        throw new Error('Video URL not found in API response');
      }

      // Extract description (caption) from array
      const description = data.description && data.description.length > 0 ? data.description[0] : '';

      // Extract author from array
      const author = data.author && data.author.length > 0 ? data.author[0] : '';

      console.log(`[RapidAPI] Successfully fetched video info for author: ${author}`);

      return {
        videoUrl,
        author,
        caption: description,
        metadata: {
          videoid: data.videoid && data.videoid.length > 0 ? data.videoid[0] : null,
          region: data.region && data.region.length > 0 ? data.region[0] : null,
          cover: data.cover && data.cover.length > 0 ? data.cover[0] : null
        }
      };

    } catch (error) {
      // Handle specific error cases
      if (error.code === 'NOT_A_VIDEO') {
        throw error;
      }

      if (error.response) {
        // API returned an error response
        const status = error.response.status;
        const message = error.response.data?.message || error.message;

        if (status === 429) {
          const rateLimitError = new Error('RapidAPI rate limit exceeded. Please try again later.');
          rateLimitError.code = 'RATE_LIMIT_EXCEEDED';
          rateLimitError.statusCode = 429;
          throw rateLimitError;
        }

        if (status === 400) {
          const invalidUrlError = new Error('Invalid TikTok URL format');
          invalidUrlError.code = 'INVALID_URL';
          invalidUrlError.statusCode = 400;
          throw invalidUrlError;
        }

        // Generic API error
        const apiError = new Error(`RapidAPI error: ${message}`);
        apiError.code = 'RAPIDAPI_ERROR';
        apiError.statusCode = status;
        throw apiError;
      }

      if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
        const timeoutError = new Error('Request to RapidAPI timed out');
        timeoutError.code = 'TIMEOUT';
        timeoutError.statusCode = 504;
        throw timeoutError;
      }

      // Network or other errors
      console.error('[RapidAPI] Error:', error.message);
      const networkError = new Error(`Failed to fetch video info: ${error.message}`);
      networkError.code = 'NETWORK_ERROR';
      networkError.statusCode = 502;
      throw networkError;
    }
  }
}

export default new RapidAPIService();
