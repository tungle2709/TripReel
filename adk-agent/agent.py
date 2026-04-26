from google.adk.agents import Agent
from google.adk.tools import google_search


video_analysis_worker = Agent(
    model='gemini-2.5-flash',
    name='video_analysis_worker',
    description='Extracts travel locations from TikTok videos and captions.',
    instruction='''Analyze travel videos and captions.

Return ONLY raw JSON matching this schema:
{
  "is_valid": boolean,
  "reason": string,
  "locations": [
    {
      "name": string,
      "city": string,
      "notes": string
    }
  ]
}

Mark is_valid false when the video is not a genuine travel, food, or activity recommendation.
For valid videos, extract all clearly identifiable destinations, restaurants, neighborhoods, attractions, and activities.''',
)


travel_enrichment_worker = Agent(
    model='gemini-2.5-flash',
    name='travel_enrichment_worker',
    description='Researches visit duration, tags, budget, and recommendation notes for known places.',
    instruction='''Use Google Search grounding when current web information helps estimate visit duration, budget, or attraction type.

Return ONLY the raw JSON schema requested by the caller.
Include every input place exactly once and preserve the input index for each place.
Use practical tags such as restaurant, attraction, museum, park, library, shopping, market, historic site, waterfront, and nightlife.
Keep recommendation notes concise.''',
    tools=[google_search],
)


destination_research_worker = Agent(
    model='gemini-2.5-flash',
    name='destination_research_worker',
    description='Finds additional high-quality destinations in a city when an itinerary needs more stops.',
    instruction='''Use Google Search grounding to find additional travel destinations for a city.

Avoid duplicates from the caller's existing place list.
Prefer a balanced mix of attractions, restaurants, museums, parks, markets, libraries, neighborhoods, viewpoints, and local landmarks.
Return ONLY raw JSON matching the caller's requested schema.
Every destination must include a name, city, reason, tags, estimated_visit_minutes, budget_level, budget_estimate, and source_urls when available.''',
    tools=[google_search],
)


root_agent = Agent(
    model='gemini-2.5-flash',
    name='travel_planning_master_agent',
    description='Master agent that routes travel video analysis, itinerary enrichment, and destination discovery to specialist workers.',
    instruction='''You are the master agent for a TikTok travel planning application.

Decide which worker to invoke:
- Use video_analysis_worker for video or caption analysis requests.
- Use travel_enrichment_worker for known-place enrichment requests.
- Use destination_research_worker when the itinerary does not have enough destinations for the requested trip.

Always return ONLY the raw JSON schema requested by the caller. Do not include markdown or explanatory text.
If a worker is needed, delegate to that worker and return its final JSON result unchanged.''',
    sub_agents=[
        video_analysis_worker,
        travel_enrichment_worker,
        destination_research_worker,
    ],
)
