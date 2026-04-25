# Requirements Document

## Introduction

The TikTok Travel Video Analyzer is a local-first MVP that processes TikTok travel videos to extract location information and map coordinates. The system runs a Node.js backend locally on the user's machine, which orchestrates API calls and returns results directly via HTTP. Video analysis is offloaded to Google Cloud Platform's AI Agent Reasoning Engine for processing. The system uses a master orchestrator pattern with sequential processing to analyze video content, validate travel recommendations, and geocode locations. Analysis results are persisted locally using MongoDB for retrieval and historical viewing. Review and pricing analysis (Critic Worker) is optional for the initial MVP and can be added in future versions.

## Glossary

- **System**: The complete TikTok Travel Video Analyzer pipeline
- **Frontend**: The client-side user interface
- **Backend**: The Node.js backend running locally on the user's machine
- **MongoDB**: Local NoSQL database for persisting analysis results
- **Orchestrator_Service**: The backend component that coordinates agent calls and API requests sequentially
- **Master_Agent**: The multimodal LLM agent (gemini-2.5-flash) that validates and extracts location data from videos
- **Mapper_Worker**: A direct REST API call to Google Maps Places API for geocoding (not an AI agent)
- **Critic_Worker**: (OPTIONAL for MVP) An independent LLM agent (gemini-2.5-flash) that gathers reviews and pricing using GoogleSearchTool
- **Ingestion_Layer**: The component responsible for fetching and preparing video data
- **RapidAPI_Endpoint**: The external API service (tiktok-downloader-download-tiktok-videos-without-watermark.p.rapidapi.com) used to retrieve TikTok video URLs without watermarks
- **AI_Agent_Endpoint**: The GCP AI agent (Reasoning Engine) endpoint for video analysis
- **Google_Maps_API**: Google Maps API 2D used for map visualization in the Frontend
- **Travel_Video**: A TikTok video that contains travel recommendations or location showcases
- **Location_Entry**: A single location extracted from a video with associated metadata

## Tools and Resources

### Required API Keys and Credentials

- **RapidAPI Key** (x-rapidapi-key): For TikTok video downloader API access
- **Google Cloud Project Credentials** for:
  - GCP AI Agent (Reasoning Engine) access
  - Google Maps Places API key
  - Google Maps JavaScript API key (for frontend 2D maps)
- **Google Search API Access** (OPTIONAL for MVP): Native to GCP AI agent for Critic Agent web search

### Required APIs and Services

- **RapidAPI**: tiktok-downloader-download-tiktok-videos-without-watermark.p.rapidapi.com
- **GCP AI Agent Reasoning Engine**: https://us-west1-aiplatform.googleapis.com/v1/projects/bearhacks2026-494413/locations/us-west1/reasoningEngines/5224720925517152256:query
- **Google Maps Places API (REST)**: For geocoding location names to coordinates
- **Google Maps JavaScript API**: For frontend map rendering
- **Google Search Tool** (OPTIONAL for MVP): Native to GCP AI agent for review gathering

### Development Tools

- **Node.js**: For backend development and local server runtime
- **Node.js HTTP client libraries**: axios, node-fetch, or similar for API requests
- **MongoDB Community Edition**: Local NoSQL database for data persistence
- **MongoDB Node.js driver**: mongoose or mongodb for database operations
- **Frontend Framework**: With Google Maps integration support

## Requirements

### Requirement 1: Video Ingestion

**User Story:** As a user, I want to submit a TikTok URL, so that the system can retrieve and prepare the video for analysis.

#### Acceptance Criteria

1. WHEN the Frontend submits a TikTok URL, THE Backend SHALL encode the URL and send an HTTP GET request to https://tiktok-downloader-download-tiktok-videos-without-watermark.p.rapidapi.com/rich_response/index?url={encoded_tiktok_url}
2. THE Backend SHALL include the following headers in the RapidAPI request: Content-Type application/json, x-rapidapi-host tiktok-downloader-download-tiktok-videos-without-watermark.p.rapidapi.com, and x-rapidapi-key with the user's API key
3. WHEN the RapidAPI_Endpoint responds, THE Ingestion_Layer SHALL parse the JSON response and extract the video URL from the "video" array first element
4. THE Ingestion_Layer SHALL extract the description from the "description" array first element for caption text
5. THE Ingestion_Layer SHALL extract the author from the "author" array first element for creator username
6. WHEN the video URL is extracted, THE Ingestion_Layer SHALL download the video from the CDN to local /tmp directory
7. WHEN the video download completes, THE Ingestion_Layer SHALL send the video file to the AI_Agent_Endpoint at https://us-west1-aiplatform.googleapis.com/v1/projects/bearhacks2026-494413/locations/us-west1/reasoningEngines/5224720925517152256:query
8. WHEN the upload to AI_Agent_Endpoint completes, THE Ingestion_Layer SHALL immediately delete the video file from local /tmp
9. IF the RapidAPI_Endpoint returns an error, THEN THE Backend SHALL return a descriptive error message to the Frontend
10. IF the response "is_video" field is false, THEN THE Backend SHALL return an error indicating the URL does not point to a video

