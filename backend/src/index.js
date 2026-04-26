import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import database from './config/database.js';
import rapidAPIService from './services/rapidapi.service.js';
import analysisService from './services/analysis.service.js';
import videoDownloadService from './services/video-download.service.js';
import gcpAIAgentService from './services/gcp-ai-agent.service.js';
import googleMapsService from './services/google-maps.service.js';
import travelPlanService from './services/travel-plan.service.js';
import visionService from './services/vision.service.js';

const app = express();
const PORT = process.env.PORT || 3000;

// Connect to MongoDB
await database.connect();

// Middleware
app.use(cors());
app.use(express.json({ limit: '12mb' }));

async function geocodeAIResult(aiResult) {
  if (!aiResult.is_valid) {
    return {
      ...aiResult,
      locations: [],
      geocoded_at: new Date()
    };
  }

  const locations = await googleMapsService.geocodeLocations(aiResult.locations || []);

  return {
    ...aiResult,
    locations,
    geocoded_at: new Date()
  };
}

function hasAIResult(analysis) {
  return Boolean(analysis?.reason || analysis?.locations?.length > 0);
}

function needsGeocoding(analysis) {
  const hasMappedLocations = analysis?.locations?.some((location) =>
    location.mapped &&
    typeof location.latitude === 'number' &&
    typeof location.longitude === 'number'
  );

  return Boolean(analysis?.is_valid && analysis?.locations?.length > 0 && !hasMappedLocations);
}

function formatAnalysisResponse(analysis, options = {}) {
  return {
    success: true,
    cached: Boolean(options.cached),
    geocoded: Boolean(options.geocoded),
    _id: analysis._id,
    tiktok_url: analysis.tiktok_url,
    source_type: analysis.source_type || 'tiktok',
    source_key: analysis.source_key,
    author: analysis.author,
    caption: analysis.caption,
    timestamp: analysis.timestamp,
    created_at: analysis.created_at,
    updated_at: analysis.updated_at,
    is_valid: analysis.is_valid,
    reason: analysis.reason,
    locations: analysis.locations || [],
    geocoded_at: analysis.geocoded_at
  };
}

function buildVisionContext(landmark) {
  return {
    source: landmark.source || 'landmark',
    description: landmark.description || '',
    score: Number(landmark.score || 0),
    low_confidence: Boolean(landmark.lowConfidence),
    latitude: Number.isFinite(Number(landmark.latitude)) ? Number(landmark.latitude) : undefined,
    longitude: Number.isFinite(Number(landmark.longitude)) ? Number(landmark.longitude) : undefined,
    text_hints: landmark.textHints || []
  };
}

