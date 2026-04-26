import mongoose from 'mongoose';

const locationSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  city: {
    type: String,
    required: true
  },
  latitude: {
    type: Number,
    required: false
  },
  longitude: {
    type: Number,
    required: false
  },
  formatted_address: {
    type: String,
    required: false
  },
  place_id: {
    type: String,
    required: false
  },
  types: [{
    type: String,
    required: false
  }],
  primary_type: {
    type: String,
    required: false
  },
  price_level: {
    type: String,
    required: false
  },
  rating: {
    type: Number,
    required: false
  },
  notes: {
    type: String,
    required: false
  },
  mapped: {
    type: Boolean,
    required: true,
    default: false
  }
}, { _id: false });

const analysisSchema = new mongoose.Schema({
  tiktok_url: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  source_type: {
    type: String,
    enum: ['tiktok', 'image'],
    default: 'tiktok',
    index: true
  },
  source_key: {
    type: String,
    required: false,
    index: true
  },
  author: {
    type: String,
    required: false
  },
  caption: {
    type: String,
    required: false
  },
  timestamp: {
    type: Date,
    required: true,
    default: Date.now
  },
  is_valid: {
    type: Boolean,
    required: true,
    default: false
  },
  reason: {
    type: String,
    required: false
  },
  geocoded_at: {
    type: Date,
    required: false
  },
  locations: [locationSchema],
  
  // Metadata from RapidAPI
  metadata: {
    videoid: String,
    region: String,
    cover: String,
    videoUrl: String,
    imageHash: String,
    imageMimeType: String,
    imageSizeBytes: Number,
    visionDescription: String,
    visionScore: Number,
    visionMid: String,
    imageResolver: String,
    imageAgentReason: String,
    imageAgentCandidates: [{
      name: String,
      city: String,
      country: String,
      query: String,
      confidence: Number,
      evidence: String
    }]
  }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

// Create indexes
analysisSchema.index({ created_at: -1 });
analysisSchema.index({ source_type: 1, source_key: 1 });

const Analysis = mongoose.model('Analysis', analysisSchema);

export default Analysis;
