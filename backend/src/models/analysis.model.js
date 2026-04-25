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
    videoUrl: String
  }
}, {
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }
});

// Create indexes
analysisSchema.index({ created_at: -1 });

const Analysis = mongoose.model('Analysis', analysisSchema);

export default Analysis;
