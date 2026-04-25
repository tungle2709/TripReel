# Implementation Plan: TikTok Travel Video Analyzer

## Overview

This implementation plan focuses on MVP speed with a simple, sequential processing flow. The system uses Node.js + Express/Fastify backend, MongoDB for local persistence, and integrates with RapidAPI (video download), GCP AI Agent (video analysis), and Google Maps APIs (geocoding and visualization). Testing will be manual only for MVP.

## Tasks

### Backend Development

- [ ] 1. Set up backend project structure and environment configuration
  - Create backend directory structure (src/, config/, routes/, services/, models/)
  - Initialize Node.js project with package.json
  - Create .env.example file with required API keys (RAPIDAPI_KEY, GOOGLE_MAPS_API_KEY, GCP_PROJECT_ID, GCP_LOCATION, GCP_REASONING_ENGINE_ID, PORT, MONGODB_URI)
  - Create .gitignore to exclude node_modules, .env, and /tmp files
  - _Requirements: 1.1, 1.2, 10.4, 14.1_

- [ ] 2. Install backend dependencies and configure MongoDB
  - Install Express or Fastify, mongoose, axios, dotenv, cors, and logging library (winston or pino)
  - Set up MongoDB connection with connection string mongodb://localhost:27017/tiktok-travel-analyzer
  - Configure connection options (useNewUrlParser, useUnifiedTopology, serverSelectionTimeoutMS: 5000)
  - Implement graceful degradation if MongoDB connection fails (log error, continue without persistence)
  - _Requirements: 14.1, 14.2, 14.4, 14.5_

- [ ] 3. Create MongoDB schema and model
  - Define Mongoose schema for Analysis document with fields: tiktok_url (String, unique, indexed), author (String), caption (String), timestamp (Date), is_valid (Boolean), locations array (name, city, latitude, longitude, formatted_address, mapped)
  - Add timestamps option for created_at and updated_at fields
  - Create unique index on tiktok_url field during model initialization
  - Export Analysis model for use in services
  - _Requirements: 12.2, 12.3, 12.4, 12.6, 14.3_

- [ ] 4. Implement RapidAPI video ingestion service
  - Create service function to encode TikTok URL and send GET request to RapidAPI endpoint
  - Add required headers: Content-Type, x-rapidapi-host, x-rapidapi-key from environment variables
  - Parse JSON response and extract video URL from "video" array first element
  - Extract description from "description" array and author from "author" array
  - Handle errors: rate limit exceeded (return 429), invalid URL (return 400), is_video false (return 400)
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.9, 1.10, 10.1_

- [ ] 5. Implement video download and cleanup
  - Download video from CDN URL to local /tmp directory using axios with stream
  - Store video with unique filename (timestamp + random string)
  - Implement cleanup function to delete video file from /tmp after upload
  - Use try-finally block to ensure cleanup happens even on error
  - Handle errors: disk space full (return 507), permission denied (return 500), download failed (return 502)
  - _Requirements: 1.6, 1.8, 9.1, 9.2, 9.3_

- [ ] 6. Implement GCP AI Agent integration for video analysis
  - Create service function to upload video file to GCP AI Agent Reasoning Engine endpoint
  - Send POST request to https://us-west1-aiplatform.googleapis.com/v1/projects/{PROJECT_ID}/locations/{LOCATION}/reasoningEngines/{ENGINE_ID}:query
  - Include video file, caption, and task: "analyze_travel_video" in request body
  - Parse JSON response to extract is_valid and locations array (name, city fields)
  - Handle errors: upload failed (return 502), processing timeout (return 504), invalid response format (return 502)
  - _Requirements: 1.7, 2.1, 2.2, 2.3, 2.4, 2.5, 3.1, 3.2, 3.3, 3.4, 10.2_

- [ ] 7. Implement Google Maps Places API geocoding service
  - Create service function to geocode location using Google Maps Places API REST endpoint
  - Send GET request with query parameters: input (location name + city), inputtype (textquery), fields (formatted_address,geometry), key (API key)
  - Parse response to extract latitude, longitude, and formatted_address from candidates array
  - Handle errors: ZERO_RESULTS (mark as unmapped), OVER_QUERY_LIMIT (log and mark unmapped), INVALID_REQUEST (log and mark unmapped), network error (log and mark unmapped)
  - Return location object with mapped: true/false flag
  - _Requirements: 5.1, 5.2, 5.3, 5.4, 10.3_

- [ ] 8. Implement sequential orchestration service
  - Create orchestrator function that coordinates Master_Agent and Mapper_Worker calls
  - Call Master_Agent (GCP AI Agent) first and parse JSON response
  - If is_valid is false, halt processing and return error to frontend
  - For each location in locations array, call Mapper_Worker (Google Maps API) sequentially
  - Wait for each geocoding call to complete before processing next location
  - Merge Master_Agent response with all Mapper_Worker coordinates into single JSON document
  - Include original TikTok URL, author, caption, and timestamp in merged response
  - Log errors for failed geocoding calls but continue processing remaining locations
  - _Requirements: 4.1, 4.2, 4.3, 4.4, 7.1, 7.2, 7.3, 10.3, 10.4, 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7_

