import { GoogleAuth } from 'google-auth-library';
import axios from 'axios';
import fs from 'fs';
import path from 'path';

/**
 * GCP AI Agent Service - Real Vertex AI Reasoning Engine Integration
 * Analyzes travel videos using deployed ADK agent on Vertex AI
 */

class GCPAIAgentService {
  constructor() {
    this.projectId = process.env.GCP_PROJECT_ID;
    this.location = process.env.GCP_LOCATION;
    this.reasoningEngineId = process.env.GCP_REASONING_ENGINE_ID;
    this.userId = process.env.GCP_AGENT_USER_ID || 'tiktok-travel-analyzer';
    this.timeoutMs = Number.parseInt(process.env.GCP_AGENT_TIMEOUT_MS || '', 10) || 180000;
    this.maxInlineVideoBytes = Number.parseInt(process.env.GCP_AGENT_MAX_INLINE_VIDEO_BYTES || '', 10) || 7 * 1024 * 1024;
    this.gcsBucket = this.normalizeBucketName(
      process.env.GCP_STORAGE_BUCKET ||
      process.env.GCP_VERTEX_STAGING_BUCKET ||
      process.env.GCS_BUCKET
    );
    
    if (!this.projectId || !this.location || !this.reasoningEngineId) {
      throw new Error('Missing required GCP configuration: GCP_PROJECT_ID, GCP_LOCATION, or GCP_REASONING_ENGINE_ID');
    }

    this.endpoint = `https://${this.location}-aiplatform.googleapis.com/v1/projects/${this.projectId}/locations/${this.location}/reasoningEngines/${this.reasoningEngineId}:streamQuery?alt=sse`;
    
    // Initialize Google Auth
    this.auth = new GoogleAuth({
      keyFilename: process.env.GOOGLE_APPLICATION_CREDENTIALS,
      scopes: ['https://www.googleapis.com/auth/cloud-platform']
    });

    console.log('[GCP AI Agent] Initialized with Reasoning Engine:', this.reasoningEngineId);
    console.log('[GCP AI Agent] Endpoint:', this.endpoint);
  }

  /**
   * Get authenticated access token
   * @returns {Promise<string>} Access token
   */
  async getAccessToken() {
    const client = await this.auth.getClient();
    const tokenResponse = await client.getAccessToken();
    return tokenResponse.token;
  }

  /**
   * Query the deployed ADK app through Agent Engine's async_stream_query method.
   * @param {Object|string} message - ADK Content dict or plain text message
   * @returns {Promise<Array<Object>>} Streamed ADK events
   */
  async queryAgent(message) {
    const accessToken = await this.getAccessToken();
    console.log('[GCP AI Agent] Access token obtained');

    const payload = {
      class_method: 'async_stream_query',
      input: {
        user_id: this.userId,
        message
      }
    };

    console.log('[GCP AI Agent] Sending async_stream_query request...');

    const response = await axios.post(
      this.endpoint,
      payload,
      {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        responseType: 'text',
        timeout: this.timeoutMs
      }
    );

    return this.parseStreamEvents(response.data);
  }

  /**
   * Upload a larger video to GCS so Agent Engine can consume it as fileData.
   * @param {string} videoFilepath - Local video path
   * @returns {Promise<Object>} Uploaded object metadata
   */
  async uploadVideoToGCS(videoFilepath) {
    if (!this.gcsBucket) {
      throw new Error('GCP_STORAGE_BUCKET or GCP_VERTEX_STAGING_BUCKET is required for videos larger than the inline request limit');
    }

    const accessToken = await this.getAccessToken();
    const objectName = [
      'tiktok-travel-analyzer',
      `${Date.now()}-${path.basename(videoFilepath).replace(/[^A-Za-z0-9._-]/g, '_')}`
    ].join('/');
    const uploadUrl = `https://storage.googleapis.com/upload/storage/v1/b/${encodeURIComponent(this.gcsBucket)}/o`;
    const videoBuffer = fs.readFileSync(videoFilepath);

    console.log(`[GCP AI Agent] Uploading video to gs://${this.gcsBucket}/${objectName}`);

    await axios.post(uploadUrl, videoBuffer, {
      params: {
        uploadType: 'media',
        name: objectName
      },
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'video/mp4'
      },
      maxBodyLength: Infinity,
      maxContentLength: Infinity,
      timeout: 120000
    });

