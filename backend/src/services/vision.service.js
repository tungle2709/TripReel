import axios from 'axios';
import crypto from 'crypto';
import { GoogleAuth } from 'google-auth-library';

const SUPPORTED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const DEFAULT_MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const DEFAULT_MIN_LANDMARK_SCORE = 0.15;

class VisionService {
  constructor() {
    this.endpoint = 'https://vision.googleapis.com/v1/images:annotate';
    this.projectId = process.env.GCP_PROJECT_ID;
    this.maxImageBytes = Number(process.env.VISION_MAX_IMAGE_BYTES) || DEFAULT_MAX_IMAGE_BYTES;
    this.minLandmarkScore = Number(process.env.VISION_LANDMARK_MIN_SCORE) || DEFAULT_MIN_LANDMARK_SCORE;
    this.auth = new GoogleAuth({
      keyFilename: process.env.GOOGLE_APPLICATION_CREDENTIALS,
      scopes: ['https://www.googleapis.com/auth/cloud-platform']
    });
  }

  normalizeImagePayload(imageBase64, mimeType) {
    const normalizedMimeType = String(mimeType || '').toLowerCase().trim();

    if (!SUPPORTED_MIME_TYPES.has(normalizedMimeType)) {
      const error = new Error('Only JPG, PNG, and WEBP images are supported');
      error.code = 'UNSUPPORTED_IMAGE_TYPE';
      error.statusCode = 400;
      throw error;
    }

    const rawBase64 = String(imageBase64 || '').trim();
    if (!rawBase64) {
      const error = new Error('image_base64 is required');
      error.code = 'MISSING_IMAGE';
      error.statusCode = 400;
      throw error;
    }

    const content = rawBase64.includes(',') ? rawBase64.split(',').pop() : rawBase64;
    const normalizedBase64 = String(content || '').replace(/\s/g, '');

    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(normalizedBase64)) {
      const error = new Error('image_base64 must be a valid base64 encoded image');
      error.code = 'INVALID_IMAGE_BASE64';
      error.statusCode = 400;
      throw error;
    }

    const imageBuffer = Buffer.from(normalizedBase64, 'base64');

    if (!imageBuffer.length) {
      const error = new Error('image_base64 decoded to an empty image');
      error.code = 'EMPTY_IMAGE';
      error.statusCode = 400;
      throw error;
    }

    if (imageBuffer.length > this.maxImageBytes) {
      const error = new Error(`Image must be ${Math.round(this.maxImageBytes / 1024 / 1024)}MB or smaller`);
      error.code = 'IMAGE_TOO_LARGE';
      error.statusCode = 413;
      throw error;
    }

    return {
      base64: normalizedBase64,
      hash: crypto.createHash('sha256').update(imageBuffer).digest('hex'),
      sizeBytes: imageBuffer.length,
      mimeType: normalizedMimeType
    };
  }

  async getAccessToken() {
    const client = await this.auth.getClient();
    const tokenResponse = await client.getAccessToken();
    return typeof tokenResponse === 'string' ? tokenResponse : tokenResponse.token;
  }

  parseTextHints(response = {}) {
    const fullText = response.fullTextAnnotation?.text ||
      response.textAnnotations?.[0]?.description ||
      '';

    const textHints = String(fullText)
      .split(/\r?\n/)
      .map((line) => line.replace(/\s+/g, ' ').trim())
      .filter((line) => line.length >= 4 && line.length <= 80)
      .filter((line) => /[A-Za-z]/.test(line))
      .filter((line) => !/^\d+[\d\s-]*$/.test(line));

    const bestGuessHints = (response.webDetection?.bestGuessLabels || [])
      .map((label) => String(label.label || '').trim())
      .filter(Boolean);

    const webEntityHints = (response.webDetection?.webEntities || [])
      .filter((entity) => entity.description && Number(entity.score || 0) >= 0.35)
      .map((entity) => String(entity.description).trim())
      .filter(Boolean);

    const pageTitleHints = (response.webDetection?.pagesWithMatchingImages || [])
      .map((page) => String(page.pageTitle || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim())
      .filter((title) => title.length >= 4 && title.length <= 120)
      .slice(0, 3);

    return [...new Set([...textHints, ...bestGuessHints, ...webEntityHints, ...pageTitleHints])].slice(0, 10);
  }

  parseBestLandmark(responseData) {
    const response = responseData?.responses?.[0] || {};

    if (response.error) {
      const error = new Error(response.error.message || 'Cloud Vision landmark detection failed');
      error.code = response.error.status || 'VISION_ERROR';
      error.statusCode = 502;
      throw error;
    }

    const landmarks = response.landmarkAnnotations || [];
    if (!landmarks.length) {
      const textHints = this.parseTextHints(response);
      if (textHints.length > 0) {
        return {
          description: textHints[0],
          score: 0,
          mid: '',
          lowConfidence: true,
          source: 'web_or_text',
          textHints
        };
      }

      const error = new Error('No recognizable landmark was detected in this image');
      error.code = 'NO_LANDMARK_DETECTED';
      error.statusCode = 422;
      throw error;
    }

    const best = [...landmarks].sort((a, b) => Number(b.score || 0) - Number(a.score || 0))[0];
    const score = Number(best.score || 0);
    const latLng = best.locations?.[0]?.latLng || {};
    const latitude = Number(latLng.latitude);
    const longitude = Number(latLng.longitude);

    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      const error = new Error('Cloud Vision detected a landmark but did not return coordinates');
      error.code = 'NO_LANDMARK_LOCATION';
      error.statusCode = 422;
      throw error;
    }

    return {
      description: String(best.description || '').trim(),
      score,
      mid: best.mid || '',
      latitude,
      longitude,
      lowConfidence: score < this.minLandmarkScore,
      source: 'landmark',
      textHints: this.parseTextHints(response)
    };
  }

  async detectLandmarkFromBase64(imageBase64, mimeType) {
    const image = this.normalizeImagePayload(imageBase64, mimeType);
    const token = await this.getAccessToken();

    if (!token) {
      const error = new Error('Unable to authenticate with Cloud Vision');
      error.code = 'VISION_AUTH_ERROR';
      error.statusCode = 500;
      throw error;
    }

    try {
      const response = await axios.post(
        this.endpoint,
        {
          requests: [
            {
              image: {
                content: image.base64
              },
              features: [
                {
                  type: 'LANDMARK_DETECTION',
                  maxResults: 5
                },
                {
                  type: 'TEXT_DETECTION',
                  maxResults: 5
                },
                {
                  type: 'WEB_DETECTION',
                  maxResults: 5
                },
                {
                  type: 'LABEL_DETECTION',
                  maxResults: 5
                }
              ]
            }
          ]
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
            ...(this.projectId ? { 'X-Goog-User-Project': this.projectId } : {})
          },
          timeout: 20000
        }
      );

      return {
        image,
        landmark: this.parseBestLandmark(response.data)
      };
    } catch (error) {
      if (error.statusCode) {
        throw error;
      }

      const apiMessage = error.response?.data?.error?.message;
      const apiStatus = error.response?.data?.error?.status;
      const wrapped = new Error(apiMessage || error.message || 'Cloud Vision request failed');
      wrapped.code = apiStatus || error.code || 'VISION_REQUEST_ERROR';
      wrapped.statusCode = error.response?.status || 502;
      throw wrapped;
    }
  }
}

export default new VisionService();
