# Travel Video Analyzer ADK Agent

This is a Google ADK (Agent Development Kit) agent that analyzes TikTok travel videos to extract location recommendations.

## Setup

### Prerequisites
- Python 3.10 or higher
- Google Cloud Project with billing enabled
- Google API Key from [AI Studio](https://aistudio.google.com/)

### Installation

1. Create and activate a virtual environment:
```bash
python -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate
```

2. Install dependencies:
```bash
pip install -r requirements.txt
```

3. Create `.env` file:
```bash
cp .env.example .env
```

4. Add your Google API Key to `.env`:
- Visit https://aistudio.google.com/
- Click "Get API Key" → "Create API key"
- Import your GCP project (352917183666)
- Copy the API key and paste it in `.env`

## Local Testing

### CLI Mode
```bash
adk run .
```

### Web UI Mode
```bash
adk web
```

## Deployment to Vertex AI

### Option 1: Deploy as Reasoning Engine

1. Enable required APIs:
```bash
gcloud services enable aiplatform.googleapis.com
gcloud services enable cloudresourcemanager.googleapis.com
```

2. Deploy the agent:
```bash
adk deploy
```

3. Note the Reasoning Engine ID from the output

### Option 2: Deploy to Cloud Run

1. Build and deploy:
```bash
adk deploy --target cloud-run
```

2. Note the Cloud Run URL from the output

## Usage

The agent expects input in the following format:

```json
{
  "video": "base64_encoded_video_string",
  "caption": "Video caption from TikTok",
  "task": "analyze_travel_video"
}
```

Response format:

```json
{
  "is_valid": true,
  "reason": "Valid travel recommendations found.",
  "locations": [
    {
      "name": "Location Name",
      "city": "City Name",
      "notes": "Specific context or review from the video"
    }
  ]
}
```

## Integration with Node.js Backend

After deployment, update your Node.js backend `.env` file with:
- `GCP_REASONING_ENGINE_ID`: The ID from deployment
- Or `CLOUD_RUN_URL`: The Cloud Run URL

The backend service (`backend/src/services/gcp-ai-agent.service.js`) will automatically use the deployed agent.

## Troubleshooting

### Cloud Resource Manager API Error
If you see "Cloud Resource Manager API has not been used", enable it:
```bash
gcloud services enable cloudresourcemanager.googleapis.com --project=352917183666
```

### Permission Denied
Ensure your service account has the following roles:
- Vertex AI User
- Storage Object Viewer (if using Cloud Storage)

### Agent Not Found (404)
Make sure you're using the correct:
- Project ID: 352917183666
- Location: us-west1
- Reasoning Engine ID from deployment output
