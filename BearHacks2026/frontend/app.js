'use strict';

// ΓöÇΓöÇ Config ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
const API_BASE_URL = 'http://localhost:3000/api';

// ΓöÇΓöÇ State ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
let map;
let markers = [];
let infoWindow;
let activeIndex = null;

// ΓöÇΓöÇ Map init ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
function initMap() {
    map = new google.maps.Map(document.getElementById('map'), {
        center: { lat: 20, lng: 10 },
        zoom: 2,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: true,
    });

    infoWindow = new google.maps.InfoWindow();

    setupListeners();
    loadHistory();
}

// ΓöÇΓöÇ Event listeners ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
function setupListeners() {
    document.getElementById('analyze-btn').addEventListener('click', analyzeVideo);

    document.getElementById('tiktok-url').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') analyzeVideo();
    });

    document.querySelectorAll('.tab').forEach(tab => {
        tab.addEventListener('click', () => switchTab(tab.dataset.tab));
    });

    document.querySelectorAll('.map-type-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            map.setMapTypeId(btn.dataset.type);
            document.querySelectorAll('.map-type-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
        });
    });
}

// ΓöÇΓöÇ Tab switching ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
function switchTab(name) {
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === name));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.toggle('active', c.id === `${name}-tab`));
}

// ΓöÇΓöÇ Analyze ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
async function analyzeVideo() {
    const input = document.getElementById('tiktok-url');
    const btn   = document.getElementById('analyze-btn');
    const url   = input.value.trim();

    if (!url) {
        input.classList.add('error-input');
        showError('Please enter a TikTok URL');
        return;
    }

    input.classList.remove('error-input');
    hideError();
    setLoading(true, btn);
    setLocationsList('<div class="status-msg"><div class="icon">ΓÅ│</div>Analyzing video, this may take a momentΓÇª</div>');

    try {
        // POST /api/analyze-video  (design doc endpoint)
        const res  = await fetch(`${API_BASE_URL}/analyze-video`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ tiktok_url: url }),
        });

        const data = await res.json();

        if (!data.success) {
            // Map error codes from design doc
            const msg = {
                NOT_TRAVEL_VIDEO:    'This video does not contain travel recommendations or location showcases.',
                RATE_LIMIT_EXCEEDED: 'RapidAPI rate limit exceeded. Please try again later.',
                NOT_FOUND:           'Analysis not found.',
            }[data.error] || data.message || 'Analysis failed.';
            throw new Error(msg);
        }

        renderAnalysis(data);
        loadHistory();
        input.value = '';

    } catch (err) {
        showError(err.message);
        setLocationsList('<div class="status-msg"><div class="icon">Γ¥î</div>Analysis failed. Check the error above.</div>');
    } finally {
        setLoading(false, btn);
    }
}

// ΓöÇΓöÇ Render analysis ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
function renderAnalysis(data) {
    clearMarkers();
    activeIndex = null;

    // Video meta bar
    const metaEl     = document.getElementById('video-meta');
    const authorEl   = document.getElementById('meta-author');
    const captionEl  = document.getElementById('meta-caption');
    const cachedEl   = document.getElementById('cached-badge');

    authorEl.textContent  = data.author  ? `@${data.author}` : 'Unknown creator';
    captionEl.textContent = data.caption || '';
    cachedEl.style.display = data.cached ? 'inline-block' : 'none';
    metaEl.style.display  = 'block';

    if (!data.is_valid) {
        setLocationsList('<div class="status-msg"><div class="icon">≡ƒÜ½</div>This video does not contain travel content.</div>');
        return;
    }

    const locations = data.locations || [];

    if (locations.length === 0) {
        setLocationsList('<div class="status-msg"><div class="icon">≡ƒôì</div>No locations were found in this video.</div>');
        return;
    }

    // Build cards + markers
    const listEl = document.getElementById('locations-list');
    listEl.innerHTML = '';

    const bounds = new google.maps.LatLngBounds();
    let mappedCount = 0;

    locations.forEach((loc, i) => {
        // Design doc: latitude / longitude directly on location object
        const hasCords = loc.mapped && typeof loc.latitude === 'number' && typeof loc.longitude === 'number';

        // Card
        const card = buildCard(loc, i, hasCords);
        listEl.appendChild(card);

        // Marker
        if (hasCords) {
            const marker = buildMarker(loc, i);
            markers.push(marker);
            bounds.extend(marker.getPosition());
            mappedCount++;

            card.addEventListener('click', () => selectLocation(i));
        }
    });

    if (mappedCount > 0) {
        map.fitBounds(bounds);
        // Auto-select first mapped location
        const firstMapped = locations.findIndex(l => l.mapped && typeof l.latitude === 'number');
        if (firstMapped !== -1) selectLocation(firstMapped);
    }
}

