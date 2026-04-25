# TikTok Travel Video Analyzer - Next.js

This application analyzes TikTok travel videos and displays the mentioned locations on an interactive Google Map.

## Tech Stack

- **Next.js 14** - React framework with App Router
- **TypeScript** - Type safety
- **Tailwind CSS** - Styling
- **Google Maps JavaScript API** - Map visualization

## Getting Started

1. Install dependencies:
```bash
npm install
```

2. Configure environment variables in `.env.local`:
```
NEXT_PUBLIC_API_URL=http://localhost:3000/api
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=your_google_maps_api_key
```

3. Run the development server:
```bash
npm run dev
```

4. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Features

- Analyze TikTok videos for travel locations
- Interactive Google Maps with custom markers
- Location sidebar with details
- Analysis history
- Map/Satellite view toggle
- Responsive design

## Project Structure

```
app/
  ├── layout.tsx       # Root layout with Google Maps script
  ├── page.tsx         # Main page component
  └── globals.css      # Global styles

components/
  ├── MapView.tsx          # Google Maps integration
  ├── LocationSidebar.tsx  # Sidebar with tabs
  ├── LocationCard.tsx     # Individual location card
  ├── FABButton.tsx        # Floating action button
  └── UrlModal.tsx         # URL input modal
```

## Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm start` - Start production server
- `npm run lint` - Run ESLint
