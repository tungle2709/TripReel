# Running the Application

## Prerequisites

1. Node.js v20.12.2 or higher
2. npm installed
3. Google Maps API key (contact team for the key)

## Setup Instructions

### 1. Install Dependencies

```bash
cd frontend
npm install
```

### 2. Configure Environment Variables

Create a `.env.local` file in the `frontend` folder:

```bash
cd frontend
cp .env.local.example .env.local
```

Edit `.env.local` and add your Google Maps API key:

```env
# Google Maps
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=your_api_key_here

# API Base URL
NEXT_PUBLIC_API_URL=http://localhost:3001/api
```

**Note:** Contact your team lead for the Google Maps API key.

### 3. Start the Servers

You need to run TWO servers:

**Terminal 1 - Mock API Server:**
```bash
node mock-server.js
```
- Runs on: http://localhost:3001
- Provides mock TikTok analysis data

**Terminal 2 - Next.js Frontend:**
```bash
cd frontend
npm run dev
```
- Runs on: http://localhost:3000
- The main application

### 4. Access the Application

Open your browser and go to: **http://localhost:3000**

## How to Use

### Basic Features
1. Paste a TikTok URL in the input field
2. Click "Analyze" (mock server returns sample Tokyo locations)
3. View locations on the map with labeled markers (A, B, C...)
4. Click markers or location cards to see details
5. Switch between "Locations" and "History" tabs
6. Toggle between Map and Satellite views

### Neighbourhood Discovery 🗺️
1. After analyzing a video, click the **"🗺️ Discover Neighbourhood"** button (bottom-right of map)
2. Select place types you want to explore (restaurants, ATMs, parks, etc.)
3. Adjust the density slider (1-10) to control how many places to show
4. Click **"Apply"**
5. Colored markers will appear on the map showing nearby places
6. Click any marker to see place details (name, rating, address)

### GPS Routing 🧭
1. Select a location from the sidebar
2. Click the routing button to get directions from your current location
3. View the route on the map

## Features

✅ Next.js 14 with App Router
✅ Google Maps integration with Places API
✅ Neighbourhood Discovery with 14 place types
✅ GPS routing from user location
✅ Location markers with labels
✅ Location sidebar with tabs
✅ Analysis history
✅ Map/Satellite toggle
✅ Responsive design
✅ Mock API for development

## Troubleshooting

### Google Maps not loading
- Check that `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` is set in `.env.local`
- Verify the API key has Places API enabled
- Check browser console for errors

### Neighbourhood markers not showing
- Open browser console (F12) to see debug logs
- Verify Places API is enabled for your API key
- Check if you're being rate limited

### Mock server connection failed
- Ensure mock server is running on port 3001
- Check `NEXT_PUBLIC_API_URL` in `.env.local`

## Stopping the Servers

Press `Ctrl+C` in each terminal window to stop the servers.