    return {
      bucket: this.gcsBucket,
      objectName,
      gcsUri: `gs://${this.gcsBucket}/${objectName}`
    };
  }

  /**
   * Best-effort cleanup for temporary GCS video uploads.
   * @param {Object|null} uploadedObject - Uploaded object metadata
   */
  async cleanupGCSObject(uploadedObject) {
    if (!uploadedObject) {
      return;
    }

    try {
      const accessToken = await this.getAccessToken();
      const deleteUrl = `https://storage.googleapis.com/storage/v1/b/${encodeURIComponent(uploadedObject.bucket)}/o/${encodeURIComponent(uploadedObject.objectName)}`;

      await axios.delete(deleteUrl, {
        headers: {
          'Authorization': `Bearer ${accessToken}`
        },
        timeout: 30000
      });

      console.log(`[GCP AI Agent] Deleted temporary GCS object: ${uploadedObject.gcsUri}`);
    } catch (error) {
      console.warn(`[GCP AI Agent] Failed to delete temporary GCS object ${uploadedObject.gcsUri}: ${error.message}`);
    }
  }

  /**
   * Normalize bucket names whether provided as "bucket-name" or "gs://bucket-name".
   * @param {string} bucketName - Bucket setting
   * @returns {string} Normalized bucket name
   */
  normalizeBucketName(bucketName) {
    return String(bucketName || '').replace(/^gs:\/\//, '').replace(/\/$/, '');
  }

  /**
   * Parse the Server-Sent Events response from Agent Engine.
   * @param {string|Object|Array} responseData - Raw response data
   * @returns {Array<Object>} Parsed events
   */
  parseStreamEvents(responseData) {
    if (Array.isArray(responseData)) {
      return responseData;
    }

    if (responseData && typeof responseData === 'object') {
      return [responseData];
    }

    const text = String(responseData || '').trim();
    if (!text) {
      return [];
    }

    const events = [];
    const parsePayload = (payload) => {
      const trimmed = payload.trim();
      if (!trimmed || trimmed === '[DONE]') {
        return;
      }

      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        events.push(...parsed);
      } else {
        events.push(parsed);
      }
    };

    for (const block of text.split(/\r?\n\r?\n/)) {
      const dataLines = block
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.slice(5).trim());

      if (dataLines.length === 0) {
        continue;
      }

      try {
        parsePayload(dataLines.join('\n'));
      } catch (error) {
        console.warn('[GCP AI Agent] Failed to parse SSE data block:', error.message);
      }
    }

    if (events.length > 0) {
      return events;
    }

    try {
      parsePayload(text);
      return events;
    } catch (error) {
      throw new Error(`Unable to parse Agent Engine stream response: ${error.message}`);
    }
  }

  /**
   * Build the multimodal ADK Content message expected by async_stream_query.
   * @param {string|Object} videoReference - Base64 string or { fileUri } / { gcsUri }
   * @param {string} caption - TikTok caption
   * @param {string|null} videoUrl - Original TikTok URL
   * @returns {Object} ADK Content object
   */
  buildVideoAnalysisMessage(videoReference, caption, videoUrl) {
    const prompt = [
      'Analyze this TikTok travel video and extract travel recommendations.',
      '',
      `TikTok URL: ${videoUrl || 'not provided'}`,
      `Caption: ${caption || 'No caption provided'}`,
      '',
      'Return only a raw JSON object with this schema:',
      '{"is_valid": boolean, "reason": string, "locations": [{"name": string, "city": string, "notes": string}]}'
    ].join('\n');

    const mediaPart = typeof videoReference === 'string'
      ? {
        inlineData: {
          mimeType: 'video/mp4',
          data: videoReference
        }
      }
      : {
        fileData: {
          mimeType: 'video/mp4',
          fileUri: videoReference.fileUri || videoReference.gcsUri
        }
      };

    return {
      role: 'user',
      parts: [
        { text: prompt },
        mediaPart
      ]
    };
  }

  /**
   * Extract and normalize the analysis JSON from streamed ADK events.
   * @param {Array<Object>} events - ADK events
   * @returns {Object} Normalized analysis result
   */
  parseAnalysisFromEvents(events) {
    const errorEvent = events.find((event) => event?.code || event?.error_code || event?.errorMessage || event?.message);
    if (errorEvent) {
      throw new Error(`AI agent error: ${errorEvent.message || errorEvent.errorMessage || errorEvent.error_code || errorEvent.code}`);
    }

    const directResult = this.findAnalysisObject(events);
    if (directResult) {
      return this.normalizeAnalysisResult(directResult);
    }

    const textParts = [];

    for (const event of events) {
      if (!event || event.author === 'user' || event.content?.role === 'user') {
        continue;
      }

      if (typeof event.output === 'string') {
        textParts.push(event.output);
      }

      const parts = event.content?.parts || [];
      for (const part of parts) {
        if (typeof part.text === 'string') {
          textParts.push(part.text);
        }
      }
    }

    const combinedText = textParts.join('').trim();
    if (!combinedText) {
      throw new Error('AI agent returned no text output');
    }

    return this.normalizeAnalysisResult(this.parseJsonFromText(combinedText));
  }

  collectTextFromEvents(events = []) {
    const textParts = [];

    for (const event of events) {
      if (!event || event.author === 'user' || event.content?.role === 'user') {
        continue;
      }

      if (typeof event.output === 'string') {
        textParts.push(event.output);
      }

      const parts = event.content?.parts || [];
      for (const part of parts) {
        if (typeof part.text === 'string') {
          textParts.push(part.text);
        }
      }
    }

    return textParts.join('').trim();
  }

  /**
   * Recursively find an object that already matches the analysis response shape.
   * @param {any} value - Candidate value
   * @param {WeakSet<Object>} seen - Seen objects
   * @returns {Object|null} Analysis object or null
   */
  findAnalysisObject(value, seen = new WeakSet()) {
    if (!value || typeof value !== 'object') {
      return null;
    }

    if (seen.has(value)) {
      return null;
    }
    seen.add(value);

    if (typeof value.is_valid === 'boolean' || typeof value.isValid === 'boolean') {
      return value;
    }

    for (const nestedValue of Object.values(value)) {
      const result = this.findAnalysisObject(nestedValue, seen);
      if (result) {
        return result;
      }
    }

    return null;
  }

  /**
   * Parse JSON even if the model wraps it in markdown or extra text.
   * @param {string} text - Model text
   * @returns {Object} Parsed JSON
   */
  parseJsonFromText(text) {
    const fencedMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
    const candidate = fencedMatch ? fencedMatch[1] : text;
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');

    if (start === -1 || end === -1 || end <= start) {
      throw new Error('AI agent response did not contain a JSON object');
    }

    return JSON.parse(candidate.slice(start, end + 1));
  }

  /**
   * Validate and normalize the agent response for downstream MongoDB writes.
   * @param {Object} result - Raw agent result
   * @returns {Object} Normalized result
   */
  normalizeAnalysisResult(result) {
    const isValid = result.is_valid ?? result.isValid;

    if (typeof isValid !== 'boolean') {
      throw new Error('Invalid response format from AI agent: missing is_valid boolean');
    }

    const locations = Array.isArray(result.locations)
      ? result.locations
        .map((location) => ({
          name: String(location.name || '').trim(),
          city: String(location.city || '').trim(),
          notes: location.notes ? String(location.notes).trim() : '',
          mapped: Boolean(location.mapped)
        }))
        .filter((location) => location.name && location.city)
      : [];

    return {
      is_valid: isValid,
      reason: result.reason ? String(result.reason) : '',
      locations: isValid ? locations : []
    };
  }

  buildImageLocationMessage(imageBase64, mimeType, visionContext = {}) {
    const prompt = [
      'You are the image location reasoning worker for a travel map app.',
      'Use the uploaded image plus Cloud Vision signals to identify the most likely real-world destination.',
      'If Cloud Vision did not return a formal landmark, reason from visible signs, murals, street clues, OCR text, web detection hints, and recognizable city context.',
      'Use Google Search grounding when it helps verify the destination.',
      'Return only raw JSON. No markdown.',
      'Schema:',
      '{"is_valid":boolean,"reason":string,"candidates":[{"name":string,"city":string,"country":string,"query":string,"confidence":number,"evidence":string}]}',
      'Rules:',
      '- Provide up to 3 candidates, best first.',
      '- query should be a concise Google Maps search query such as "Graffiti Alley Toronto".',
      '- confidence is 0 to 1.',
      '- If the image is too ambiguous, return is_valid false with an empty candidates array.',
      '',
      'Cloud Vision context:',
      JSON.stringify(visionContext, null, 2)
    ].join('\n');

    return {
      role: 'user',
      parts: [
        { text: prompt },
        {
          inlineData: {
            mimeType,
            data: imageBase64
          }
        }
      ]
    };
  }

  normalizeImageLocationResult(result = {}) {
    const isValid = result.is_valid ?? result.isValid;
    const rawCandidates = Array.isArray(result.candidates)
      ? result.candidates
      : Array.isArray(result.locations)
        ? result.locations
        : Array.isArray(result.places)
          ? result.places
          : [];

    const candidates = rawCandidates
      .map((candidate) => {
        const name = String(candidate.name || '').trim();
        const city = String(candidate.city || '').trim();
        const country = String(candidate.country || '').trim();
        const query = String(candidate.query || [name, city, country].filter(Boolean).join(' ')).trim();
        const confidence = Number(candidate.confidence ?? candidate.score);

        return {
          name,
          city,
          country,
          query,
          confidence: Number.isFinite(confidence) ? Math.min(Math.max(confidence, 0), 1) : undefined,
          evidence: candidate.evidence ? String(candidate.evidence).trim() : ''
        };
      })
      .filter((candidate) => candidate.name || candidate.query);

    return {
      is_valid: typeof isValid === 'boolean' ? isValid : candidates.length > 0,
      reason: result.reason ? String(result.reason).trim() : '',
      candidates
    };
  }

  parseImageLocationFromEvents(events) {
    const text = this.collectTextFromEvents(events);
    if (!text) {
      throw new Error('AI agent returned no text output for image location');
    }

    return this.normalizeImageLocationResult(this.parseJsonFromText(text));
  }

  async identifyImageLocation({ imageBase64, mimeType, visionContext }) {
    console.log('[GCP AI Agent] Starting image location reasoning...');
    const message = this.buildImageLocationMessage(imageBase64, mimeType, visionContext);
    const events = await this.queryAgent(message);
    console.log(`[GCP AI Agent] Image location response received with ${events.length} event(s)`);
    const result = this.parseImageLocationFromEvents(events);
    console.log(`[GCP AI Agent] Image location candidates: ${result.candidates.length}`);
    return result;
  }

  /**
   * Analyze travel video using Vertex AI Reasoning Engine
   * @param {string} videoFilepath - Path to downloaded video file
   * @param {string} caption - Video caption from TikTok
   * @param {string} tiktokUrl - Original TikTok URL (optional)
   * @param {string} sourceVideoUrl - Downloadable source video URL (optional)
   * @returns {Promise<Object>} Analysis result with is_valid and locations
   * @throws {Error} If analysis fails
   */
  async analyzeVideo(videoFilepath, caption, tiktokUrl = null, sourceVideoUrl = null) {
    try {
      console.log('[GCP AI Agent] Starting video analysis...');
      console.log('[GCP AI Agent] Caption:', caption);

      // Verify video file exists
      if (!fs.existsSync(videoFilepath)) {
        throw new Error('Video file not found');
      }

      const videoSize = fs.statSync(videoFilepath).size;
      console.log('[GCP AI Agent] Video file size:', (videoSize / 1024 / 1024).toFixed(2), 'MB');

      let uploadedObject = null;

      try {
        let message;

        if (videoSize > this.maxInlineVideoBytes) {
          if (sourceVideoUrl) {
            console.log('[GCP AI Agent] Video exceeds inline limit, using source URL as fileData');
            message = this.buildVideoAnalysisMessage({ fileUri: sourceVideoUrl }, caption, tiktokUrl);
          } else {
            uploadedObject = await this.uploadVideoToGCS(videoFilepath);
            message = this.buildVideoAnalysisMessage({ gcsUri: uploadedObject.gcsUri }, caption, tiktokUrl);
          }
        } else {
          const videoBuffer = fs.readFileSync(videoFilepath);
          const videoBase64 = videoBuffer.toString('base64');
          console.log('[GCP AI Agent] Video encoded to base64');
          message = this.buildVideoAnalysisMessage(videoBase64, caption, tiktokUrl);
        }

        const events = await this.queryAgent(message);
        console.log(`[GCP AI Agent] Response received with ${events.length} event(s)`);

        const result = this.parseAnalysisFromEvents(events);

        console.log(`[GCP AI Agent] Analysis complete. Valid: ${result.is_valid}, Locations: ${result.locations?.length || 0}`);

        return result;
      } finally {
        await this.cleanupGCSObject(uploadedObject);
      }

    } catch (error) {
      console.error('[GCP AI Agent] Error:', error.message);
      
      if (error.response) {
        console.error('[GCP AI Agent] Response status:', error.response.status);
        console.error('[GCP AI Agent] Response data:', JSON.stringify(error.response.data, null, 2));
      }
      
      const analysisError = new Error(`Failed to analyze video: ${error.message}`);
      analysisError.code = 'ANALYSIS_FAILED';
      analysisError.statusCode = error.response?.status || 502;
      throw analysisError;
    }
  }
}

export default new GCPAIAgentService();
