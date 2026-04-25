import 'dotenv/config';
import gcpAIAgentService from './src/services/gcp-ai-agent.service.js';

/**
 * Test script to verify Agent Engine ADK async_stream_query integration.
 */

async function testReasoningEngine() {
  try {
    console.log('=== Testing Agent Engine ===\n');

    const projectId = process.env.GCP_PROJECT_ID;
    const location = process.env.GCP_LOCATION;
    const reasoningEngineId = process.env.GCP_REASONING_ENGINE_ID;

    console.log('Configuration:');
    console.log('- Project ID:', projectId);
    console.log('- Location:', location);
    console.log('- Reasoning Engine ID:', reasoningEngineId);
    console.log();

    if (!projectId || !location || !reasoningEngineId) {
      throw new Error('Missing required environment variables');
    }

    const message = {
      role: 'user',
      parts: [
        {
          text: [
            'Analyze this travel caption only. Return only raw JSON.',
            "Caption: Amazing food tour in Montreal! Visited Schwartz's Deli, St-Viateur Bagel, and Crew Collective Cafe today.",
            '{"is_valid": boolean, "reason": string, "locations": [{"name": string, "city": string, "notes": string}]}'
          ].join('\n')
        }
      ]
    };

    console.log('Sending async_stream_query test...\n');

    const events = await gcpAIAgentService.queryAgent(message);
    const analysis = gcpAIAgentService.parseAnalysisFromEvents(events);

    console.log('Response events:');
    console.log(JSON.stringify(events, null, 2));
    console.log();
    console.log('Parsed analysis:');
    console.log(JSON.stringify(analysis, null, 2));
    console.log();

    console.log('=== Test Successful! ===');
  } catch (error) {
    console.error('\n=== Test Failed ===');
    console.error('Error:', error.message);

    if (error.response) {
      console.error('Status:', error.response.status);
      console.error('Response data:', JSON.stringify(error.response.data, null, 2));
    }

    process.exit(1);
  }
}

testReasoningEngine();