async function identifyImagePlace({ image, landmark }) {
  const hasVisionCoordinates = Number.isFinite(Number(landmark.latitude)) &&
    Number.isFinite(Number(landmark.longitude));
  const shouldUseAgentFirst = landmark.lowConfidence || landmark.source !== 'landmark' || !hasVisionCoordinates;
  let agentResult = null;
  let agentError = null;

  const runAgent = async () => {
    if (agentResult || agentError) {
      return agentResult;
    }

    try {
      agentResult = await gcpAIAgentService.identifyImageLocation({
        imageBase64: image.base64,
        mimeType: image.mimeType,
        visionContext: buildVisionContext(landmark)
      });
      return agentResult;
    } catch (error) {
      agentError = error;
      console.warn(`[API] AI image location fallback failed: ${error.message}`);
      return null;
    }
  };

  if (shouldUseAgentFirst) {
    const result = await runAgent();
    if (result?.is_valid && result.candidates?.length) {
      try {
        const place = await googleMapsService.identifyPlaceFromAgentCandidates(result.candidates);
        return {
          place,
          resolver: 'ai-agent',
          agentResult: result
        };
      } catch (error) {
        console.warn(`[API] Google Maps could not validate AI image candidates: ${error.message}`);
      }
    }
  }

  if (hasVisionCoordinates) {
    try {
      const place = await googleMapsService.identifyPlaceFromCoordinates({
        name: landmark.description,
        latitude: landmark.latitude,
        longitude: landmark.longitude,
        textHints: landmark.textHints
      });

      return {
        place,
        resolver: 'cloud-vision',
        agentResult
      };
    } catch (error) {
      console.warn(`[API] Google Maps could not validate Vision coordinates: ${error.message}`);
    }
  } else {
    try {
      const place = await googleMapsService.identifyPlaceFromHints({
        name: landmark.description,
        textHints: landmark.textHints
      });

      return {
        place,
        resolver: 'vision-web-text',
        agentResult
      };
    } catch (error) {
      console.warn(`[API] Google Maps could not validate Vision text/web hints: ${error.message}`);
    }
  }

  const result = await runAgent();
  if (result?.is_valid && result.candidates?.length) {
    const place = await googleMapsService.identifyPlaceFromAgentCandidates(result.candidates);
    return {
      place,
      resolver: 'ai-agent',
      agentResult: result
    };
  }

  const error = new Error(
    agentError
      ? `Could not identify the image location. AI agent fallback failed: ${agentError.message}`
      : 'Could not identify the image location from Vision or AI agent results'
  );
  error.code = agentError?.code || 'IMAGE_LOCATION_NOT_IDENTIFIED';
  error.statusCode = agentError?.statusCode || 422;
  throw error;
}

async function analyzeUploadedImage(imageBase64, mimeType) {
  console.log('[API] Analyzing uploaded image with Cloud Vision...');

  const preparedImage = visionService.normalizeImagePayload(imageBase64, mimeType);

  if (database.isConnected) {
    const existing = await analysisService.getImageAnalysisByHash(preparedImage.hash);
    if (existing) {
      console.log('[API] Returning cached image analysis');
      return formatAnalysisResponse(existing, { cached: true, geocoded: true });
    }
  }

  console.log('[API] Step 1: Detecting landmark with Cloud Vision...');
  const { image, landmark } = await visionService.detectLandmarkFromBase64(
    preparedImage.base64,
    preparedImage.mimeType
  );

  console.log(`[API] Step 2: Identifying "${landmark.description}" with Google Maps...`);
  if (landmark.lowConfidence) {
    console.log(
      `[API] Vision match confidence is low (${Number(landmark.score || 0).toFixed(3)}); validating with Maps and text/web hints`
    );
  }

  const { place, resolver, agentResult } = await identifyImagePlace({ image, landmark });

  const location = {
    ...place,
    name: place.name || landmark.description,
    city: place.city || googleMapsService.inferCityFromAddress(place.formatted_address) || 'Unknown',
    latitude: Number(place.latitude ?? landmark.latitude),
    longitude: Number(place.longitude ?? landmark.longitude),
    mapped: true,
    notes: `Resolved by ${resolver}. Cloud Vision ${landmark.source === 'landmark' ? 'landmark' : 'web/text'} confidence: ${Math.round(Number(landmark.score || 0) * 100)}%${agentResult?.reason ? `; AI: ${agentResult.reason}` : ''}`
  };

  if (database.isConnected) {
    const savedAnalysis = await analysisService.saveImageAnalysis({
      imageHash: image.hash,
      mimeType: image.mimeType,
      sizeBytes: image.sizeBytes,
      visionResult: landmark,
      agentResult,
      resolver,
      location
    });

    return formatAnalysisResponse(savedAnalysis, {
      cached: Boolean(savedAnalysis.cached),
      geocoded: true
    });
  }

  return formatAnalysisResponse({
    tiktok_url: `vision:${image.hash}`,
    source_type: 'image',
    source_key: image.hash,
    author: 'Google Cloud Vision',
    caption: `Image location: ${location.name}`,
    timestamp: new Date(),
    is_valid: true,
    reason: 'Identified landmark from uploaded image.',
    locations: [location],
    geocoded_at: new Date()
  }, { cached: false, geocoded: true });
}

