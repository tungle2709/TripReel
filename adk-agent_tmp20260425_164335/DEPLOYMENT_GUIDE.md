# ADK Agent Deployment Guide

## Step-by-Step Deployment Instructions

### Step 1: Setup Local Environment

1. **Navigate to the adk-agent directory:**
```bash
cd adk-agent
```

2. **Create virtual environment:**
```bash
python -m venv .venv
```

3. **Activate virtual environment:**
- Windows: `.venv\Scripts\activate`
- Linux/Mac: `source .venv/bin/activate`

4. **Install ADK:**
```bash
pip install google-adk
```

### Step 2: Get Google API Key

1. Visit [Google AI Studio](https://aistudio.google.com/)
2. Click "Get API Key" in the bottom left
3. Click "Create API key"
4. Name it: `travel-video-analyzer-key`
5. Click "Import Project" and select project ID: `352917183666`
6. Click "Create Key"
7. Copy the API key

### Step 3: Configure Environment

1. **Create `.env` file:**
```bash
cp .env.example .env
```

2. **Edit `.env` and add your API key:**
```
GOOGLE_API_KEY=your_copied_api_key_here
GCP_PROJECT_ID=352917183666
GCP_LOCATION=us-west1
```

### Step 4: Test Locally (Optional)

**Test in CLI mode:**
```bash
adk run .
```

Try asking: "Analyze this video about Montreal restaurants"

**Test in Web UI:**
```bash
adk web
```

This opens a web interface at http://localhost:8000

### Step 5: Enable Required GCP APIs

```bash
# Set your project
gcloud config set project 352917183666

# Enable Vertex AI API
gcloud services enable aiplatform.googleapis.com

# Enable Cloud Resource Manager API
gcloud services enable cloudresourcemanager.googleapis.com

# Enable Vision API (for video analysis)
gcloud services enable vision.googleapis.com
```

### Step 6: Deploy to Vertex AI Reasoning Engine

1. **Deploy the agent:**
```bash
adk deploy
```

2. **Follow the prompts:**
- Choose deployment target: `Vertex AI Reasoning Engine`
- Confirm project ID: `352917183666`
- Confirm location: `us-west1`

3. **Save the output:**
The deployment will output something like:
```
Reasoning Engine deployed successfully!
Reasoning Engine ID: 1234567890123456789
Endpoint: projects/352917183666/locations/us-west1/reasoningEngines/1234567890123456789
```

**IMPORTANT:** Copy the Reasoning Engine ID!

### Step 7: Update Node.js Backend

1. **Navigate to backend directory:**
```bash
cd ../backend
```

2. **Update `.env` file:**
```
GCP_REASONING_ENGINE_ID=your_new_reasoning_engine_id_here
```

3. **Restart the backend server:**
```bash
npm start
```

### Step 8: Test the Integration

**Test the AI analysis endpoint:**
```bash
curl -X POST http://localhost:3000/api/test-ai-analysis \
  -H "Content-Type: application/json" \
  -d '{"tiktok_url": "https://www.tiktok.com/@mellicorreia/video/7566757358458785045"}'
```

You should see a successful response with extracted locations!

## Alternative: Deploy to Cloud Run

If Reasoning Engine deployment doesn't work, you can deploy to Cloud Run:

```bash
adk deploy --target cloud-run
```

This will give you a Cloud Run URL. Update your backend to use this URL instead.

## Troubleshooting

### Error: "Cloud Resource Manager API not enabled"
```bash
gcloud services enable cloudresourcemanager.googleapis.com --project=352917183666
```

### Error: "Permission Denied"
Ensure your service account has these roles:
```bash
gcloud projects add-iam-policy-binding 352917183666 \
  --member="serviceAccount:service-352917183666@gcp-sa-aiplatform-re.iam.gserviceaccount.com" \
  --role="roles/aiplatform.user"
```

### Error: "Agent Not Found (404)"
- Verify you're using the correct Reasoning Engine ID from deployment
- Check that the project ID and location match
- Ensure the agent was deployed successfully

### Video Analysis Not Working
- Ensure Vision API is enabled
- Check that the video file size is under 10MB
- Verify the video is in MP4 format

## Monitoring and Logs

**View Reasoning Engine logs:**
```bash
gcloud logging read "resource.type=aiplatform.googleapis.com/ReasoningEngine" \
  --project=352917183666 \
  --limit=50
```

**View Cloud Run logs (if using Cloud Run):**
```bash
gcloud run services logs read travel-video-analyzer \
  --project=352917183666 \
  --region=us-west1
```

## Next Steps

After successful deployment:
1. Test with multiple TikTok videos
2. Monitor the logs for any errors
3. Proceed with Task 7: Google Maps geocoding integration
4. Complete the full pipeline: RapidAPI → Video Download → AI Analysis → Geocoding → MongoDB
