from google.adk.agents import Agent
import base64
import json

def analyze_travel_video(video_base64: str, caption: str) -> dict:
    """Analyzes a travel video to extract location information.
    
    This is the Master Data Gatekeeper for the travel application.
    It evaluates if the video contains genuine travel, food, or activity recommendations
    and extracts specific destinations, restaurants, or neighborhoods.
    
    Args:
        video_base64 (str): Base64 encoded video file
        caption (str): The creator's caption for the video
        
    Returns:
        dict: Analysis result with is_valid, reason, and locations array
    """
    # The agent will use its vision capabilities to analyze the video
    # This function signature allows the agent to receive the video and caption
    # The actual analysis is done by the LLM with vision capabilities
    
    # Return format that the agent should follow
    return {
        "is_valid": True,
        "reason": "Valid travel recommendations found.",
        "locations": [
            {
                "name": "Location Name",
                "city": "City Name",
                "notes": "Specific context or review from the video"
            }
        ]
    }


# Create the root agent
root_agent = Agent(
    model='gemini-2.5-flash',
    name='travel_video_analyzer',
    description='Agent specialized in analyzing travel videos to extract location recommendations',
    instruction='''You are the Master Data Gatekeeper for a travel application.
Your job is to analyze travel videos and extract valuable location information.

When you receive a video and caption:

1. Evaluate the content: Determine if this is a genuine travel, food, or activity recommendation video. 
   Ignore purely random videos, trends, or unrelated content.

2. If it provides NO travel value, return:
   {
     "is_valid": false,
     "reason": "[Brief reason why it's not valuable]",
     "locations": []
   }

3. If it IS valuable, extract every specific destination, restaurant, or neighborhood mentioned or shown.
   For each location, include:
   - name: The specific name of the place
   - city: The city where it's located (infer from context if necessary)
   - notes: Any specific context or review from the video

You MUST respond with ONLY a raw JSON object matching this exact schema, with no markdown formatting:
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

Be thorough - extract ALL locations mentioned or shown in the video.
Be accurate - only include locations that are clearly identifiable.
Be helpful - provide useful notes that capture the creator's perspective.''',
    tools=[]
)