async function analyzeTikTokUrl(tiktokUrl) {
  console.log(`[API] Analyzing TikTok URL: ${tiktokUrl}`);

  console.log('[API] Step 1: Fetching video info from RapidAPI...');
  const videoInfo = await rapidAPIService.fetchVideoInfo(tiktokUrl);

  let savedAnalysis = null;
  if (database.isConnected) {
    savedAnalysis = await analysisService.saveRapidAPIResponse(tiktokUrl, videoInfo);

    if (savedAnalysis.cached && hasAIResult(savedAnalysis)) {
      if (needsGeocoding(savedAnalysis)) {
        console.log('[API] Cached AI analysis found without mapped locations; geocoding locations...');
        const geocodedResult = await geocodeAIResult({
          is_valid: savedAnalysis.is_valid,
          reason: savedAnalysis.reason,
          locations: savedAnalysis.locations
        });

        savedAnalysis = await analysisService.updateWithAIResults(tiktokUrl, geocodedResult);
        return formatAnalysisResponse(savedAnalysis, { cached: true, geocoded: true });
      }

      console.log('[API] Returning cached mapped analysis');
      return formatAnalysisResponse(savedAnalysis, { cached: true, geocoded: false });
    }
  }

  console.log('[API] Step 2: Downloading video and analyzing with Agent Engine...');
  const aiResult = await videoDownloadService.downloadAndProcess(
    videoInfo.videoUrl,
    async (filepath) => {
      return await gcpAIAgentService.analyzeVideo(filepath, videoInfo.caption, tiktokUrl, videoInfo.videoUrl);
    }
  );

  console.log('[API] Step 3: Geocoding locations with Google Maps...');
  const geocodedResult = await geocodeAIResult(aiResult);

  if (database.isConnected) {
    savedAnalysis = await analysisService.updateWithAIResults(tiktokUrl, geocodedResult);
    return formatAnalysisResponse(savedAnalysis, { cached: false, geocoded: true });
  }

  return formatAnalysisResponse({
    tiktok_url: tiktokUrl,
    author: videoInfo.author,
    caption: videoInfo.caption,
    timestamp: new Date(),
    is_valid: geocodedResult.is_valid,
    reason: geocodedResult.reason,
    locations: geocodedResult.locations,
    geocoded_at: geocodedResult.geocoded_at
  }, { cached: false, geocoded: true });
}

// Health check endpoint
app.get('/health', (req, res) => {
  const dbStatus = database.getStatus();
  res.json({ 
    status: 'ok', 
    service: 'TikTok Travel Analyzer Backend',
    database: dbStatus
  });
});

// Test endpoint for RapidAPI service (with MongoDB save)
app.post('/api/test-rapidapi', async (req, res) => {
  try {
    const { tiktok_url } = req.body;

    if (!tiktok_url) {
      return res.status(400).json({
        success: false,
        error: 'MISSING_URL',
        message: 'tiktok_url is required in request body'
      });
    }

    console.log(`[API] Testing RapidAPI with URL: ${tiktok_url}`);

    // Fetch video info from RapidAPI
    const videoInfo = await rapidAPIService.fetchVideoInfo(tiktok_url);

    // Save to MongoDB (if connected)
    let savedAnalysis = null;
    if (database.isConnected) {
      try {
        savedAnalysis = await analysisService.saveRapidAPIResponse(tiktok_url, videoInfo);
        console.log('[API] Saved to MongoDB:', savedAnalysis._id);
      } catch (dbError) {
        console.warn('[API] Failed to save to MongoDB:', dbError.message);
        // Continue without saving (graceful degradation)
      }
    } else {
      console.warn('[API] MongoDB not connected, skipping save');
    }

    res.json({
      success: true,
      data: videoInfo,
      saved: savedAnalysis ? {
        _id: savedAnalysis._id,
        cached: savedAnalysis.cached || false
      } : null
    });

  } catch (error) {
    console.error('[API] Error:', error.message);

    res.status(error.statusCode || 500).json({
      success: false,
      error: error.code || 'INTERNAL_ERROR',
      message: error.message
    });
  }
});

