import mongoose from 'mongoose';

class Database {
  constructor() {
    this.isConnected = false;
  }

  async connect() {
    try {
      const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/tiktok-travel-analyzer';
      
      console.log('[MongoDB] Connecting to database...');
      
      await mongoose.connect(mongoUri, {
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000,
      });

      this.isConnected = true;
      console.log('✅ [MongoDB] Connected successfully');

      // Handle connection events
      mongoose.connection.on('error', (err) => {
        console.error('❌ [MongoDB] Connection error:', err);
        this.isConnected = false;
      });

      mongoose.connection.on('disconnected', () => {
        console.warn('⚠️  [MongoDB] Disconnected');
        this.isConnected = false;
      });

      mongoose.connection.on('reconnected', () => {
        console.log('✅ [MongoDB] Reconnected');
        this.isConnected = true;
      });

    } catch (error) {
      console.error('❌ [MongoDB] Connection failed:', error.message);
      console.warn('⚠️  [MongoDB] Continuing without database (graceful degradation)');
      this.isConnected = false;
    }
  }

  async disconnect() {
    if (this.isConnected) {
      await mongoose.disconnect();
      console.log('[MongoDB] Disconnected');
    }
  }

  getStatus() {
    return {
      connected: this.isConnected,
      readyState: mongoose.connection.readyState,
      // 0 = disconnected, 1 = connected, 2 = connecting, 3 = disconnecting
      readyStateText: ['disconnected', 'connected', 'connecting', 'disconnecting'][mongoose.connection.readyState]
    };
  }
}

export default new Database();
