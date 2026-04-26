# Voice Assistant with ElevenLabs Integration

## Overview
The Voice Assistant feature uses ElevenLabs AI to provide voice-based information about travel locations. Users can ask questions about places and receive spoken responses, making the travel planning experience more interactive and accessible.

## Features

### 🎤 Voice Narration
- Automatic introduction to selected locations
- Natural, human-like voice using ElevenLabs AI
- High-quality text-to-speech conversion

### 💬 Conversational Interface
- Ask questions about locations in natural language
- Get instant voice responses
- Chat-like interface with conversation history

### 🗣️ Smart Question Handling
The assistant can answer various types of questions:
- **Location**: "Where is it?", "What's the address?"
- **Ratings**: "Is it good?", "What's the rating?"
- **Pricing**: "How expensive is it?", "What's the price?"
- **Type**: "What kind of place is it?", "Tell me more"

## Setup

### 1. Get ElevenLabs API Key

1. Sign up at [ElevenLabs](https://elevenlabs.io/)
2. Navigate to your profile settings
3. Copy your API key

### 2. Configure Environment Variables

Add to your `.env.local` file:

```env
# ElevenLabs Voice AI
NEXT_PUBLIC_ELEVENLABS_API_KEY=your_actual_api_key_here
NEXT_PUBLIC_ELEVENLABS_VOICE_ID=21m00Tcm4TlvDq8ikWAM
```

**Voice IDs** (optional - defaults to Rachel):
- `21m00Tcm4TlvDq8ikWAM` - Rachel (default, warm female voice)
- `ErXwobaYiN019PkySvjV` - Antoni (male voice)
- `MF3mGyEYCl7XYWbV9V6O` - Elli (female voice)
- `TxGEqnHWrfWFTfGW9XjX` - Josh (male voice)

### 3. Restart Development Server

```bash
npm run dev
```

## Usage

### Opening the Voice Assistant

1. **Select a location** on the map or from the sidebar
2. **Click the purple voice button** in the bottom-right corner
3. The assistant panel will open

### Getting Information

**Quick Introduction:**
- Click "Tell me about this place" button
- The assistant will provide an overview with voice

**Ask Questions:**
- Type your question in the input field
- Press Enter or click the send button
- The assistant will respond with voice

**Example Questions:**
- "Where is this place located?"
- "What's the rating?"
- "Is it expensive?"
- "What type of place is it?"
- "Tell me more about it"

### Features in the Panel

- **Status Indicator**: Green pulsing dot when speaking
- **Conversation History**: See all your questions and responses
- **Quick Action Button**: Get instant introduction
- **Text Input**: Ask custom questions

## Technical Implementation

### Files Created

1. **`frontend/utils/elevenlabs.ts`**
   - ElevenLabs API integration
   - Text-to-speech conversion
   - Response generation logic
   - Audio playback utilities

2. **`frontend/components/VoiceAssistant.tsx`**
   - Voice assistant UI component
   - Conversation management
   - User interaction handling

### Key Functions

#### `textToSpeech(options)`
Converts text to speech using ElevenLabs API.

```typescript
const audioBlob = await textToSpeech({
  text: "Hello, welcome to Paris!",
  voiceId: "21m00Tcm4TlvDq8ikWAM",
  stability: 0.5,
  similarityBoost: 0.75,
});
```

#### `generateLocationNarration(location)`
Creates a natural narration about a location.

```typescript
const narration = generateLocationNarration({
  name: "Eiffel Tower",
  city: "Paris",
  rating: 4.7,
  primary_type: "tourist_attraction",
});
// Returns: "Let me tell you about Eiffel Tower. It's located in Paris. This is a tourist attraction. It has a rating of 4.7 out of 5 stars."
```

#### `generateLocationResponse(question, location)`
Generates contextual responses based on user questions.

```typescript
const response = generateLocationResponse(
  "Where is it located?",
  location
);
```

## API Usage & Costs

### ElevenLabs Pricing
- **Free Tier**: 10,000 characters/month
- **Starter**: $5/month for 30,000 characters
- **Creator**: $22/month for 100,000 characters

### Character Estimation
- Average location introduction: ~100-150 characters
- Average question response: ~50-100 characters
- Free tier allows: ~70-100 interactions/month

## Error Handling

The assistant handles various error scenarios:

1. **Missing API Key**
   - Shows configuration warning
   - Disables voice features
   - Provides setup instructions

2. **API Errors**
   - Displays error message
   - Allows retry
   - Logs errors to console

3. **Network Issues**
   - Graceful degradation
   - User-friendly error messages

## Accessibility

- **Keyboard Navigation**: Full keyboard support
- **Screen Readers**: Proper ARIA labels
- **Visual Feedback**: Clear loading and playing states
- **Error Messages**: Clear, actionable error text

## Future Enhancements

Potential improvements:
- [ ] Voice input (speech-to-text)
- [ ] Multiple language support
- [ ] Custom voice selection UI
- [ ] Conversation export
- [ ] Voice speed control
- [ ] Background audio playback
- [ ] Offline mode with cached responses
- [ ] Integration with travel planner for itinerary narration

## Troubleshooting

### Voice Not Playing

1. **Check API Key**: Ensure it's correctly set in `.env.local`
2. **Browser Permissions**: Allow audio playback
3. **Console Errors**: Check browser console for errors
4. **API Limits**: Verify you haven't exceeded ElevenLabs quota

### Poor Voice Quality

1. **Adjust Settings**: Modify `stability` and `similarityBoost` values
2. **Try Different Voice**: Change `NEXT_PUBLIC_ELEVENLABS_VOICE_ID`
3. **Check Network**: Ensure stable internet connection

### Slow Response

1. **Network Speed**: Check your internet connection
2. **API Status**: Verify ElevenLabs service status
3. **Text Length**: Shorter text generates faster

## Support

For issues or questions:
- Check ElevenLabs [documentation](https://docs.elevenlabs.io/)
- Review browser console for errors
- Verify environment variables are set correctly

## License

This feature integrates with ElevenLabs API. Please review their [Terms of Service](https://elevenlabs.io/terms) for usage guidelines.