// Get all analyses
app.get('/api/analyses', async (req, res) => {
  try {
    if (!database.isConnected) {
      return res.status(503).json({
        success: false,
        error: 'DATABASE_UNAVAILABLE',
        message: 'Database is not connected'
      });
    }

    const { limit, skip } = req.query;
    const result = await analysisService.getAllAnalyses({
      limit: limit ? parseInt(limit) : 50,
      skip: skip ? parseInt(skip) : 0
    });

    res.json(result);

  } catch (error) {
    console.error('[API] Error fetching analyses:', error.message);
    res.status(500).json({
      success: false,
      error: 'FETCH_ERROR',
      message: error.message
    });
  }
});

// Get analysis by ID
app.get('/api/analyses/:id', async (req, res) => {
  try {
    if (!database.isConnected) {
      return res.status(503).json({
        success: false,
        error: 'DATABASE_UNAVAILABLE',
        message: 'Database is not connected'
      });
    }

    const result = await analysisService.getAnalysisById(req.params.id);
    res.json(result);

  } catch (error) {
    console.error('[API] Error fetching analysis:', error.message);
    res.status(error.statusCode || 500).json({
      success: false,
      error: error.code || 'FETCH_ERROR',
      message: error.message
    });
  }
});

// Full production endpoint for frontend: TikTok URL -> AI extraction -> geocoded map pins
app.post('/api/analyze-video', async (req, res) => {
  try {
    const { tiktok_url } = req.body;

    if (!tiktok_url) {
      return res.status(400).json({
        success: false,
        error: 'MISSING_URL',
        message: 'tiktok_url is required in request body'
      });
    }

    const result = await analyzeTikTokUrl(tiktok_url);
    res.json(result);
  } catch (error) {
    console.error('[API] Error analyzing video:', error.message);

    res.status(error.statusCode || 500).json({
      success: false,
      error: error.code || 'INTERNAL_ERROR',
      message: error.message
    });
  }
});

// Uploaded photo -> Cloud Vision landmark -> Google Maps destination -> saved map pin
app.post('/api/analyze-image', async (req, res) => {
  try {
    const { image_base64: imageBase64, mime_type: mimeType } = req.body;

    const result = await analyzeUploadedImage(imageBase64, mimeType);
    res.json(result);
  } catch (error) {
    console.error('[API] Error analyzing image:', error.message);

    res.status(error.statusCode || error.response?.status || 500).json({
      success: false,
      error: error.code || error.response?.data?.error?.status || 'IMAGE_ANALYSIS_ERROR',
      message: error.response?.data?.error?.message || error.message
    });
  }
});

// Autocomplete Google-backed cities for planner city selection
app.post('/api/places/cities', async (req, res) => {
  try {
    const { input, limit } = req.body;

    if (!input) {
      return res.status(400).json({
        success: false,
        error: 'MISSING_INPUT',
        message: 'input is required in request body'
      });
    }

    const cities = await googleMapsService.autocompleteCities(input, { limit });

    res.json({
      success: true,
      cities
    });
  } catch (error) {
    console.error('[API] Error autocompleting cities:', error.message);

    res.status(error.statusCode || error.response?.status || 500).json({
      success: false,
      error: error.code || 'CITY_AUTOCOMPLETE_ERROR',
      message: error.response?.data?.error?.message || error.message
    });
  }
});

