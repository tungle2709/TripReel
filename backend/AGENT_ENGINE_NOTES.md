# Agent Engine Integration Notes

## Current Status

The ADK agent has been deployed to Vertex AI Agent Engine:
- Reasoning Engine ID: `8442542859273371648`
- Project: `352917183666`
- Location: `us-west1`

Current backend configuration comes from:
- `GCP_PROJECT_ID`
- `GCP_LOCATION`
- `GCP_REASONING_ENGINE_ID`
- `GOOGLE_APPLICATION_CREDENTIALS`
- `GCP_STORAGE_BUCKET` or `GCP_VERTEX_STAGING_BUCKET` only when analyzing large local files that do not have a source video URL

## Correct REST API Approach

ADK agents on Agent Engine are called through the Agent Engine operation wrapper. For this backend, use:

```text
POST https://LOCATION-aiplatform.googleapis.com/v1/projects/PROJECT_ID/locations/LOCATION/reasoningEngines/RESOURCE_ID:streamQuery?alt=sse
```

with this request shape:

```json
{
  "class_method": "async_stream_query",
  "input": {
    "user_id": "tiktok-travel-analyzer",
    "message": {
      "role": "user",
      "parts": [
        { "text": "Analyze this TikTok travel video..." },
        {
          "inlineData": {
            "mimeType": "video/mp4",
            "data": "BASE64_VIDEO_BYTES"
          }
        }
      ]
    }
  }
}
```

`session_id` is optional. If omitted, Agent Engine creates a managed session for the query.

## Video Size Handling

Agent Engine rejects oversized inline payloads. The backend keeps small videos inline. For larger TikTok videos, it uses the RapidAPI CDN video URL as `fileData`:

```json
{
  "fileData": {
    "mimeType": "video/mp4",
    "fileUri": "https://example-cdn/video.mp4"
  }
}
```

If a large video is local-only and has no source URL, the backend can upload it to GCS and send this media part instead:

```json
{
  "fileData": {
    "mimeType": "video/mp4",
    "fileUri": "gs://adk-staging-352917183666/tiktok-travel-analyzer/video.mp4"
  }
}
```

Temporary GCS objects are deleted after the Agent Engine response returns.

## Recommendation

Keep the ADK agent on Agent Engine and call `async_stream_query` directly from Node.js. This avoids a Python bridge service while still using the real deployed AI pipeline.

## Test Commands

From `backend/`:

```bash
node test-reasoning-engine.js
```

Then test the full video path:

```bash
curl -X POST http://localhost:3000/api/test-ai-analysis \
  -H "Content-Type: application/json" \
  -d "{\"tiktok_url\":\"YOUR_TIKTOK_URL\"}"
```