- [ ] 9. Implement MongoDB persistence and caching
  - Before processing new video, check if tiktok_url already exists in MongoDB
  - If exists, return cached analysis with cached: true flag
  - After orchestration completes, save merged JSON document to MongoDB
  - Handle duplicate key error by returning existing analysis
  - Handle write errors by logging and returning analysis without saving (graceful degradation)
  - Return saved document with MongoDB _id field
  - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6_

- [ ] 10. Create POST /api/analyze-video endpoint
  - Create Express/Fastify route handler for POST /api/analyze-video
  - Enable CORS for frontend communication
  - Validate request body contains tiktok_url field (return 400 if missing)
  - Call orchestration service with TikTok URL
  - Return JSON response with success: true and analysis data (match mock API format)
  - Handle errors and return appropriate HTTP status codes with error messages
  - _Requirements: 7.4, 7.5, 11.7_

- [ ] 11. Create GET /api/analyses and GET /api/analyses/:id endpoints
  - Create GET /api/analyses route to retrieve all saved analyses from MongoDB
  - Enable CORS for frontend communication
  - Support query parameters: limit (default 50) and skip (default 0) for pagination
  - Sort results by created_at in descending order (newest first)
  - Return JSON with success: true, count, and analyses array (match mock API format)
  - Create GET /api/analyses/:id route to retrieve single analysis by MongoDB _id
  - Return 404 if analysis not found
  - _Requirements: 13.1, 13.2, 13.3_

- [ ] 12. Backend checkpoint - Test API endpoints manually
  - Use Postman or curl to test POST /api/analyze-video with real TikTok URL
  - Verify video download, AI analysis, geocoding, and MongoDB save
  - Test GET /api/analyses returns list of analyses
  - Test GET /api/analyses/:id returns single analysis
  - Test duplicate URL returns cached result
  - Verify error handling for invalid URLs and rate limits
  - Ensure all tests pass, ask the user if questions arise.

### Frontend Development (Can be done in parallel with backend)

- [ ] 13. Create mock API server for frontend development
  - Create mock-server.js file with Express server
  - Install express and cors dependencies
  - Implement POST /api/analyze-video endpoint with 2-second delay and mock response
  - Implement GET /api/analyses endpoint with mock data (2 sample analyses)
  - Implement GET /api/analyses/:id endpoint with mock data
  - Run mock server on http://localhost:3000
  - _Note: Frontend developers can use this while backend is being built_

- [ ] 14. Create frontend project structure
  - Initialize frontend project (React, Vue, or vanilla HTML/CSS/JS)
  - Install Google Maps JavaScript API library
  - Create .env file for Google Maps API key and backend API URL (http://localhost:3000/api)
  - Set up basic HTML structure with map container and form for TikTok URL input
  - _Requirements: 8.1_

- [ ] 15. Implement Google Maps 2D integration
  - Initialize Google Maps 2D with default center and zoom level
  - Add map type controls for standard and satellite views
  - Create function to add markers for each location with valid coordinates
  - Add info windows to display location name and formatted_address on marker click
  - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5_

- [ ] 16. Implement frontend form and API integration
  - Create form with input field for TikTok URL and submit button
  - On form submit, send POST request to backend API_URL/analyze-video endpoint
  - Display loading indicator during processing (simulate 2+ seconds with mock server)
  - On success, parse response and render map pins for each location
  - Display error messages if backend returns error
  - Test with mock server first, then switch to real backend
  - _Requirements: 7.6, 8.3_

- [ ] 17. Implement frontend analysis history view
  - Create UI component to display list of previously analyzed videos
  - On page load, fetch analyses from GET API_URL/analyses endpoint
  - Display each analysis with title (author + caption) and timestamp
  - On click, load analysis and render locations on map
  - Test with mock server first, then switch to real backend
  - _Requirements: 13.4, 13.5_

- [ ] 18. Frontend checkpoint - Test with mock server
  - Verify form submission works with mock API
  - Verify map displays mock locations correctly
  - Verify analysis history loads and displays mock data
  - Verify error handling displays error messages
  - Test satellite/standard map view toggle

### Integration Testing

- [ ] 19. Final integration - Connect frontend to real backend
  - Update frontend API_URL environment variable to point to real backend
  - Test complete flow: submit TikTok URL → video download → AI analysis → geocoding → save to MongoDB → display on map
  - Test duplicate URL returns cached result
  - Test analysis history loads real data from MongoDB
  - Verify error handling for invalid URLs and rate limits
  - Verify MongoDB persistence using MongoDB Compass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- This is an MVP implementation focused on speed - no automated tests, no Critic Worker, no advanced retry logic
- Manual testing only using browser, Postman/curl, and MongoDB Compass
- All tasks reference specific requirements for traceability
- Checkpoints ensure incremental validation at key milestones
- Sequential processing keeps implementation simple and predictable
