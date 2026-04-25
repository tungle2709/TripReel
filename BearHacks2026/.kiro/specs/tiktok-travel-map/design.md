# Design Document: TikTok Travel Map Frontend

## Overview

A Next.js (TypeScript) frontend for a multi-agent pipeline that extracts travel locations from TikTok videos and visualizes them as interactive map pins. The UI features a dark, futuristic aesthetic with a full-screen map, a left-panel location list, and a floating action button that triggers the extraction workflow. All updates are real-time via Firestore listeners.

The frontend is responsible for three concerns: triggering the backend pipeline via a REST call, listening to Firestore for live location data, and rendering that data on an interactive Google Map with a synchronized sidebar list.

---

## Architecture

```mermaid
graph TD
    User -->|Pastes TikTok URL| FAB[FAB + Modal]
    FAB -->|POST /api/process-video| Backend[GCP Cloud Run Backend]
    Backend -->|Writes enriched locations| Firestore[(Firestore\ndestinations collection)]
    Firestore -->|onSnapshot listener| Store[Zustand Store]
    Store -->|Reactive state| MapView[Map Component\nGoogle Maps]
    Store -->|Reactive state| Sidebar[Location Sidebar]
    MapView -->|Pin click| Store
    Store -->|Selected location| Sidebar
```

---

## Sequence Diagrams

### URL Submission Flow

```mermaid
sequenceDiagram
    participant U as User
    participant M as Modal
    participant API as /api/process-video
    participant FS as Firestore

    U->>M: Clicks FAB
    M->>U: Opens URL input modal
    U->>M: Pastes TikTok URL, clicks Extract
    M->>API: POST { url }
    API-->>M: 200 OK (pipeline started async)
    M->>U: Shows "Processing..." state, closes modal
    FS-->>U: onSnapshot fires as locations arrive
```

### Real-Time Location Update Flow

```mermaid
sequenceDiagram
    participant FS as Firestore
    participant Hook as useLocations hook
    participant Store as Zustand Store
    participant Map as MapComponent
    participant List as LocationList

    FS->>Hook: onSnapshot(collection change)
    Hook->>Store: setLocations(newDocs)
    Store->>Map: locations[] updated → pins re-render
    Store->>List: locations[] updated → list re-renders
```

---

## Components and Interfaces

### AppShell

**Purpose**: Root layout. Renders the full-screen map behind the sidebar and FAB overlay.

**Interface**:
```typescript
// No props — top-level layout component
export default function AppShell(): JSX.Element
```

**Responsibilities**:
- Establishes the CSS grid/flex layout (map fills viewport, sidebar overlays left edge)
- Renders `<MapView>`, `<LocationSidebar>`, `<FABButton>`, `<UrlModal>`

---

### MapView

**Purpose**: Renders the Google Map and drops animated pins for each location.

**Interface**:
```typescript
interface MapViewProps {
  locations: Location[]
  selectedId: string | null
  onPinClick: (id: string) => void
}
```

**Responsibilities**:
- Initializes Google Maps JS API via `@vis.gl/react-google-maps`
- Renders a `<AdvancedMarker>` per location with drop animation
- Highlights the selected pin
- Auto-fits bounds when new locations arrive

---

### LocationSidebar

**Purpose**: Left panel listing all extracted locations with metadata.

**Interface**:
```typescript
interface LocationSidebarProps {
  locations: Location[]
  selectedId: string | null
  onSelect: (id: string) => void
}
```

**Responsibilities**:
- Renders a scrollable `<LocationCard>` list
- Highlights the active card matching `selectedId`
- Animates new cards in with a slide-in transition

---

### LocationCard

**Purpose**: Single location entry in the sidebar.

**Interface**:
```typescript
interface LocationCardProps {
  location: Location
  isSelected: boolean
  onClick: () => void
}
```

**Responsibilities**:
- Displays name, address, budget estimate, review summary
- Applies neon-accent border when selected
- Truncates long review summaries with expand toggle

---

### FABButton

**Purpose**: Floating action button (bottom-right) that opens the URL modal.

**Interface**:
```typescript
interface FABButtonProps {
  onClick: () => void
  disabled?: boolean
}
```

---

### UrlModal

**Purpose**: Modal overlay for pasting a TikTok URL and triggering extraction.

**Interface**:
```typescript
interface UrlModalProps {
  isOpen: boolean
  onClose: () => void
  onSubmit: (url: string) => Promise<void>
}
```

**Responsibilities**:
- Validates URL format before enabling submit
- Shows loading spinner during API call
- Displays error message on API failure
- Closes on success, leaving "Processing..." toast visible

---

## Data Models

### Location (Firestore document shape)

