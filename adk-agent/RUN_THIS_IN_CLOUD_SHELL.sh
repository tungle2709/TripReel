#!/bin/bash
# Run these commands in Cloud Shell to deploy ADK agent

# Navigate to adk-agent directory
cd ~/adk-agent

# Verify files exist
echo "Checking files..."
ls -la

# Set GCP project
echo "Setting GCP project..."
gcloud config set project 352917183666

# Create staging bucket (ignore error if exists)
echo "Creating staging bucket..."
gsutil mb -p 352917183666 -l us-west1 gs://adk-staging-352917183666 2>/dev/null || echo "Bucket already exists, continuing..."

# Deploy agent
echo "Deploying agent to Vertex AI Agent Engine..."
adk deploy agent_engine \
  --project=352917183666 \
  --region=us-west1 \
  --staging_bucket=gs://adk-staging-352917183666 \
  .

echo ""
echo "========================================="
echo "DEPLOYMENT COMPLETE!"
echo "========================================="
echo "Copy the Reasoning Engine ID from the output above"
echo "It will be in the Resource Name like:"
echo "projects/352917183666/locations/us-west1/reasoningEngines/[COPY_THIS_NUMBER]"
echo ""
echo "Then update backend/.env with:"
echo "GCP_REASONING_ENGINE_ID=[THE_NUMBER_YOU_COPIED]"