// Resolve a Google Place ID into normalized place details
app.post('/api/places/details', async (req, res) => {
  try {
    const { place_id } = req.body;

    if (!place_id) {
      return res.status(400).json({
        success: false,
        error: 'MISSING_PLACE_ID',
        message: 'place_id is required in request body'
      });
    }

    const place = await googleMapsService.getPlaceDetails(place_id);

    res.json({
      success: true,
      place
    });
  } catch (error) {
    console.error('[API] Error fetching place details:', error.message);

    res.status(error.statusCode || error.response?.status || 500).json({
      success: false,
      error: error.code || 'PLACE_DETAILS_ERROR',
      message: error.response?.data?.error?.message || error.message
    });
  }
});

// Search Google Places for planner manual additions and hotel/base selection
app.post('/api/places/search', async (req, res) => {
  try {
    const { query, city, limit } = req.body;

    if (!query) {
      return res.status(400).json({
        success: false,
        error: 'MISSING_QUERY',
        message: 'query is required in request body'
      });
    }

    const places = await googleMapsService.searchPlaces(query, { city, limit });

    res.json({
      success: true,
      places
    });
  } catch (error) {
    console.error('[API] Error searching places:', error.message);

    res.status(error.statusCode || error.response?.status || 500).json({
      success: false,
      error: error.code || 'PLACES_SEARCH_ERROR',
      message: error.message
    });
  }
});

// Generate and persist an optimized multi-day travel plan
app.post('/api/travel-plans', async (req, res) => {
  try {
    if (!database.isConnected) {
      return res.status(503).json({
        success: false,
        error: 'DATABASE_UNAVAILABLE',
        message: 'Database is not connected'
      });
    }

    const plan = await travelPlanService.createPlan(req.body);
    res.json(plan);
  } catch (error) {
    console.error('[API] Error creating travel plan:', error.message);
    if (error.response?.data) {
      console.error('[API] Route/Places response:', JSON.stringify(error.response.data, null, 2));
    }

    res.status(error.statusCode || error.response?.status || 500).json({
      success: false,
      error: error.code || error.response?.data?.error?.status || 'TRAVEL_PLAN_ERROR',
      message: error.response?.data?.error?.message || error.message
    });
  }
});

app.get('/api/travel-plans', async (req, res) => {
  try {
    if (!database.isConnected) {
      return res.status(503).json({
        success: false,
        error: 'DATABASE_UNAVAILABLE',
        message: 'Database is not connected'
      });
    }

    const { limit, skip } = req.query;
    const result = await travelPlanService.getPlans({ limit, skip });
    res.json(result);
  } catch (error) {
    console.error('[API] Error fetching travel plans:', error.message);
    res.status(error.statusCode || 500).json({
      success: false,
      error: error.code || 'FETCH_TRAVEL_PLANS_ERROR',
      message: error.message
    });
  }
});

app.get('/api/travel-plans/:id', async (req, res) => {
  try {
    if (!database.isConnected) {
      return res.status(503).json({
        success: false,
        error: 'DATABASE_UNAVAILABLE',
        message: 'Database is not connected'
      });
    }

    const result = await travelPlanService.getPlanById(req.params.id);
    res.json(result);
  } catch (error) {
    console.error('[API] Error fetching travel plan:', error.message);
    res.status(error.statusCode || 500).json({
      success: false,
      error: error.code || 'FETCH_TRAVEL_PLAN_ERROR',
      message: error.message
    });
  }
});