### Requirement 2: Travel Video Validation

**User Story:** As a system operator, I want to filter out non-travel videos, so that processing resources are not wasted on irrelevant content.

#### Acceptance Criteria

1. WHEN a video is sent to the AI_Agent_Endpoint, THE Master_Agent SHALL analyze the video content and caption using gemini-2.5-flash model
2. THE Master_Agent SHALL use multimodal analysis only without any external tools
3. THE Master_Agent SHALL determine whether the video contains travel recommendations or location showcases
4. IF the video is not a travel video, THEN THE Master_Agent SHALL return JSON with is_valid set to false and halt the pipeline
5. WHEN the video is validated as a travel video, THE Master_Agent SHALL set is_valid to true and proceed to location extraction

### Requirement 3: Location Extraction

**User Story:** As a user, I want the system to identify all locations mentioned in the video, so that I can discover travel destinations.

#### Acceptance Criteria

1. WHEN the Master_Agent validates a travel video, THE Master_Agent SHALL extract the name and city of every location mentioned or shown
2. THE Master_Agent SHALL analyze both visual content and text caption for location information
3. WHEN location extraction completes, THE Master_Agent SHALL output JSON with is_valid true and a locations array containing Location_Entry items with name and city fields
4. IF no locations are found, THEN THE Master_Agent SHALL return JSON with is_valid true and an empty locations array

### Requirement 4: Sequential Location Processing

**User Story:** As a system operator, I want to process locations one at a time, so that the MVP implementation is simple and reliable.

#### Acceptance Criteria

1. WHEN the Master_Agent outputs a locations array, THE Orchestrator_Service SHALL parse the JSON response
2. FOR ALL Location_Entry items in the locations array, THE Orchestrator_Service SHALL invoke Mapper_Worker (REST API call) sequentially
3. THE Orchestrator_Service SHALL wait for each Mapper_Worker call to complete before processing the next location
4. WHEN any worker fails, THE Orchestrator_Service SHALL log the error and continue processing remaining locations

### Requirement 5: Location Geocoding

**User Story:** As a user, I want to see exact map coordinates for each location, so that I can visualize destinations on a map.

#### Acceptance Criteria

1. WHEN the Orchestrator_Service invokes Mapper_Worker for a Location_Entry, THE Orchestrator_Service SHALL send an HTTP request to Google Maps Places API REST endpoint with the location name and city
2. WHEN the Google Maps Places API responds, THE Orchestrator_Service SHALL parse the response and extract latitude, longitude, and formatted_address
3. THE Orchestrator_Service SHALL store the geocoding results for merging with other worker results
4. IF the Google Maps Places API returns no results, THEN THE Orchestrator_Service SHALL mark that location as unmapped

### Requirement 6: Review and Pricing Analysis (OPTIONAL for MVP)

**User Story:** As a user, I want to see recent reviews and budget estimates for each location, so that I can make informed travel decisions.

**Note:** This requirement is optional for MVP and can be implemented in a future version.

#### Acceptance Criteria

1. WHEN the Orchestrator_Service invokes Critic_Worker for a Location_Entry, THE Critic_Worker SHALL use gemini-2.5-flash model with native GoogleSearchTool to find recent reviews
2. THE Critic_Worker SHALL search for menu prices and budget information using GoogleSearchTool
3. WHEN search results are gathered, THE Critic_Worker SHALL generate a summary of internet consensus and budget estimate
4. THE Critic_Worker SHALL format budget estimates using a standardized scale (e.g., "$", "$", "$$", "$$")
5. THE Critic_Worker SHALL return JSON with review_summary and budget_estimate fields to the Orchestrator_Service

### Requirement 7: Result Merging and Response

**User Story:** As a user, I want analysis results saved locally and returned directly, so that I can see them immediately and access them later.

#### Acceptance Criteria

1. WHEN all sequential Mapper_Worker calls complete, THE Orchestrator_Service SHALL merge the Master_Agent response with all Mapper_Worker coordinates
2. THE Orchestrator_Service SHALL construct a single JSON document containing all location data for the analyzed video
3. THE Orchestrator_Service SHALL include the original TikTok URL, creator caption, and timestamp in the JSON response
4. WHEN the JSON document is constructed, THE Backend SHALL save the analysis result to MongoDB before returning the response
5. WHEN the JSON document is constructed, THE Backend SHALL return the JSON response directly to the Frontend via HTTP
6. THE Frontend SHALL receive and display the location data with map pins immediately upon receiving the response

