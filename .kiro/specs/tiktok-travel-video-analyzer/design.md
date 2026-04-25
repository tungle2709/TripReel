# Design Document: TikTok Travel Video Analyzer

## Overview

The TikTok Travel Video Analyzer is a local-first MVP system that processes TikTok travel videos to extract location information and map coordinates. The architecture follows a simple, sequential processing model optimized for rapid MVP delivery.

**Core Design Principles:**
- **Local-first**: Node.js backend runs on user's machine with MongoDB for data persistence
- **Sequential processing**: Simple, predictable flow without complex orchestration
- **Direct HTTP**: Request/response model with immediate results
- **AI offloading**: Heavy video analysis delegated to GCP AI Agent Reasoning Engine
- **Minimal state**: Analysis results persisted in MongoDB for historical access

**Technology Stack:**
- **Backend**: Node.js with Express or Fastify
- **Database**: MongoDB Community Edition (local)
- **Database Driver**: mongoose or mongodb Node.js driver
- **HTTP Client**: axios or node-fetch for API requests
- **AI Processing**: GCP AI Agent Reasoning Engine (gemini-2.5-flash)
- **Geocoding**: Google Maps Places API (REST)
- **Frontend Maps**: Google Maps JavaScript API 2D
- **Video Ingestion**: RapidAPI TikTok Downloader

## Architecture

### System Architecture Diagram

```mermaid
graph TB
    subgraph "User's Local Machine"
        FE[Frontend<br/>Google Maps 2D]
        BE[Node.js Backend<br/>Express/Fastify]
        DB[(MongoDB<br/>Local Database)]
    end
    
    subgraph "External Services"
        RAPID[RapidAPI<br/>TikTok Downloader]
        GCP[GCP AI Agent<br/>Reasoning Engine<br/>gemini-2.5-flash]
        MAPS[Google Maps<br/>Places API REST]
    end
    
    FE -->|POST /analyze-video<br/>TikTok URL| BE
    BE -->|Check if exists| DB
    DB -->|Return cached| BE
    BE -->|1. GET video URL| RAPID
    RAPID -->|Video CDN URL| BE
    BE -->|2. Download & Upload<br/>Video File| GCP
    GCP -->|3. Location List<br/>JSON| BE
    BE -->|4. Sequential Geocoding<br/>For Each Location| MAPS
    MAPS -->|Coordinates| BE
    BE -->|5. Save Analysis| DB
    BE -->|6. Merged JSON<br/>Response| FE
    FE -->|GET /analyses| BE
    BE -->|Retrieve History| DB
    DB -->|Analysis List| BE
    BE -->|Return List| FE
    FE -->|Render Map Pins| FE
    
    style BE fill:#e1f5ff
    style FE fill:#fff4e1
    style DB fill:#e1f5ff
    style GCP fill:#e8f5e9
    style MAPS fill:#e8f5e9
    style RAPID fill:#fce4ec
```

### Data Flow

1. **Ingestion Phase**: Frontend → Backend → Check MongoDB cache → RapidAPI → Video CDN → Backend /tmp
2. **Analysis Phase**: Backend → GCP AI Agent (video upload) → Backend (location list)
3. **Geocoding Phase**: Backend → Google Maps Places API (sequential per location) → Backend
4. **Persistence Phase**: Backend → MongoDB (save analysis)
5. **Response Phase**: Backend → Frontend (merged JSON with coordinates)
6. **Visualization Phase**: Frontend renders map pins using Google Maps 2D
7. **History Retrieval**: Frontend → Backend → MongoDB → Frontend (list of analyses)

### Component Responsibilities

| Component | Responsibility | Technology |
|-----------|---------------|------------|
| Frontend | User interface, map visualization | Google Maps JS API 2D |
| Backend Orchestrator | Sequential API coordination, result merging | Node.js, Express/Fastify |
| MongoDB | Local data persistence for analysis results | MongoDB Community Edition |
| Ingestion Layer | Video download, temporary storage, cleanup | Node.js fs, axios |
| Master Agent | Video validation, location extraction | GCP AI Agent (gemini-2.5-flash) |
| Mapper Worker | Geocoding location names to coordinates | Google Maps Places API REST |
| Critic Worker (Optional) | Review and pricing analysis | GCP AI Agent + GoogleSearchTool |

## Components and Interfaces

### Backend API Endpoints

