# ADK Agent Deployment Guide - Cloud Shell

## Current Status
Files uploaded to Cloud Shell home directory. Need to organize and deploy.

## Step-by-Step Deployment Instructions

### 1. Organize Files in Cloud Shell

```bash
# You should already be in Cloud Shell with files in home directory
cd ~

# Create adk-agent directory if it doesn't exist
mkdir -p adk-agent

# Move files into adk-agent directory
mv agent.py requirements.txt .env adk-agent/

# Navigate into the directory
cd adk-agent
```

### 2. Verify .env Configuration

Your `.env` file should contain:
```
GCP_PROJECT_ID=352917183666
GCP_LOCATION=us-west1
GOOGLE_API_KEY=AIzaSyCzefiyof2DbHDI2awvmfLQFzkY6GJRxwc
```

### 3. Set GCP Project

```bash
# Set the active project
gcloud config set project 352917183666

# Verify it's set
gcloud config get-value project
```

### 4. Create Staging Bucket (if needed)

```bash
# Create a GCS bucket for staging deployment artifacts
gsutil mb -p 352917183666 -l us-west1 gs://adk-staging-352917183666
```

If the bucket already exists, you'll see an error - that's fine, just continue.

### 5. Deploy the Agent

```bash
# Make sure you're in the adk-agent directory
cd ~/adk-agent

# Deploy with correct syntax (based on official ADK documentation)
adk deploy agent_engine \
  --project=352917183666 \
  --region=us-west1 \
  --staging_bucket=gs://adk-staging-352917183666 \
  .
```

**Important**: The correct flag is `--region` (not `--location`), and you need `--staging_bucket`.

### 5. Expected Output

You should see:
```
Deploying to agent engine...
Building container image...
Pushing to Artifact Registry...
Creating Reasoning Engine...
Agent deployed successfully!
Resource Name: projects/352917183666/locations/us-west1/reasoningEngines/[NEW_ID_HERE]
```

The NEW_ID_HERE will be a long numeric ID like `1234567890123456789`.

### 6. Copy the Reasoning Engine ID

Once deployment succeeds, copy the new Reasoning Engine ID from the output.

### 7. Update Backend Configuration

Update `backend/.env` with the new Reasoning Engine ID:
```
GCP_REASONING_ENGINE_ID=[NEW_ID_FROM_DEPLOYMENT]
```

## Troubleshooting

### Error: "No project/region or api_key provided"
- Make sure you're running the command from inside the `adk-agent` directory
- Verify `.env` file exists and has correct format
- Try adding `--project` and `--location` flags explicitly

### Error: "Missing argument 'AGENT'"
- Make sure to include the `.` at the end: `adk deploy agent_engine .`
- The `.` means "current directory"

### Error: "No such file or directory"
- Make sure all files (agent.py, requirements.txt, .env) are in the adk-agent directory
- Run `ls -la` to verify files are present

## Commands Summary

```bash
# Full deployment sequence
cd ~
mkdir -p adk-agent
mv agent.py requirements.txt .env adk-agent/
cd adk-agent
gcloud config set project 352917183666
adk deploy agent_engine . --project=352917183666 --location=us-west1
```

## After Successful Deployment

1. Copy the new Reasoning Engine ID
2. Update `backend/.env` with the new ID
3. Replace the mock AI service code in `backend/src/services/gcp-ai-agent.service.js`
4. Test the complete pipeline
