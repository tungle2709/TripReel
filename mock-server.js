'use strict';
// Mock API server for frontend development (no backend needed)
// Run: node mock-server.js

const http = require('http');

const mockAnalyses = [
    {
        _id: '67a1b2c3d4e5f6g7h8i9j0k1',
        tiktok_url: 'https://www.tiktok.com/@user/video/1234567890',
        author: 'travel_creator',
        caption: 'Best hidden gems in Tokyo! #travel #japan #tokyo',
        timestamp: '2025-01-15T10:30:00Z',
        is_valid: true,
        locations: [
            {
                name: 'Senso-ji Temple',
                city: 'Tokyo',
                latitude: 35.7148,
                longitude: 139.7967,
                formatted_address: '2 Chome-3-1 Asakusa, Taito City, Tokyo 111-0032, Japan',
                mapped: true,
            },
            {
                name: 'Shibuya Crossing',
                city: 'Tokyo',
                latitude: 35.6595,
                longitude: 139.7004,
                formatted_address: 'Shibuya City, Tokyo, Japan',
                mapped: true,
            },
            {
                name: 'Shinjuku Gyoen',
                city: 'Tokyo',
                latitude: 35.6852,
                longitude: 139.7100,
                formatted_address: '11 Naitomachi, Shinjuku City, Tokyo 160-0014, Japan',
                mapped: true,
            },
        ],
        created_at: '2025-01-15T10:30:00Z',
        updated_at: '2025-01-15T10:30:00Z',
    },
    {
        _id: '67a1b2c3d4e5f6g7h8i9j0k2',
        tiktok_url: 'https://www.tiktok.com/@user/video/0987654321',
        author: 'bali_explorer',
        caption: 'Hidden beaches in Bali you NEED to visit ≡ƒÅû∩╕Å #bali #travel',
        timestamp: '2025-01-14T15:20:00Z',
        is_valid: true,
        locations: [
            {
                name: 'Seminyak Beach',
                city: 'Bali',
                latitude: -8.6919,
                longitude: 115.1681,
                formatted_address: 'Seminyak, Kuta, Badung Regency, Bali, Indonesia',
                mapped: true,
            },
            {
                name: 'Tanah Lot Temple',
                city: 'Bali',
                latitude: -8.6215,
                longitude: 115.0866,
                formatted_address: 'Beraban, Kediri, Tabanan Regency, Bali, Indonesia',
                mapped: true,
            },
        ],
        created_at: '2025-01-14T15:20:00Z',
        updated_at: '2025-01-14T15:20:00Z',
    },
];

const CORS_HEADERS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'application/json',
};

function send(res, status, body) {
    res.writeHead(status, CORS_HEADERS);
    res.end(JSON.stringify(body));
}

function readBody(req) {
    return new Promise((resolve) => {
        let data = '';
        req.on('data', chunk => data += chunk);
        req.on('end', () => {
            try { resolve(JSON.parse(data)); }
            catch { resolve({}); }
        });
    });
}

const server = http.createServer(async (req, res) => {
    // CORS preflight
    if (req.method === 'OPTIONS') {
        res.writeHead(204, CORS_HEADERS);
        res.end();
        return;
    }

    const url = req.url;

    // POST /api/analyze-video
    if (req.method === 'POST' && url === '/api/analyze-video') {
        const body = await readBody(req);
        console.log('[mock] analyze-video:', body.tiktok_url);

        // Simulate 2s processing delay
        await new Promise(r => setTimeout(r, 2000));

        // Return mock Tokyo result
        send(res, 200, {
            success: true,
            _id: '67a1b2c3d4e5f6g7h8i9j0k1',
            tiktok_url: body.tiktok_url,
            author: 'travel_creator',
            caption: 'Best hidden gems in Tokyo!',
            timestamp: '2025-01-15T10:30:00Z',
            is_valid: true,
            locations: [
                {
                    name: 'Senso-ji Temple',
                    city: 'Tokyo',
                    latitude: 35.7148,
                    longitude: 139.7967,
                    formatted_address: '2 Chome-3-1 Asakusa, Taito City, Tokyo 111-0032, Japan',
                    mapped: true,
                },
                {
                    name: 'Shibuya Crossing',
                    city: 'Tokyo',
                    latitude: 35.6595,
                    longitude: 139.7004,
                    formatted_address: 'Shibuya City, Tokyo, Japan',
                    mapped: true,
                },
            ],
            created_at: '2025-01-15T10:30:00Z',
            updated_at: '2025-01-15T10:30:00Z',
        });
        return;
    }

    // POST /api/analyze-image  (Google Vision mock)
    if (req.method === 'POST' && url === '/api/analyze-image') {
        console.log('[mock] analyze-image received');
        await new Promise(r => setTimeout(r, 2000));
        send(res, 200, {
            success: true,
            source: 'vision',
            author: 'Google Vision',
            caption: 'Landmark identified from uploaded image',
            is_valid: true,
            locations: [
                {
                    name: 'Eiffel Tower',
                    city: 'Paris',
                    latitude: 48.8584,
                    longitude: 2.2945,
                    formatted_address: 'Champ de Mars, 5 Av. Anatole France, 75007 Paris, France',
                    mapped: true,
                },
            ],
            created_at: new Date().toISOString(),
        });
        return;
    }

    // GET /api/analyses
    if (req.method === 'GET' && url.startsWith('/api/analyses')) {
        const idMatch = url.match(/^\/api\/analyses\/([^?]+)/);

        if (idMatch) {
            // GET /api/analyses/:id
            const found = mockAnalyses.find(a => a._id === idMatch[1]);
            if (found) {
                send(res, 200, { success: true, ...found });
            } else {
                send(res, 404, { success: false, error: 'NOT_FOUND', message: 'Analysis not found' });
            }
        } else {
            // GET /api/analyses
            send(res, 200, { success: true, count: mockAnalyses.length, analyses: mockAnalyses });
        }
        return;
    }

    send(res, 404, { success: false, error: 'NOT_FOUND', message: 'Route not found' });
});

server.listen(3001, () => {
    console.log('🚀 Mock API server running at http://localhost:3001');
    console.log('   POST /api/analyze-video  — returns mock Paris locations (2s delay)');
    console.log('   GET  /api/analyses       — returns 2 mock history entries');
    console.log('   POST /api/analyze-image  — returns mock Vision landmark result');
});