**Base URL:** `http://localhost:3000/api` (configurable via environment variable)

#### POST /analyze-video

**Request:**
```json
{
  "tiktok_url": "https://www.tiktok.com/@user/video/1234567890"
}
```

**Response (Success):**
```json
{
  "success": true,
  "_id": "67a1b2c3d4e5f6g7h8i9j0k1",
  "tiktok_url": "https://www.tiktok.com/@user/video/1234567890",
  "author": "travel_creator",
  "caption": "Best hidden gems in Tokyo! 🇯🇵",
  "timestamp": "2025-01-15T10:30:00Z",
  "is_valid": true,
  "locations": [
    {
      "name": "Senso-ji Temple",
      "city": "Tokyo",
      "latitude": 35.7148,
      "longitude": 139.7967,
      "formatted_address": "2 Chome-3-1 Asakusa, Taito City, Tokyo 111-0032, Japan",
      "mapped": true
    },
    {
      "name": "Shibuya Crossing",
      "city": "Tokyo",
      "latitude": 35.6595,
      "longitude": 139.7004,
      "formatted_address": "Shibuya City, Tokyo, Japan",
      "mapped": true
    }
  ],
  "created_at": "2025-01-15T10:30:00Z",
  "updated_at": "2025-01-15T10:30:00Z"
}
```

**Response (Cached - Already Analyzed):**
```json
{
  "success": true,
  "cached": true,
  "_id": "67a1b2c3d4e5f6g7h8i9j0k1",
  "tiktok_url": "https://www.tiktok.com/@user/video/1234567890",
  "author": "travel_creator",
  "caption": "Best hidden gems in Tokyo! 🇯🇵",
  "timestamp": "2025-01-15T10:30:00Z",
  "is_valid": true,
  "locations": [
    {
      "name": "Senso-ji Temple",
      "city": "Tokyo",
      "latitude": 35.7148,
      "longitude": 139.7967,
      "formatted_address": "2 Chome-3-1 Asakusa, Taito City, Tokyo 111-0032, Japan",
      "mapped": true
    }
  ],
  "created_at": "2025-01-15T10:30:00Z",
  "updated_at": "2025-01-15T10:30:00Z"
}
```

**Response (Invalid Video):**
```json
{
  "success": false,
  "error": "NOT_TRAVEL_VIDEO",
  "message": "The provided video does not contain travel recommendations or location showcases"
}
```

**Response (Error):**
```json
{
  "success": false,
  "error": "RATE_LIMIT_EXCEEDED",
  "message": "RapidAPI rate limit exceeded. Please try again later."
}
```

#### GET /analyses

**Query Parameters:**
- `limit` (optional): Number of results to return (default: 50)
- `skip` (optional): Number of results to skip for pagination (default: 0)

**Response:**
```json
{
  "success": true,
  "count": 2,
  "analyses": [
    {
      "_id": "67a1b2c3d4e5f6g7h8i9j0k1",
      "tiktok_url": "https://www.tiktok.com/@user/video/1234567890",
      "author": "travel_creator",
      "caption": "Best hidden gems in Tokyo! 🇯🇵",
      "timestamp": "2025-01-15T10:30:00Z",
      "is_valid": true,
      "locations": [
        {
          "name": "Senso-ji Temple",
          "city": "Tokyo",
          "latitude": 35.7148,
          "longitude": 139.7967,
          "formatted_address": "2 Chome-3-1 Asakusa, Taito City, Tokyo 111-0032, Japan",
          "mapped": true
        }
      ],
      "created_at": "2025-01-15T10:30:00Z",
      "updated_at": "2025-01-15T10:30:00Z"
    },
    {
      "_id": "67a1b2c3d4e5f6g7h8i9j0k2",
      "tiktok_url": "https://www.tiktok.com/@user/video/0987654321",
      "author": "another_creator",
      "caption": "Hidden beaches in Bali 🏖️",
      "timestamp": "2025-01-14T15:20:00Z",
      "is_valid": true,
      "locations": [
        {
          "name": "Seminyak Beach",
          "city": "Bali",
          "latitude": -8.6919,
          "longitude": 115.1681,
          "formatted_address": "Seminyak, Kuta, Badung Regency, Bali, Indonesia",
          "mapped": true
        }
      ],
      "created_at": "2025-01-14T15:20:00Z",
      "updated_at": "2025-01-14T15:20:00Z"
    }
  ]
}
```

