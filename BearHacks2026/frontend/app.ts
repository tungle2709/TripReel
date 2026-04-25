// Type definitions
interface Location {
  name: string;
  city?: string;
  formatted_address?: string;
  latitude?: number;
  longitude?: number;
  mapped: boolean;
}

interface AnalysisData {
  success: boolean;
  author?: string;
  caption?: string;
  cached?: boolean;
  is_valid: boolean;
  locations?: Location[];
  error?: string;
  message?: string;
  created_at?: string;
  timestamp?: string;
}

interface HistoryResponse {
  success: boolean;
  count: number;
  analyses: AnalysisData[];
}

// Configuration
const API_BASE_URL = 'http://localhost:3000/api';

// State
let map: google.maps.Map;
let markers: google.maps.Marker[] = [];
let infoWindow: google.maps.InfoWindow;
let activeIndex: number | null = null;
let currentLocations: Location[] = [];
let placesService: google.maps.places.PlacesService;

// DOM Elements
const getElement = <T extends HTMLElement>(id: string): T => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Element with id "${id}" not found`);
  return element as T;
};

// Map initialization
function initMap(): void {
  map = new google.maps.Map(getElement('map'), {
    center: { lat: 20, lng: 10 },
    zoom: 2,
    mapTypeControl: false,
    streetViewControl: false,
    fullscreenControl: false,
  });

  infoWindow = new google.maps.InfoWindow();
  placesService = new google.maps.places.PlacesService(map);

  setupListeners();
  setupResizers();
  setupFullscreen();
  loadHistory();
}

// Event listeners
function setupListeners(): void {
  getElement<HTMLButtonElement>('analyze-btn').addEventListener('click', analyzeVideo);

  getElement<HTMLInputElement>('tiktok-url').addEventListener('keypress', (e: KeyboardEvent) => {
    if (e.key === 'Enter') analyzeVideo();
  });

  document.querySelectorAll<HTMLElement>('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const tabName = tab.dataset.tab;
      if (tabName) switchTab(tabName);
    });
  });

  document.querySelectorAll<HTMLButtonElement>('.map-type-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const mapType = btn.dataset.type as google.maps.MapTypeId;
      if (mapType) {
        map.setMapTypeId(mapType);
        document.querySelectorAll('.map-type-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
      }
    });
  });
}

// Tab switching
function switchTab(name: string): void {
  document.querySelectorAll('.tab').forEach(t => 
    t.classList.toggle('active', (t as HTMLElement).dataset.tab === name)
  );
  document.querySelectorAll('.tab-content').forEach(c => 
    c.classList.toggle('active', c.id === `${name}-tab`)
  );
}

// Analyze video
async function analyzeVideo(): Promise<void> {
  const input = getElement<HTMLInputElement>('tiktok-url');
  const btn = getElement<HTMLButtonElement>('analyze-btn');
  const url = input.value.trim();

  if (!url) {
    input.classList.add('error-input');
    showError('Please enter a TikTok URL');
    return;
  }

  input.classList.remove('error-input');
  hideError();
  setLoading(true, btn);
  setLocationsList('<div class="status-msg"><div class="icon">⏳</div>Analyzing video, this may take a moment…</div>');

  try {
    const res = await fetch(`${API_BASE_URL}/analyze-video`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tiktok_url: url }),
    });

    const data: AnalysisData = await res.json();

    if (!data.success) {
      const errorMessages: Record<string, string> = {
        NOT_TRAVEL_VIDEO: 'This video does not contain travel recommendations or location showcases.',
        RATE_LIMIT_EXCEEDED: 'RapidAPI rate limit exceeded. Please try again later.',
        NOT_FOUND: 'Analysis not found.',
      };
      const msg = (data.error && errorMessages[data.error]) || data.message || 'Analysis failed.';
      throw new Error(msg);
    }

    renderAnalysis(data);
    loadHistory();
    input.value = '';

  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : 'Analysis failed.';
    showError(errorMessage);
    setLocationsList('<div class="status-msg"><div class="icon">⚠️</div>Analysis failed. Check the error above.</div>');
  } finally {
    setLoading(false, btn);
  }
}

// Render analysis
function renderAnalysis(data: AnalysisData): void {
  clearMarkers();
  activeIndex = null;

  // Video meta bar
  const metaEl = getElement('video-meta');
  const authorEl = getElement('meta-author');
  const captionEl = getElement('meta-caption');
  const cachedEl = getElement('cached-badge');

  authorEl.textContent = data.author ? `@${data.author}` : 'Unknown creator';
  captionEl.textContent = data.caption || '';
  cachedEl.style.display = data.cached ? 'inline-block' : 'none';
  metaEl.style.display = 'block';

  if (!data.is_valid) {
    setLocationsList('<div class="status-msg"><div class="icon">🚫</div>This video does not contain travel content.</div>');
    return;
  }

  const locations = data.locations || [];
  currentLocations = locations;

  if (locations.length === 0) {
    setLocationsList('<div class="status-msg"><div class="icon">📍</div>No locations were found in this video.</div>');
    return;
  }

  // Build cards + markers
  const listEl = getElement('locations-list');
  listEl.innerHTML = '';

  const bounds = new google.maps.LatLngBounds();
  let mappedCount = 0;

  locations.forEach((loc, i) => {
    const hasCords = loc.mapped && 
                     typeof loc.latitude === 'number' && 
                     typeof loc.longitude === 'number';

    // Card
    const card = buildCard(loc, i, hasCords);
    listEl.appendChild(card);

    // Marker
    if (hasCords && loc.latitude !== undefined && loc.longitude !== undefined) {
      const marker = buildMarker(loc, i, loc.latitude, loc.longitude);
      markers.push(marker);
      bounds.extend(marker.getPosition()!);
      mappedCount++;

      card.addEventListener('click', () => selectLocation(i));
    }
  });

  if (mappedCount > 0) {
    map.fitBounds(bounds);
    // Auto-select first mapped location
    const firstMapped = locations.findIndex(l => 
      l.mapped && typeof l.latitude === 'number'
    );
    if (firstMapped !== -1) selectLocation(firstMapped);
  }
}

// Location card
function buildCard(loc: Location, index: number, hasCords: boolean): HTMLDivElement {
  const label = String.fromCharCode(65 + index);
  const card = document.createElement('div');
  card.className = `location-card${hasCords ? '' : ' unmapped'}`;
  card.dataset.index = String(index);

  card.innerHTML = `
    <div class="card-header">
      <div class="location-label">${label}</div>
      <div class="location-name">${loc.name || 'Unknown location'}</div>
    </div>
    <div class="location-city">${loc.city || ''}</div>
    ${loc.formatted_address ? `<div class="location-address">${loc.formatted_address}</div>` : ''}
    ${!hasCords ? '<div class="unmapped-tag">⚠ Could not be mapped</div>' : ''}
  `;

  return card;
}

// Marker
function buildMarker(loc: Location, index: number, lat: number, lng: number): google.maps.Marker {
  const label = String.fromCharCode(65 + index);

  const marker = new google.maps.Marker({
    position: { lat, lng },
    map,
    label: { text: label, color: '#fff', fontSize: '13px', fontWeight: 'bold' },
    icon: {
      path: 'M10 27c-.2 0-.2 0-.5-1-.3-.8-.7-2-1.6-3.5-1-1.5-2-2.7-3-3.8-2.2-2.8-3.9-5-3.9-8.8C1 4.9 5 1 10 1s9 4 9 8.9c0 3.9-1.8 6-4 8.8-1 1.2-1.9 2.4-2.8 3.8-1 1.5-1.4 2.7-1.6 3.5-.3 1-.4 1-.6 1Z',
      fillColor: '#EA4335',
      fillOpacity: 1,
      strokeColor: '#C5221F',
      strokeWeight: 1,
      scale: 1.2,
      anchor: new google.maps.Point(10, 27),
      labelOrigin: new google.maps.Point(10, 9),
    },
  });

  marker.addListener('click', () => {
    selectLocation(index);
    // Scroll card into view
    const card = document.querySelector<HTMLElement>(`.location-card[data-index="${index}"]`);
    if (card) card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });

  return marker;
}

// Select location
function selectLocation(index: number): void {
  activeIndex = index;

  // Highlight card
  document.querySelectorAll('.location-card').forEach((c, i) => {
    c.classList.toggle('active', i === index);
  });

  const marker = markers[index];
  if (!marker) return;

  const position = marker.getPosition();
  if (position) {
    map.panTo(position);
    map.setZoom(17);
  }

  // Info window
  const cardEl = document.querySelector<HTMLElement>(`.location-card[data-index="${index}"]`);
  const name = cardEl?.querySelector('.location-name')?.textContent || '';
  const addr = cardEl?.querySelector('.location-address')?.textContent || '';

  infoWindow.setContent(`
    <div style="font-family:Arial,sans-serif;max-width:220px">
      <div style="font-weight:600;font-size:14px;margin-bottom:4px">${name}</div>
      ${addr ? `<div style="font-size:12px;color:#5f6368">${addr}</div>` : ''}
    </div>
  `);
  infoWindow.open(map, marker);

  // Update location name display at top left of map
  const locationNameDisplay = getElement('location-name-display');
  locationNameDisplay.textContent = name;
  locationNameDisplay.classList.add('visible');

  // Load reviews for this location
  const location = currentLocations[index];
  if (location) {
    loadReviews(location);
  }
}

// History
async function loadHistory(): Promise<void> {
  try {
    const res = await fetch(`${API_BASE_URL}/analyses`);
    const data: HistoryResponse = await res.json();

    const list = getElement('history-list');
    const analyses = data.analyses || [];

    if (!analyses.length) {
      list.innerHTML = '<div class="status-msg"><div class="icon">📋</div>No analysis history yet</div>';
      return;
    }

    list.innerHTML = '';
    analyses.forEach(a => list.appendChild(buildHistoryItem(a)));

  } catch {
    // Backend not running yet — silently ignore
    getElement('history-list').innerHTML =
      '<div class="status-msg"><div class="icon">🔌</div>Backend not connected</div>';
  }
}

function buildHistoryItem(analysis: AnalysisData): HTMLDivElement {
  const item = document.createElement('div');
  item.className = 'history-item';

  const date = new Date(analysis.created_at || analysis.timestamp || Date.now());
  const count = (analysis.locations || []).length;

  item.innerHTML = `
    <div class="history-author">@${analysis.author || 'unknown'}</div>
    <div class="history-caption">${analysis.caption || '(no caption)'}</div>
    <div class="history-meta">${count} location${count !== 1 ? 's' : ''} · ${date.toLocaleDateString()}</div>
  `;

  item.addEventListener('click', () => {
    renderAnalysis(analysis);
    switchTab('locations');
  });

  return item;
}

// Helper functions
function clearMarkers(): void {
  markers.forEach(m => m.setMap(null));
  markers = [];
  if (infoWindow) infoWindow.close();
  getElement('video-meta').style.display = 'none';
  
  // Hide location name display
  const locationNameDisplay = getElement('location-name-display');
  locationNameDisplay.classList.remove('visible');
}

function setLoading(loading: boolean, btn: HTMLButtonElement): void {
  btn.disabled = loading;
  btn.innerHTML = loading
    ? '<span class="spinner"></span>Analyzing…'
    : 'Analyze';
}

function setLocationsList(html: string): void {
  getElement('locations-list').innerHTML = html;
}

function showError(msg: string): void {
  const el = getElement('error-banner');
  el.textContent = msg;
  el.style.display = 'block';
}

function hideError(): void {
  getElement('error-banner').style.display = 'none';
}

// Resizable panels
function setupResizers(): void {
  const leftResizer = getElement('left-resizer');
  const rightResizer = getElement('right-resizer');
  const sidebar = document.querySelector('.sidebar') as HTMLElement;
  const reviewsPanel = document.querySelector('.reviews-panel') as HTMLElement;

  if (!sidebar || !reviewsPanel) return;

  let isResizing = false;
  let currentResizer: HTMLElement | null = null;

  const startResize = (e: MouseEvent, resizer: HTMLElement, panel: HTMLElement, isLeft: boolean) => {
    isResizing = true;
    currentResizer = resizer;
    resizer.classList.add('resizing');
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const startX = e.clientX;
    const startWidth = panel.offsetWidth;

    const doResize = (e: MouseEvent) => {
      if (!isResizing) return;
      const delta = isLeft ? e.clientX - startX : startX - e.clientX;
      const newWidth = Math.max(200, Math.min(600, startWidth + delta));
      panel.style.width = `${newWidth}px`;
    };

    const stopResize = () => {
      isResizing = false;
      if (currentResizer) {
        currentResizer.classList.remove('resizing');
        currentResizer = null;
      }
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      document.removeEventListener('mousemove', doResize);
      document.removeEventListener('mouseup', stopResize);
    };

    document.addEventListener('mousemove', doResize);
    document.addEventListener('mouseup', stopResize);
  };

  leftResizer.addEventListener('mousedown', (e) => startResize(e, leftResizer, sidebar, true));
  rightResizer.addEventListener('mousedown', (e) => startResize(e, rightResizer, reviewsPanel, false));
}

// Fullscreen toggle
function setupFullscreen(): void {
  const fullscreenBtn = getElement<HTMLButtonElement>('fullscreen-btn');
  const mapContainer = getElement<HTMLElement>('map-container');
  const fullscreenIcon = getElement('fullscreen-icon');
  const minimizeIcon = getElement('minimize-icon');

  fullscreenBtn.addEventListener('click', () => {
    const isFullscreen = mapContainer.classList.contains('fullscreen');
    
    if (isFullscreen) {
      mapContainer.classList.remove('fullscreen');
      fullscreenIcon.style.display = 'block';
      minimizeIcon.style.display = 'none';
    } else {
      mapContainer.classList.add('fullscreen');
      fullscreenIcon.style.display = 'none';
      minimizeIcon.style.display = 'block';
    }

    // Trigger map resize
    google.maps.event.trigger(map, 'resize');
  });
}

// Load Google reviews for a location
function loadReviews(location: Location): void {
  const reviewsContent = getElement('reviews-content');
  
  if (!location.latitude || !location.longitude) {
    reviewsContent.innerHTML = '<div class="no-reviews"><div class="icon">⚠️</div><div>Location coordinates not available</div></div>';
    return;
  }

  reviewsContent.innerHTML = '<div class="status-msg"><div class="icon">⏳</div>Loading reviews...</div>';

  const request: google.maps.places.TextSearchRequest = {
    location: new google.maps.LatLng(location.latitude, location.longitude),
    radius: 50,
    query: location.name,
  };

  placesService.textSearch(request, (results, status) => {
    if (status === google.maps.places.PlacesServiceStatus.OK && results && results[0]) {
      const placeId = results[0].place_id;
      if (!placeId) {
        showNoReviews();
        return;
      }

      placesService.getDetails(
        { placeId, fields: ['name', 'rating', 'reviews', 'user_ratings_total'] },
        (place, detailStatus) => {
          if (detailStatus === google.maps.places.PlacesServiceStatus.OK && place) {
            displayReviews(place);
          } else {
            showNoReviews();
          }
        }
      );
    } else {
      showNoReviews();
    }
  });
}

function displayReviews(place: google.maps.places.PlaceResult): void {
  const reviewsContent = getElement('reviews-content');
  const reviews = place.reviews || [];

  if (reviews.length === 0) {
    showNoReviews();
    return;
  }

  let html = '';
  
  if (place.rating) {
    html += `
      <div style="padding: 12px; background: #f8f9fa; border-radius: 8px; margin-bottom: 16px;">
        <div style="font-size: 24px; font-weight: 600; color: #202124; margin-bottom: 4px;">${place.rating.toFixed(1)} ⭐</div>
        <div style="font-size: 12px; color: #5f6368;">${place.user_ratings_total || 0} reviews</div>
      </div>
    `;
  }

  reviews.slice(0, 5).forEach(review => {
    const initial = review.author_name?.charAt(0).toUpperCase() || '?';
    const rating = review.rating || 0;
    const stars = Array.from({ length: 5 }, (_, i) => 
      `<span class="star${i < rating ? '' : ' empty'}">★</span>`
    ).join('');
    
    const relativeTime = review.relative_time_description || '';
    
    html += `
      <div class="review-item">
        <div class="review-header">
          <div class="review-avatar">${initial}</div>
          <div class="review-author">
            <div class="review-author-name">${review.author_name || 'Anonymous'}</div>
            <div class="review-date">${relativeTime}</div>
          </div>
        </div>
        <div class="review-rating">${stars}</div>
        <div class="review-text">${review.text || 'No review text'}</div>
      </div>
    `;
  });

  reviewsContent.innerHTML = html;
}

function showNoReviews(): void {
  const reviewsContent = getElement('reviews-content');
  reviewsContent.innerHTML = '<div class="no-reviews"><div class="icon">📝</div><div>No reviews available for this location</div></div>';
}

// Expose initMap to global scope for Google Maps callback
// Override any placeholder and ensure it's available
(window as any).initMap = initMap;

// If Google Maps is already loaded, initialize immediately
if (typeof google !== 'undefined' && google.maps) {
  initMap();
}

export {}; // Make this file a module
