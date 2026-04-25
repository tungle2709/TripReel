# Running the Application

## Both Servers Are Currently Running! ✅

### Backend Mock Server
- **Port:** 3000
- **URL:** http://localhost:3000
- **Status:** Running
- **Endpoints:**
  - `POST /api/analyze-video` - Analyzes TikTok video (returns mock Tokyo locations)
  - `GET /api/analyses` - Returns analysis history

### Frontend Next.js Server
- **Port:** 3001
- **URL:** http://localhost:3001
- **Status:** Running
- **Framework:** Next.js 14 with App Router

## How to Access

Open your browser and go to:
**http://localhost:3001**

## How to Test

1. Click the blue "+" button (FAB) in the bottom-right corner
2. Paste any TikTok URL (the mock server will return sample Tokyo locations)
3. Wait 2 seconds for the "analysis" to complete
4. View the locations on the map and in the sidebar
5. Click on markers or location cards to see details
6. Check the "History" tab to see past analyses

## To Stop the Servers

Run these commands in your terminal:
```bash
# Stop the mock server (Ctrl+C in the terminal running it)
# Stop Next.js (Ctrl+C in the terminal running it)
```

Or use Kiro to stop the processes.

## To Restart

```bash
# Terminal 1 - Start mock API server
cd BearHacks2026
node mock-server.js

# Terminal 2 - Start Next.js frontend
cd BearHacks2026/frontend
npm run dev
```

## Features Working

✅ Next.js App Router
✅ Google Maps integration
✅ Location markers with labels (A, B, C...)
✅ Location sidebar with tabs
✅ Analysis history
✅ Map/Satellite toggle
✅ URL input modal
✅ Mock API integration
✅ Responsive design