#### GET /analyses/:id

**Response:**
```json
{
  "success": true,
  "_id": "67a1b2c3d4e5f6g7h8i9j0k1",
  "tiktok_url": "https://www.tiktok.com/@user/video/1234567890",
  "author": "travel_creator",
  "caption": "Best hidden gems in Tokyo! 🇯🇵",
  "timestamp": "2025-01-15T10:30:00Z",
  "is_valid": true,
  "locations": [
    {
      "name": "Senso-ji Temple",
      "city": "Tokyo",
      "latitude": 35.7148,
      "longitude": 139.7967,
      "formatted_address": "2 Chome-3-1 Asakusa, Taito City, Tokyo 111-0032, Japan",
      "mapped": true
    }
  ],
  "created_at": "2025-01-15T10:30:00Z",
  "updated_at": "2025-01-15T10:30:00Z"
}
```

**Response (Not Found):**
```json
{
  "success": false,
  "error": "NOT_FOUND",
  "message": "Analysis not found"
}
```

## Mock API Responses for Parallel Development

To enable parallel frontend and backend development, use these mock responses during development:

### Mock Server Setup

Create a simple mock server file `mock-server.js` for frontend development:

```javascript
const express = require('express');
const cors = require('cors');
const app = express();

app.use(cors());
app.use(express.json());

// Mock data
const mockAnalyses = [
  {
    "_id": "67a1b2c3d4e5f6g7h8i9j0k1",
    "tiktok_url": "https://www.tiktok.com/@user/video/1234567890",
    "author": "travel_creator",
    "caption": "Best hidden gems in Tokyo! 🇯🇵",
    "timestamp": "2025-01-15T10:30:00Z",
    "is_valid": true,
    "locations": [
      {
        "name": "Senso-ji Temple",
        "city": "Tokyo",
        "latitude": 35.7148,
        "longitude": 139.7967,
        "formatted_address": "2 Chome-3-1 Asakusa, Taito City, Tokyo 111-0032, Japan",
        "mapped": true
      },
      {
        "name": "Shibuya Crossing",
        "city": "Tokyo",
        "latitude": 35.6595,
        "longitude": 139.7004,
        "formatted_address": "Shibuya City, Tokyo, Japan",
        "mapped": true
      }
    ],
    "created_at": "2025-01-15T10:30:00Z",
    "updated_at": "2025-01-15T10:30:00Z"
  },
  {
    "_id": "67a1b2c3d4e5f6g7h8i9j0k2",
    "tiktok_url": "https://www.tiktok.com/@user/video/0987654321",
    "author": "another_creator",
    "caption": "Hidden beaches in Bali 🏖️",
    "timestamp": "2025-01-14T15:20:00Z",
    "is_valid": true,
    "locations": [
      {
        "name": "Seminyak Beach",
        "city": "Bali",
        "latitude": -8.6919,
        "longitude": 115.1681,
        "formatted_address": "Seminyak, Kuta, Badung Regency, Bali, Indonesia",
        "mapped": true
      }
    ],
    "created_at": "2025-01-14T15:20:00Z",
    "updated_at": "2025-01-14T15:20:00Z"
  }
];

// POST /api/analyze-video
app.post('/api/analyze-video', (req, res) => {
  setTimeout(() => {
    res.json({
      "success": true,
      "_id": "67a1b2c3d4e5f6g7h8i9j0k3",
      "tiktok_url": req.body.tiktok_url,
      "author": "mock_creator",
      "caption": "Mock travel video for testing",
      "timestamp": new Date().toISOString(),
      "is_valid": true,
      "locations": [
        {
          "name": "Eiffel Tower",
          "city": "Paris",
          "latitude": 48.8584,
          "longitude": 2.2945,
          "formatted_address": "Champ de Mars, 5 Avenue Anatole France, 75007 Paris, France",
          "mapped": true
        }
      ],
      "created_at": new Date().toISOString(),
      "updated_at": new Date().toISOString()
    });
  }, 2000); // Simulate 2 second processing time
});

// GET /api/analyses
app.get('/api/analyses', (req, res) => {
  res.json({
    "success": true,
    "count": mockAnalyses.length,
    "analyses": mockAnalyses
  });
});

// GET /api/analyses/:id
app.get('/api/analyses/:id', (req, res) => {
  const analysis = mockAnalyses.find(a => a._id === req.params.id);
  if (analysis) {
    res.json({ success: true, ...analysis });
  } else {
    res.status(404).json({
      "success": false,
      "error": "NOT_FOUND",
      "message": "Analysis not found"
    });
  }
});

app.listen(3000, () => {
  console.log('Mock API server running on http://localhost:3000');
});
```