```typescript
interface Location {
  id: string              // Firestore document ID
  name: string            // e.g. "Nishiki Market"
  city: string            // e.g. "Kyoto"
  address: string         // Formatted address from Maps API
  coordinates: {
    lat: number
    lng: number
  }
  budget: string          // e.g. "$" | "$$" | "$$$"
  consensus: string       // Review summary from Gemini Critic
  notes: string           // Master Agent's video notes
  createdAt: Timestamp
}
```

**Validation Rules**:
- `coordinates.lat` must be in range [-90, 90]
- `coordinates.lng` must be in range [-180, 180]
- `name` and `address` must be non-empty strings
- `budget` must match `/^\$+$/`

### AppState (Zustand store shape)

```typescript
interface AppState {
  locations: Location[]
  selectedId: string | null
  isModalOpen: boolean
  isProcessing: boolean
  error: string | null

  // Actions
  setLocations: (locations: Location[]) => void
  selectLocation: (id: string | null) => void
  openModal: () => void
  closeModal: () => void
  setProcessing: (v: boolean) => void
  setError: (msg: string | null) => void
}
```

---

## Key Functions with Formal Specifications

### useLocations()

```typescript
function useLocations(): Location[]
```

**Preconditions**:
- Firestore client is initialized
- `destinations` collection exists (or will be created on first write)

**Postconditions**:
- Returns live-synced array of `Location` objects ordered by `createdAt` desc
- Calls `store.setLocations()` on every snapshot change
- Unsubscribes the Firestore listener on component unmount

**Loop Invariants**: N/A (event-driven, not iterative)

---

### submitUrl()

```typescript
async function submitUrl(url: string): Promise<void>
```

**Preconditions**:
- `url` matches TikTok URL pattern (`/tiktok\.com\//`)
- No other submission is currently in-flight (`isProcessing === false`)

**Postconditions**:
- Sets `isProcessing = true` before fetch, `false` after settlement
- On HTTP 200: closes modal, shows success toast
- On HTTP 4xx/5xx: sets `error` in store, keeps modal open
- Does not mutate Firestore directly (backend owns writes)

---

### fitMapBounds()

```typescript
function fitMapBounds(map: google.maps.Map, locations: Location[]): void
```

**Preconditions**:
- `map` is a fully initialized `google.maps.Map` instance
- `locations` is non-empty

**Postconditions**:
- Map viewport is adjusted so all pins are visible with padding
- If `locations.length === 1`, map zooms to level 14 centered on that pin
- No mutations to `locations` array

---

### validateTikTokUrl()

```typescript
function validateTikTokUrl(url: string): boolean
```

**Preconditions**:
- `url` is a defined string (may be empty)

**Postconditions**:
- Returns `true` if and only if `url` contains `tiktok.com/` and is a valid URL
- No side effects

---

## Algorithmic Pseudocode

### Real-Time Firestore Listener Setup

```pascal
PROCEDURE useLocations()
  OUTPUT: locations[]

  SEQUENCE
    store ← useAppStore()

    ON component mount DO
      unsubscribe ← firestore
        .collection("destinations")
        .orderBy("createdAt", "desc")
        .onSnapshot(snapshot)
          FOR each docChange IN snapshot.docChanges() DO
            IF docChange.type IN ["added", "modified", "removed"] THEN
              locations ← snapshot.docs.map(doc → { id: doc.id, ...doc.data() })
              store.setLocations(locations)
            END IF
          END FOR
        END onSnapshot
    END ON

    ON component unmount DO
      unsubscribe()
    END ON

    RETURN store.locations
  END SEQUENCE
END PROCEDURE
```

### URL Submission with Optimistic UI

```pascal
PROCEDURE submitUrl(url)
  INPUT: url (String)
  OUTPUT: void (side effects: store mutations, API call)

  SEQUENCE
    IF NOT validateTikTokUrl(url) THEN
      store.setError("Invalid TikTok URL")
      RETURN
    END IF

    store.setProcessing(true)
    store.setError(null)

    TRY
      response ← await POST("/api/process-video", { url })

      IF response.status = 200 THEN
        store.closeModal()
        showToast("Processing video — pins will appear shortly")
      ELSE
        errorBody ← await response.json()
        store.setError(errorBody.message OR "Extraction failed")
      END IF

    CATCH networkError
      store.setError("Network error — please try again")
    FINALLY
      store.setProcessing(false)
    END TRY
  END SEQUENCE
END PROCEDURE
```

### Map Bounds Fitting

