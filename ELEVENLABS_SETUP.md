# ElevenLabs Voice Assistant Setup Guide

## Quick Setup (5 minutes)

### Step 1: Get Your ElevenLabs API Key

1. Go to [ElevenLabs](https://elevenlabs.io/)
2. Sign up for a free account
3. Navigate to your [Profile Settings](https://elevenlabs.io/app/settings)
4. Copy your API key

### Step 2: Add API Key to Environment

Open `frontend/.env.local` and add:

```env
NEXT_PUBLIC_ELEVENLABS_API_KEY=your_api_key_here
```

Replace `your_api_key_here` with your actual API key from Step 1.

### Step 3: Restart the Development Server

```bash
# Stop the current server (Ctrl+C)
# Then restart:
npm run dev
```

### Step 4: Test the Voice Assistant

1. Open http://localhost:3000
2. Select any location on the map
3. Click the purple voice button in the bottom-right corner
4. Click "Tell me about this place" or ask a question!

## Free Tier Limits

- **10,000 characters per month** (free)
- Approximately **70-100 voice interactions**
- Perfect for testing and demos

## Troubleshooting

### "ElevenLabs API key not configured"

**Solution:** Make sure you:
1. Added the API key to `.env.local`
2. Restarted the development server
3. The key doesn't contain quotes or extra spaces

### Voice not playing

**Solution:**
1. Check browser console for errors
2. Ensure browser allows audio playback
3. Try refreshing the page

### "Failed to generate speech"

**Solution:**
1. Verify your API key is valid
2. Check you haven't exceeded the free tier limit
3. Check ElevenLabs service status

## Example Questions to Ask

- "Where is this place?"
- "What's the rating?"
- "Is it expensive?"
- "Tell me more about it"
- "What type of place is this?"

## Voice Options (Optional)

You can change the voice by setting a different voice ID in `.env.local`:

```env
# Rachel (default) - Warm female voice
NEXT_PUBLIC_ELEVENLABS_VOICE_ID=21m00Tcm4TlvDq8ikWAM

# Antoni - Male voice
NEXT_PUBLIC_ELEVENLABS_VOICE_ID=ErXwobaYiN019PkySvjV

# Elli - Female voice
NEXT_PUBLIC_ELEVENLABS_VOICE_ID=MF3mGyEYCl7XYWbV9V6O

# Josh - Male voice
NEXT_PUBLIC_ELEVENLABS_VOICE_ID=TxGEqnHWrfWFTfGW9XjX
```

## Need Help?

- [ElevenLabs Documentation](https://docs.elevenlabs.io/)
- [Full Voice Assistant Guide](./frontend/VOICE_ASSISTANT.md)
- Check browser console for detailed error messages