### Using Mock Server

**For Frontend Development:**
```bash
# Run mock server
node mock-server.js

# Frontend can now call http://localhost:3000/api endpoints
```

**For Backend Development:**
- Backend developers can reference the mock responses as expected output format
- Use the same JSON structure when implementing real endpoints

### RapidAPI Integration

**Endpoint:** `GET https://tiktok-downloader-download-tiktok-videos-without-watermark.p.rapidapi.com/rich_response/index`

**Query Parameters:**
- `url`: URL-encoded TikTok video URL

**Headers:**
```
Content-Type: application/json
x-rapidapi-host: tiktok-downloader-download-tiktok-videos-without-watermark.p.rapidapi.com
x-rapidapi-key: {user_api_key}
```

**Response Structure:**
```json
{
  "is_video": true,
  "video": ["https://cdn.tiktok.com/video/..."],
  "description": ["Best hidden gems in Tokyo! 🇯🇵"],
  "author": ["travel_creator"]
}
```

### GCP AI Agent Integration

**Endpoint:** `POST https://us-west1-aiplatform.googleapis.com/v1/projects/bearhacks2026-494413/locations/us-west1/reasoningEngines/5224720925517152256:query`

**Request:**
```json
{
  "video_file": "<base64_encoded_video>",
  "caption": "Best hidden gems in Tokyo! 🇯🇵",
  "task": "analyze_travel_video"
}
```

**Response:**
```json
{
  "is_valid": true,
  "locations": [
    {
      "name": "Senso-ji Temple",
      "city": "Tokyo"
    },
    {
      "name": "Shibuya Crossing",
      "city": "Tokyo"
    }
  ]
}
```

### Google Maps Places API Integration

**Endpoint:** `GET https://maps.googleapis.com/maps/api/place/findplacefromtext/json`

**Query Parameters:**
- `input`: "{location_name}, {city}"
- `inputtype`: "textquery"
- `fields`: "formatted_address,geometry"
- `key`: {google_maps_api_key}

**Response:**
```json
{
  "candidates": [
    {
      "formatted_address": "2 Chome-3-1 Asakusa, Taito City, Tokyo 111-0032, Japan",
      "geometry": {
        "location": {
          "lat": 35.7148,
          "lng": 139.7967
        }
      }
    }
  ],
  "status": "OK"
}
```

### Frontend Map Interface

**Google Maps JavaScript API 2D:**
- Map initialization with default center and zoom
- Marker placement for each location with valid coordinates
- Info windows displaying location name and formatted address
- Toggle between standard and satellite map views
- Responsive map container

### MongoDB Configuration

**Connection String:** `mongodb://localhost:27017/tiktok-travel-analyzer`

**Database:** `tiktok-travel-analyzer`

**Collection:** `analyses`

**Indexes:**
- Unique index on `tiktok_url` field to prevent duplicate analyses
- Index on `created_at` field for efficient sorting

**Connection Options:**
```javascript
{
  useNewUrlParser: true,
  useUnifiedTopology: true,
  serverSelectionTimeoutMS: 5000
}
```

## Data Models

### MongoDB Schema

#### Analysis Document

```javascript
{
  _id: ObjectId,                    // Auto-generated MongoDB ID
  tiktok_url: String,               // Unique - indexed
  author: String,                   // TikTok creator username
  caption: String,                  // Video caption/description
  timestamp: Date,                  // Video creation timestamp
  is_valid: Boolean,                // Whether video is a travel video
  locations: [{                     // Array of extracted locations
    name: String,                   // Location name
    city: String,                   // City name
    latitude: Number,               // Decimal degrees
    longitude: Number,              // Decimal degrees
    formatted_address: String,      // Full address from Google Maps
    mapped: Boolean                 // Whether geocoding succeeded
  }],
  created_at: Date,                 // Document creation timestamp
  updated_at: Date                  // Document last update timestamp
}
```