```pascal
PROCEDURE fitMapBounds(map, locations)
  INPUT: map (Google Maps instance), locations (Location[])

  SEQUENCE
    IF locations.length = 0 THEN RETURN END IF

    IF locations.length = 1 THEN
      map.setCenter(locations[0].coordinates)
      map.setZoom(14)
      RETURN
    END IF

    bounds ← new LatLngBounds()

    FOR each loc IN locations DO
      bounds.extend(loc.coordinates)
    END FOR

    map.fitBounds(bounds, padding: 80)
  END SEQUENCE
END PROCEDURE
```

---

## Example Usage

```typescript
// Root page — wires everything together
export default function HomePage() {
  const locations = useLocations()           // Firestore live sync
  const { selectedId, selectLocation,
          isModalOpen, openModal } = useAppStore()

  return (
    <AppShell>
      <MapView
        locations={locations}
        selectedId={selectedId}
        onPinClick={selectLocation}
      />
      <LocationSidebar
        locations={locations}
        selectedId={selectedId}
        onSelect={selectLocation}
      />
      <FABButton onClick={openModal} />
      <UrlModal
        isOpen={isModalOpen}
        onClose={useAppStore.getState().closeModal}
        onSubmit={submitUrl}
      />
    </AppShell>
  )
}
```

---

## Correctness Properties

- For all locations `l` in the store, `l.coordinates.lat` ∈ [-90, 90] and `l.coordinates.lng` ∈ [-180, 180]
- The Firestore listener is active if and only if the component is mounted; it is always unsubscribed on unmount
- `isProcessing` is `true` if and only if a `submitUrl` call is in-flight
- A pin exists on the map if and only if its corresponding `Location` exists in the store
- `selectedId` is either `null` or a valid `id` present in `locations[]`
- `fitMapBounds` is called if and only if `locations.length > 0` after a snapshot update

---

## Error Handling

### Scenario 1: Backend returns non-travel video error

**Condition**: `/api/process-video` returns `{ error: "Not a travel video" }`
**Response**: Modal stays open, error message displayed below input field
**Recovery**: User can paste a different URL

### Scenario 2: Firestore listener disconnects

**Condition**: Network interruption causes snapshot listener to fail
**Response**: `onSnapshot` error callback fires; toast shown: "Live updates paused — reconnecting"
**Recovery**: Firestore SDK auto-reconnects; listener resumes transparently

### Scenario 3: Google Maps API fails to load

**Condition**: Maps JS API script fails (quota exceeded, key invalid)
**Response**: Map container shows fallback message: "Map unavailable"
**Recovery**: Sidebar list remains fully functional; locations still display

### Scenario 4: Invalid TikTok URL submitted

**Condition**: `validateTikTokUrl()` returns `false`
**Response**: Submit button stays disabled; inline validation message shown
**Recovery**: User corrects the URL

---

## Testing Strategy

### Unit Testing

- `validateTikTokUrl()`: test valid URLs, invalid URLs, empty string, non-TikTok URLs
- `fitMapBounds()`: test single location (zoom 14), multiple locations (fitBounds), empty array (no-op)
- `submitUrl()`: mock fetch, assert store state transitions for success/error/network failure paths
- Zustand store actions: assert each action produces correct state shape

### Property-Based Testing

**Library**: fast-check

- For any array of `Location` objects with valid coordinates, `fitMapBounds` never throws
- For any string input, `validateTikTokUrl` always returns a boolean (never throws)
- For any `Location[]`, the store's `setLocations` action is idempotent when called twice with the same array

### Integration Testing

- `useLocations` hook: mock Firestore `onSnapshot`, assert store updates on added/modified/removed events
- `UrlModal` submit flow: render modal, fill input, submit, assert loading state then success/error state

---

## Performance Considerations

- Map markers use `AdvancedMarker` (not legacy `Marker`) to avoid deprecation and support clustering
- If location count exceeds ~50, use `@googlemaps/markerclusterer` to prevent pin overlap
- Firestore listener uses `onSnapshot` with collection-level query (not document polling) — single persistent WebSocket connection
- Sidebar list uses `React.memo` on `LocationCard` to prevent re-renders when unrelated state changes
- Map `fitBounds` is debounced (100ms) to avoid thrashing during rapid batch writes

---

## Security Considerations

- Google Maps API key is restricted to HTTP referrer (Vercel domain) in GCP Console
- Firestore security rules allow read-only access from the frontend; all writes go through the authenticated backend service account
- TikTok URLs are validated client-side before submission and sanitized server-side before passing to RapidAPI
- No user PII is stored; Firestore documents contain only location metadata

---

## Dependencies

| Package | Purpose |
|---|---|
| `@vis.gl/react-google-maps` | Google Maps React wrapper |
| `firebase` | Firestore client SDK (real-time listener) |
| `zustand` | Lightweight client state management |
| `@googlemaps/markerclusterer` | Pin clustering for large location sets |
| `next` | Framework (App Router) |
| `typescript` | Type safety |