// ΓöÇΓöÇ Location card ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
function buildCard(loc, index, hasCords) {
    const label = String.fromCharCode(65 + index);
    const card  = document.createElement('div');
    card.className = `location-card${hasCords ? '' : ' unmapped'}`;
    card.dataset.index = index;

    card.innerHTML = `
        <div class="card-header">
            <div class="location-label">${label}</div>
            <div class="location-name">${loc.name || 'Unknown location'}</div>
        </div>
        <div class="location-city">${loc.city || ''}</div>
        ${loc.formatted_address ? `<div class="location-address">${loc.formatted_address}</div>` : ''}
        ${!hasCords ? '<div class="unmapped-tag">ΓÜá Could not be mapped</div>' : ''}
    `;

    return card;
}

// ΓöÇΓöÇ Marker ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
function buildMarker(loc, index) {
    const label = String.fromCharCode(65 + index);

    const marker = new google.maps.Marker({
        position: { lat: loc.latitude, lng: loc.longitude },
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
        const card = document.querySelector(`.location-card[data-index="${index}"]`);
        if (card) card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });

    return marker;
}

// ΓöÇΓöÇ Select location ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
function selectLocation(index) {
    activeIndex = index;

    // Highlight card
    document.querySelectorAll('.location-card').forEach((c, i) => {
        c.classList.toggle('active', i === index);
    });

    const marker = markers[index];
    if (!marker) return;

    map.panTo(marker.getPosition());
    map.setZoom(15);

    // Info window
    const loc = document.querySelector(`.location-card[data-index="${index}"]`);
    const name = loc ? loc.querySelector('.location-name').textContent : '';
    const addr = loc ? (loc.querySelector('.location-address') || {}).textContent || '' : '';

    infoWindow.setContent(`
        <div style="font-family:Arial,sans-serif;max-width:220px">
            <div style="font-weight:600;font-size:14px;margin-bottom:4px">${name}</div>
            ${addr ? `<div style="font-size:12px;color:#5f6368">${addr}</div>` : ''}
        </div>
    `);
    infoWindow.open(map, marker);
}

// ΓöÇΓöÇ History ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
async function loadHistory() {
    try {
        // GET /api/analyses  (design doc endpoint)
        const res  = await fetch(`${API_BASE_URL}/analyses`);
        const data = await res.json();

        const list = document.getElementById('history-list');

        // Design doc response: { success, count, analyses: [...] }
        const analyses = data.analyses || [];

        if (!analyses.length) {
            list.innerHTML = '<div class="status-msg"><div class="icon">≡ƒòÉ</div>No analysis history yet</div>';
            return;
        }

        list.innerHTML = '';
        analyses.forEach(a => list.appendChild(buildHistoryItem(a)));

    } catch {
        // Backend not running yet ΓÇö silently ignore
        document.getElementById('history-list').innerHTML =
            '<div class="status-msg"><div class="icon">≡ƒöî</div>Backend not connected</div>';
    }
}

function buildHistoryItem(analysis) {
    const item = document.createElement('div');
    item.className = 'history-item';

    const date  = new Date(analysis.created_at || analysis.timestamp);
    const count = (analysis.locations || []).length;

    item.innerHTML = `
        <div class="history-author">@${analysis.author || 'unknown'}</div>
        <div class="history-caption">${analysis.caption || '(no caption)'}</div>
        <div class="history-meta">${count} location${count !== 1 ? 's' : ''} ┬╖ ${date.toLocaleDateString()}</div>
    `;

    item.addEventListener('click', () => {
        renderAnalysis(analysis);
        switchTab('locations');
    });

    return item;
}

// ΓöÇΓöÇ Helpers ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
function clearMarkers() {
    markers.forEach(m => m.setMap(null));
    markers = [];
    infoWindow && infoWindow.close();
    document.getElementById('video-meta').style.display = 'none';
}

function setLoading(loading, btn) {
    btn.disabled = loading;
    btn.innerHTML = loading
        ? '<span class="spinner"></span>AnalyzingΓÇª'
        : 'Analyze';
}

function setLocationsList(html) {
    document.getElementById('locations-list').innerHTML = html;
}

function showError(msg) {
    const el = document.getElementById('error-banner');
    el.textContent = msg;
    el.style.display = 'block';
}

function hideError() {
    document.getElementById('error-banner').style.display = 'none';
}

window.initMap = initMap;