**Mongoose Schema Definition:**
```javascript
const analysisSchema = new mongoose.Schema({
  tiktok_url: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  author: {
    type: String,
    required: false
  },
  caption: {
    type: String,
    required: false
  },
  timestamp: {
    type: Date,
    required: true
  },
  is_valid: {
    type: Boolean,
    required: true
  },
  locations: [{
    name: { type: String, required: true },
    city: { type: String, required: true },
    latitude: { type: Number, required: false },
    longitude: { type: Number, required: false },
    formatted_address: { type: String, required: false },
    mapped: { type: Boolean, required: true }
  }]
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});
```

### Location Entry

```typescript
interface LocationEntry {
  name: string;              // Location name (e.g., "Senso-ji Temple")
  city: string;              // City name (e.g., "Tokyo")
  latitude?: number;         // Decimal degrees (e.g., 35.7148)
  longitude?: number;        // Decimal degrees (e.g., 139.7967)
  formatted_address?: string; // Full address from Google Maps
  mapped: boolean;           // Whether geocoding succeeded
}
```

### Analysis Response

```typescript
interface AnalysisResponse {
  success: boolean;
  _id?: string;              // MongoDB document ID
  cached?: boolean;          // Whether result was from cache
  tiktok_url: string;
  author?: string;
  caption?: string;
  timestamp: string;         // ISO 8601 format
  is_valid: boolean;
  locations: LocationEntry[];
  created_at?: string;       // ISO 8601 format
  updated_at?: string;       // ISO 8601 format
  error?: string;            // Error code if success is false
  message?: string;          // Human-readable error message
}
```

### Analysis List Response

```typescript
interface AnalysisListResponse {
  success: boolean;
  count: number;
  analyses: AnalysisResponse[];
}
```

### RapidAPI Video Response

```typescript
interface RapidAPIResponse {
  is_video: boolean;
  video: string[];           // Array with single CDN URL
  description: string[];     // Array with single caption
  author: string[];          // Array with single username
}
```

### GCP AI Agent Request

```typescript
interface AIAgentRequest {
  video_file: string;        // Base64-encoded video content
  caption: string;           // TikTok video caption
  task: "analyze_travel_video";
}
```

### GCP AI Agent Response

```typescript
interface AIAgentResponse {
  is_valid: boolean;
  locations: Array<{
    name: string;
    city: string;
  }>;
}
```

### Google Maps Geocoding Response

```typescript
interface GoogleMapsResponse {
  candidates: Array<{
    formatted_address: string;
    geometry: {
      location: {
        lat: number;
        lng: number;
      };
    };
  }>;
  status: "OK" | "ZERO_RESULTS" | "INVALID_REQUEST" | "OVER_QUERY_LIMIT";
}
```

### Internal Processing State

```typescript
interface ProcessingState {
  tiktok_url: string;
  video_cdn_url?: string;
  local_video_path?: string;
  author?: string;
  caption?: string;
  ai_response?: AIAgentResponse;
  geocoded_locations: LocationEntry[];
  mongodb_id?: string;       // MongoDB document ID after save
  errors: Array<{
    stage: string;
    error: string;
    timestamp: string;
  }>;
}
```

### MongoDB Document Interface

```typescript
interface AnalysisDocument {
  _id: string;               // MongoDB ObjectId as string
  tiktok_url: string;
  author?: string;
  caption?: string;
  timestamp: Date;
  is_valid: boolean;
  locations: LocationEntry[];
  created_at: Date;
  updated_at: Date;
}
```


## Error Handling

### Error Categories

#### 1. External API Errors

**RapidAPI Errors:**
- **Rate Limit Exceeded**: Return HTTP 429 with retry-after guidance
- **Invalid URL**: Return HTTP 400 with validation message
- **Not a Video**: Return HTTP 400 when `is_video` field is false
- **Network Timeout**: Return HTTP 504 with timeout message

**GCP AI Agent Errors:**
- **Upload Failed**: Return HTTP 502 with upload error details
- **Processing Timeout**: Return HTTP 504 with timeout message
- **Invalid Response Format**: Return HTTP 502 with parsing error

**Google Maps API Errors:**
- **ZERO_RESULTS**: Mark location as unmapped, continue processing
- **OVER_QUERY_LIMIT**: Log error, mark location as unmapped
- **INVALID_REQUEST**: Log error with location details, mark as unmapped
- **Network Error**: Log error, mark location as unmapped

#### 2. Database Errors

