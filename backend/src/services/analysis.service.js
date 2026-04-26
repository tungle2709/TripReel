import Analysis from '../models/analysis.model.js';

/**
 * Analysis Service for MongoDB operations
 */

class AnalysisService {
  /**
   * Save RapidAPI response to MongoDB
   * @param {string} tiktokUrl - The TikTok video URL
   * @param {Object} videoInfo - Video info from RapidAPI
   * @returns {Promise<Object>} Saved analysis document
   */
  async saveRapidAPIResponse(tiktokUrl, videoInfo) {
    try {
      // Check if analysis already exists
      const existing = await Analysis.findOne({ tiktok_url: tiktokUrl });
      
      if (existing) {
        console.log('[Analysis] Found existing analysis, returning cached version');
        return {
          ...existing.toObject(),
          cached: true
        };
      }

      // Create new analysis document
      const analysis = new Analysis({
        tiktok_url: tiktokUrl,
        author: videoInfo.author,
        caption: videoInfo.caption,
        timestamp: new Date(),
        is_valid: false, // Will be updated after AI analysis
        locations: [], // Will be populated after AI analysis
        metadata: {
          videoid: videoInfo.metadata?.videoid,
          region: videoInfo.metadata?.region,
          cover: videoInfo.metadata?.cover,
          videoUrl: videoInfo.videoUrl
        }
      });

      const saved = await analysis.save();
      console.log(`[Analysis] Saved new analysis with ID: ${saved._id}`);

      return saved.toObject();

    } catch (error) {
      if (error.code === 11000) {
        // Duplicate key error - return existing
        console.log('[Analysis] Duplicate key, fetching existing analysis');
        const existing = await Analysis.findOne({ tiktok_url: tiktokUrl });
        return {
          ...existing.toObject(),
          cached: true
        };
      }

      console.error('[Analysis] Error saving to MongoDB:', error.message);
      throw error;
    }
  }

  /**
   * Get all analyses
   * @param {Object} options - Query options (limit, skip)
   * @returns {Promise<Array>} List of analyses
   */
  async getAllAnalyses(options = {}) {
    const { limit = 50, skip = 0 } = options;

    try {
      const analyses = await Analysis
        .find()
        .sort({ created_at: -1 })
        .limit(limit)
        .skip(skip)
        .lean();

      const count = await Analysis.countDocuments();

      return {
        success: true,
        count: analyses.length,
        total: count,
        analyses
      };

    } catch (error) {
      console.error('[Analysis] Error fetching analyses:', error.message);
      throw error;
    }
  }

  /**
   * Get analysis by ID
   * @param {string} id - MongoDB document ID
   * @returns {Promise<Object>} Analysis document
   */
  async getAnalysisById(id) {
    try {
      const analysis = await Analysis.findById(id).lean();

      if (!analysis) {
        const error = new Error('Analysis not found');
        error.code = 'NOT_FOUND';
        error.statusCode = 404;
        throw error;
      }

      return {
        success: true,
        ...analysis
      };

    } catch (error) {
      if (error.name === 'CastError') {
        const castError = new Error('Invalid analysis ID format');
        castError.code = 'INVALID_ID';
        castError.statusCode = 400;
        throw castError;
      }

      throw error;
    }
  }

  /**
   * Update analysis with AI results
   * @param {string} tiktokUrl - The TikTok video URL
   * @param {Object} aiResults - Results from AI analysis
   * @returns {Promise<Object>} Updated analysis document
   */
  async updateWithAIResults(tiktokUrl, aiResults) {
    try {
      const updated = await Analysis.findOneAndUpdate(
        { tiktok_url: tiktokUrl },
        {
          is_valid: aiResults.is_valid,
          reason: aiResults.reason,
          geocoded_at: aiResults.geocoded_at,
          locations: aiResults.locations || []
        },
        { new: true }
      ).lean();

      if (!updated) {
        throw new Error('Analysis not found for update');
      }

      console.log(`[Analysis] Updated analysis ${updated._id} with AI results`);
      return updated;

    } catch (error) {
      console.error('[Analysis] Error updating with AI results:', error.message);
      throw error;
    }
  }
}

export default new AnalysisService();