// Test endpoint for video download + AI analysis + geocoding (Tasks 5, 6 & 7)
app.post('/api/test-ai-analysis', async (req, res) => {
  try {
    const { tiktok_url } = req.body;

    if (!tiktok_url) {
      return res.status(400).json({
        success: false,
        error: 'MISSING_URL',
        message: 'tiktok_url is required in request body'
      });
    }

    console.log(`[API] Testing AI analysis with URL: ${tiktok_url}`);

    // Step 1: Fetch video info from RapidAPI
    console.log('[API] Step 1: Fetching video info from RapidAPI...');
    const videoInfo = await rapidAPIService.fetchVideoInfo(tiktok_url);

    let savedAnalysis = null;
    if (database.isConnected) {
      savedAnalysis = await analysisService.saveRapidAPIResponse(tiktok_url, videoInfo);

      if (savedAnalysis.cached && (savedAnalysis.reason || savedAnalysis.locations?.length > 0)) {
        const hasMappedLocations = savedAnalysis.locations?.some((location) => location.mapped);
        const needsGeocoding = savedAnalysis.is_valid && savedAnalysis.locations?.length > 0 && !hasMappedLocations;

        if (needsGeocoding) {
          console.log('[API] Cached AI analysis found without geocoding; geocoding locations...');
          const geocodedResult = await geocodeAIResult({
            is_valid: savedAnalysis.is_valid,
            reason: savedAnalysis.reason,
            locations: savedAnalysis.locations
          });

          savedAnalysis = await analysisService.updateWithAIResults(tiktok_url, geocodedResult);

          return res.json({
            success: true,
            cached: true,
            geocoded: true,
            video_info: {
              author: savedAnalysis.author,
              caption: savedAnalysis.caption
            },
            ai_analysis: {
              is_valid: savedAnalysis.is_valid,
              reason: savedAnalysis.reason,
              locations: savedAnalysis.locations,
              geocoded_at: savedAnalysis.geocoded_at
            },
            saved: {
              _id: savedAnalysis._id,
              cached: true
            }
          });
        }

        console.log('[API] Returning cached AI analysis');
        return res.json({
          success: true,
          cached: true,
          video_info: {
            author: savedAnalysis.author,
            caption: savedAnalysis.caption
          },
          ai_analysis: {
            is_valid: savedAnalysis.is_valid,
            reason: savedAnalysis.reason,
            locations: savedAnalysis.locations,
            geocoded_at: savedAnalysis.geocoded_at
          },
          saved: {
            _id: savedAnalysis._id,
            cached: true
          }
        });
      }
    }

    // Step 2: Download video and analyze with Gemini AI
    console.log('[API] Step 2: Downloading video and analyzing with Gemini...');
    const aiResult = await videoDownloadService.downloadAndProcess(
      videoInfo.videoUrl,
      async (filepath) => {
        return await gcpAIAgentService.analyzeVideo(filepath, videoInfo.caption, tiktok_url, videoInfo.videoUrl);
      }
    );

    console.log('[API] AI Analysis complete:', aiResult);

    // Step 3: Geocode extracted locations with Google Maps
    console.log('[API] Step 3: Geocoding locations with Google Maps...');
    const geocodedResult = await geocodeAIResult(aiResult);

    if (database.isConnected) {
      savedAnalysis = await analysisService.updateWithAIResults(tiktok_url, geocodedResult);
    }

    res.json({
      success: true,
      video_info: {
        author: videoInfo.author,
        caption: videoInfo.caption
      },
      ai_analysis: geocodedResult,
      saved: savedAnalysis ? {
        _id: savedAnalysis._id,
        cached: false
      } : null
    });

  } catch (error) {
    console.error('[API] Error:', error.message);

    res.status(error.statusCode || 500).json({
      success: false,
      error: error.code || 'INTERNAL_ERROR',
      message: error.message
    });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`🗺️ Analyze Video: POST http://localhost:${PORT}/api/analyze-video`);
  console.log(`📝 Test RapidAPI: POST http://localhost:${PORT}/api/test-rapidapi`);
  console.log(`🤖 Test AI Analysis: POST http://localhost:${PORT}/api/test-ai-analysis`);
  console.log(`📊 Get analyses: GET http://localhost:${PORT}/api/analyses`);
  console.log(`💚 Health check: GET http://localhost:${PORT}/health`);
});

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n🛑 Shutting down gracefully...');
  await database.disconnect();
  process.exit(0);
});
