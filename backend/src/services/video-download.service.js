import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { promisify } from 'util';

const unlink = promisify(fs.unlink);
const mkdir = promisify(fs.mkdir);

/**
 * Video Download Service
 * Downloads TikTok videos to local /tmp directory and manages cleanup
 */

class VideoDownloadService {
  constructor() {
    this.tmpDir = path.join(process.cwd(), 'tmp');
    this.ensureTmpDir();
  }

  /**
   * Ensure tmp directory exists
   */
  async ensureTmpDir() {
    try {
      if (!fs.existsSync(this.tmpDir)) {
        await mkdir(this.tmpDir, { recursive: true });
        console.log('[VideoDownload] Created tmp directory');
      }
    } catch (error) {
      console.error('[VideoDownload] Failed to create tmp directory:', error.message);
    }
  }

  /**
   * Generate unique filename for video
   * @returns {string} Unique filename with .mp4 extension
   */
  generateFilename() {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 8);
    return `video_${timestamp}_${random}.mp4`;
  }

  /**
   * Download video from CDN URL to local /tmp directory
   * @param {string} videoUrl - CDN URL of the video
   * @returns {Promise<string>} Path to downloaded video file
   * @throws {Error} If download fails
   */
  async downloadVideo(videoUrl) {
    const filename = this.generateFilename();
    const filepath = path.join(this.tmpDir, filename);

    try {
      console.log(`[VideoDownload] Downloading video to: ${filepath}`);

      const response = await axios({
        method: 'GET',
        url: videoUrl,
        responseType: 'stream',
        timeout: 60000 // 60 second timeout
      });

      const writer = fs.createWriteStream(filepath);

      response.data.pipe(writer);

      return new Promise((resolve, reject) => {
        writer.on('finish', () => {
          console.log(`[VideoDownload] Successfully downloaded video: ${filename}`);
          resolve(filepath);
        });

        writer.on('error', (error) => {
          console.error('[VideoDownload] Write error:', error.message);
          
          // Handle specific errors
          if (error.code === 'ENOSPC') {
            const diskError = new Error('Disk space full');
            diskError.code = 'DISK_FULL';
            diskError.statusCode = 507;
            reject(diskError);
          } else if (error.code === 'EACCES') {
            const permError = new Error('Permission denied');
            permError.code = 'PERMISSION_DENIED';
            permError.statusCode = 500;
            reject(permError);
          } else {
            const writeError = new Error(`Failed to write video file: ${error.message}`);
            writeError.code = 'WRITE_ERROR';
            writeError.statusCode = 500;
            reject(writeError);
          }
        });
      });

    } catch (error) {
      // Clean up partial file if exists
      if (fs.existsSync(filepath)) {
        try {
          await unlink(filepath);
        } catch (cleanupError) {
          console.warn('[VideoDownload] Failed to cleanup partial file:', cleanupError.message);
        }
      }

      if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
        const timeoutError = new Error('Video download timed out');
        timeoutError.code = 'DOWNLOAD_TIMEOUT';
        timeoutError.statusCode = 504;
        throw timeoutError;
      }

      const downloadError = new Error(`Failed to download video: ${error.message}`);
      downloadError.code = 'DOWNLOAD_FAILED';
      downloadError.statusCode = 502;
      throw downloadError;
    }
  }

  /**
   * Delete video file from /tmp directory
   * @param {string} filepath - Path to video file
   */
  async cleanupVideo(filepath) {
    try {
      if (fs.existsSync(filepath)) {
        await unlink(filepath);
        console.log(`[VideoDownload] Cleaned up video: ${path.basename(filepath)}`);
      }
    } catch (error) {
      console.warn(`[VideoDownload] Failed to cleanup video: ${error.message}`);
      // Don't throw - cleanup is best effort
    }
  }

  /**
   * Download video with automatic cleanup
   * @param {string} videoUrl - CDN URL of the video
   * @param {Function} processCallback - Async function to process the video
   * @returns {Promise<any>} Result from processCallback
   */
  async downloadAndProcess(videoUrl, processCallback) {
    let filepath = null;

    try {
      filepath = await this.downloadVideo(videoUrl);
      const result = await processCallback(filepath);
      return result;
    } finally {
      if (filepath) {
        await this.cleanupVideo(filepath);
      }
    }
  }
}

export default new VideoDownloadService();