### Requirement 8: Frontend Map Display

**User Story:** As a user, I want to see map pins for discovered locations, so that I can visualize travel destinations.

#### Acceptance Criteria

1. THE Frontend SHALL use Google Maps API 2D for map visualization
2. THE Frontend SHALL support satellite map view in addition to standard map view
3. WHEN the Frontend receives the analysis response, THE Frontend SHALL render map pins for each location with valid coordinates on the Google Maps 2D interface
4. THE Frontend SHALL display location names and addresses for each pin
5. THE Frontend SHALL allow users to toggle between standard and satellite map views

### Requirement 9: Memory Management

**User Story:** As a system operator, I want to minimize temporary storage usage, so that the local system remains clean and efficient.

#### Acceptance Criteria

1. WHEN the Ingestion_Layer downloads a video file, THE Ingestion_Layer SHALL store it in the local /tmp directory
2. THE Ingestion_Layer SHALL delete the video file from /tmp immediately after sending to the AI_Agent_Endpoint
3. THE Backend SHALL process video analysis results without storing the video file beyond the upload step

### Requirement 10: Error Handling

**User Story:** As a system operator, I want basic error handling, so that the system fails gracefully.

#### Acceptance Criteria

1. IF the RapidAPI_Endpoint rate limit is exceeded, THEN THE Backend SHALL return a rate limit error to the Frontend
2. IF the AI_Agent_Endpoint upload fails, THEN THE Ingestion_Layer SHALL return an error to the Frontend
3. IF the Google Maps Places API returns an error, THEN THE Orchestrator_Service SHALL log the error and mark that location as unmapped
4. WHEN any component encounters an error, THE System SHALL log the error with sufficient context for debugging

### Requirement 11: Backend Orchestration Flow

**User Story:** As a system operator, I want a clear orchestration flow, so that agents and APIs are called in the correct sequence.

#### Acceptance Criteria

1. WHEN a video analysis request is received, THE Orchestrator_Service SHALL call Master_Agent first
2. WHEN the Master_Agent returns a response, THE Orchestrator_Service SHALL parse the JSON response to extract the locations array
3. IF the Master_Agent returns is_valid false, THEN THE Orchestrator_Service SHALL halt processing and return an error to the Frontend
4. FOR ALL Location_Entry items in the locations array, THE Orchestrator_Service SHALL invoke Mapper_Worker (REST API call to Google Maps Places API) sequentially
5. THE Orchestrator_Service SHALL wait for each Mapper_Worker call to complete before processing the next location
6. WHEN all sequential calls complete, THE Orchestrator_Service SHALL merge results from Master_Agent and all Mapper_Worker calls
7. WHEN merging is complete, THE Orchestrator_Service SHALL return the merged JSON document to the Frontend via HTTP

### Requirement 12: Data Persistence with MongoDB

**User Story:** As a user, I want my analyzed videos saved locally, so that I can view them later without re-processing.

#### Acceptance Criteria

1. WHEN the Backend successfully completes video analysis, THE Backend SHALL save the analysis result to the local MongoDB database
2. THE Backend SHALL store the following fields in MongoDB: tiktok_url, author, caption, timestamp, is_valid, and locations array with coordinates
3. THE Backend SHALL assign a unique ID (_id) to each analysis document
4. THE Backend SHALL create a unique index on the tiktok_url field to prevent duplicate analyses
5. IF a TikTok URL has already been analyzed, THE Backend SHALL return the existing analysis from MongoDB without re-processing
6. THE Backend SHALL store created_at and updated_at timestamps for each document

### Requirement 13: Retrieve Analysis History

**User Story:** As a user, I want to view previously analyzed videos, so that I can revisit travel locations.

#### Acceptance Criteria

1. THE Backend SHALL provide a GET /analyses endpoint to retrieve all saved analyses
2. THE Backend SHALL return analyses sorted by timestamp in descending order (newest first)
3. THE Backend SHALL return the complete analysis document including all location data
4. THE Frontend SHALL display a list of previously analyzed videos with thumbnails or titles
5. WHEN a user selects a previous analysis, THE Frontend SHALL display the locations on the map

### Requirement 14: MongoDB Connection and Configuration

**User Story:** As a system operator, I want reliable database connectivity, so that data persistence works consistently.

#### Acceptance Criteria

1. THE Backend SHALL connect to MongoDB at mongodb://localhost:27017/tiktok-travel-analyzer on startup
2. THE Backend SHALL use database name "tiktok-travel-analyzer" and collection name "analyses"
3. THE Backend SHALL create the unique index on tiktok_url field during initialization
4. IF MongoDB connection fails, THE Backend SHALL log the error and continue running (graceful degradation)
5. IF MongoDB is unavailable, THE Backend SHALL still return analysis results without saving them
