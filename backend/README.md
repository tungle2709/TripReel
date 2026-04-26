# TikTok Travel Analyzer - Backend

Backend service for analyzing TikTok travel videos using AI and mapping locations.

## Setup

### 1. Start MongoDB (Docker)

First, start the MongoDB Docker container:

```bash
cd ../database
docker-compose up -d
cd ../backend
```

Verify MongoDB is running:
```bash
docker ps
```

You should see `tiktok-travel-mongodb` container running.

**Access Mongo Express UI:** http://localhost:8081 (admin/admin123)

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your API keys:

```bash
cp .env.example .env
```

Required environment variables:
- `RAPIDAPI_KEY` - Your RapidAPI key for TikTok downloader
- `GOOGLE_MAPS_API_KEY` - Google Maps API key
- `GCP_PROJECT_ID` - Google Cloud Project ID
- `MONGODB_URI` - MongoDB connection string (default: mongodb://localhost:27017/tiktok-travel-analyzer)

### 3. Run the Server

```bash
# Development mode (with auto-reload)
npm run dev

# Production mode
npm start
```

Server will start on `http://localhost:3000`

**Note:** The server will automatically connect to MongoDB on startup. If MongoDB is not available, it will continue running with graceful degradation (no database persistence).

## Testing

### Test RapidAPI Integration with MongoDB

Start the server and use the test endpoint:

```bash
npm run dev
```

Then in another terminal:

```bash
curl -X POST http://localhost:3000/api/test-rapidapi \
  -H "Content-Type: application/json" \
  -d '{"tiktok_url": "https://www.tiktok.com/@mellicorreia/video/7566757358458785045"}'
```

This will:
1. Fetch video info from RapidAPI
2. Save to MongoDB
3. Return the saved document with `_id`

### Test Endpoint

```bash
POST http://localhost:3000/api/test-rapidapi
Content-Type: application/json

{
  "tiktok_url": "https://www.tiktok.com/@mellicorreia/video/7566757358458785045"
}
```

### Example with curl

```bash
curl -X POST http://localhost:3000/api/test-rapidapi \
  -H "Content-Type: application/json" \
  -d '{"tiktok_url": "https://www.tiktok.com/@mellicorreia/video/7566757358458785045?is_from_webapp=1&sender_device=pc&web_id=7632749028124591623"}'
```

### Expected Response

```json
{
  "success": true,
  "data": {
    "videoUrl": "https://v19.tiktokcdn.com/...",
    "author": "mellicorreia",
    "caption": "Video caption here",
    "metadata": {
      "videoid": "7566757358458785045",
      "region": "US",
      "cover": "https://..."
    }
  }
}
```

### Error Responses

**Missing URL:**
```json
{
  "success": false,
  "error": "MISSING_URL",
  "message": "tiktok_url is required in request body"
}
```

**Rate Limit Exceeded:**
```json
{
  "success": false,
  "error": "RATE_LIMIT_EXCEEDED",
  "message": "RapidAPI rate limit exceeded. Please try again later."
}
```

**Not a Video:**
```json
{
  "success": false,
  "error": "NOT_A_VIDEO",
  "message": "The provided URL does not point to a video"
}
```

## Project Structure

```
backend/
├── src/
│   ├── services/
│   │   └── rapidapi.service.js    # RapidAPI integration
│   └── index.js                    # Express server
├── .env.example                    # Environment variables template
├── .gitignore
├── package.json
└── README.md
```

## Next Steps

- [ ] Implement video download service
- [ ] Implement GCP AI Agent integration
- [ ] Implement Google Maps geocoding
- [ ] Implement MongoDB persistence
- [ ] Create full API endpoints