**MongoDB Connection Errors:**
- **Connection Failed**: Log error, continue processing without persistence (graceful degradation)
- **Connection Timeout**: Log error, return analysis without saving
- **Authentication Failed**: Log error, continue without persistence

**MongoDB Operation Errors:**
- **Duplicate Key Error**: Return cached analysis from database
- **Write Error**: Log error, return analysis without saving
- **Read Error**: Log error, proceed with fresh analysis

#### 3. File System Errors

**Video Download Errors:**
- **Disk Space Full**: Return HTTP 507 with storage error
- **Permission Denied**: Return HTTP 500 with permission error
- **Download Failed**: Return HTTP 502 with CDN error details

**Cleanup Errors:**
- **File Deletion Failed**: Log warning, continue processing (non-blocking)

#### 4. Validation Errors

**Input Validation:**
- **Missing TikTok URL**: Return HTTP 400 with validation message
- **Invalid URL Format**: Return HTTP 400 with format requirements
- **Empty Request Body**: Return HTTP 400 with schema requirements

**Response Validation:**
- **Missing Required Fields**: Log error, use default values where possible
- **Invalid Data Types**: Log error, skip invalid entries

### Error Response Format

All error responses follow this structure:

```json
{
  "success": false,
  "error": "ERROR_CODE",
  "message": "Human-readable error description",
  "details": {
    "stage": "ingestion|analysis|geocoding|response",
    "timestamp": "2025-01-15T10:30:00Z"
  }
}
```

### Error Handling Strategies

#### Fail Fast
- Invalid TikTok URL → Immediate 400 response
- Not a travel video → Immediate response with `is_valid: false`
- RapidAPI rate limit → Immediate 429 response

#### Graceful Degradation
- Geocoding failure for one location → Mark as unmapped, continue with other locations
- Missing optional fields → Use empty strings or null values
- Partial results → Return successfully geocoded locations even if some failed

#### Retry Logic
- Network timeouts → Single retry with exponential backoff (not implemented in MVP)
- Transient errors → Log and continue (no automatic retry in MVP)

#### Logging Strategy
- **Error Level**: All API failures, file system errors, validation failures, database errors
- **Warning Level**: Geocoding failures, cleanup failures, missing optional fields, database unavailable
- **Info Level**: Successful API calls, processing stages, result counts, database operations
- **Debug Level**: Request/response payloads, intermediate processing states

### Error Recovery

**Temporary File Cleanup:**
```javascript
try {
  // Process video
} finally {
  // Always attempt cleanup, even on error
  if (fs.existsSync(localVideoPath)) {
    fs.unlinkSync(localVideoPath);
  }
}
```

**Sequential Processing Resilience:**
```javascript
for (const location of locations) {
  try {
    const coords = await geocodeLocation(location);
    results.push({ ...location, ...coords, mapped: true });
  } catch (error) {
    logger.warn(`Geocoding failed for ${location.name}`, error);
    results.push({ ...location, mapped: false });
  }
}
```

**Database Graceful Degradation:**
```javascript
try {
  const savedAnalysis = await saveToMongoDB(analysisResult);
  return { ...analysisResult, _id: savedAnalysis._id };
} catch (error) {
  logger.error('Failed to save to MongoDB', error);
  // Return analysis without database ID
  return analysisResult;
}
```

**Duplicate URL Handling:**
```javascript
try {
  const existingAnalysis = await Analysis.findOne({ tiktok_url });
  if (existingAnalysis) {
    logger.info('Returning cached analysis for URL', tiktok_url);
    return { ...existingAnalysis.toObject(), cached: true };
  }
  // Proceed with fresh analysis
} catch (error) {
  logger.warn('Database check failed, proceeding with fresh analysis', error);
  // Continue without cache check
}
```

## Testing Strategy

**For MVP, testing will be minimal and manual-focused to ship quickly.**

### Manual Testing Only

**Test the complete flow manually:**
1. Submit a real TikTok travel video URL
2. Verify video is downloaded and analyzed
3. Check locations are extracted correctly
4. Verify geocoding returns coordinates
5. Confirm results are saved to MongoDB
6. Test duplicate URL returns cached result
7. Verify frontend displays map pins correctly

**Tools:** Browser, Postman/curl for API testing, MongoDB Compass for database inspection

### Future Testing (Post-MVP)
- Add unit tests for validation and merging logic
- Add integration tests with mocked APIs
- Add automated error handling tests
