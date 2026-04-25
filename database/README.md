# MongoDB Docker Setup

This folder contains the Docker configuration for running MongoDB locally for the TikTok Travel Analyzer project.

## Prerequisites

- Docker installed on your machine
- Docker Compose installed

## Quick Start

### 1. Start MongoDB

From the `database` directory, run:

```bash
docker-compose up -d
```

This will start:
- **MongoDB** on port `27017`
- **Mongo Express** (Web UI) on port `8081`

### 2. Verify MongoDB is Running

```bash
docker-compose ps
```

You should see both containers running:
```
NAME                          STATUS
tiktok-travel-mongodb         Up
tiktok-travel-mongo-express   Up
```

### 3. Access Mongo Express (Web UI)

Open your browser and go to:
```
http://localhost:8081
```

**Login credentials:**
- Username: `admin`
- Password: `admin123`

You can browse the database, collections, and documents through this web interface.

## MongoDB Connection

The backend connects to MongoDB using this connection string:
```
mongodb://localhost:27017/tiktok-travel-analyzer
```

This is already configured in the backend `.env` file.

## Useful Commands

### Stop MongoDB
```bash
docker-compose stop
```

### Start MongoDB (if stopped)
```bash
docker-compose start
```

### Stop and Remove Containers
```bash
docker-compose down
```

### Stop and Remove Containers + Data (⚠️ This deletes all data!)
```bash
docker-compose down -v
```

### View Logs
```bash
# All services
docker-compose logs -f

# MongoDB only
docker-compose logs -f mongodb

# Mongo Express only
docker-compose logs -f mongo-express
```

### Access MongoDB Shell
```bash
docker exec -it tiktok-travel-mongodb mongosh
```

Then you can run MongoDB commands:
```javascript
// Switch to database
use tiktok-travel-analyzer

// Show collections
show collections

// Find all analyses
db.analyses.find().pretty()

// Count documents
db.analyses.countDocuments()
```

## Database Structure

### Database Name
`tiktok-travel-analyzer`

### Collections

#### `analyses`
Stores analyzed TikTok videos with location data.

**Schema:**
```javascript
{
  _id: ObjectId,
  tiktok_url: String (unique, indexed),
  author: String,
  caption: String,
  timestamp: Date,
  is_valid: Boolean,
  locations: [{
    name: String,
    city: String,
    latitude: Number,
    longitude: Number,
    formatted_address: String,
    mapped: Boolean
  }],
  created_at: Date,
  updated_at: Date
}
```

## Troubleshooting

### Port 27017 Already in Use
If you have another MongoDB instance running:
```bash
# Stop local MongoDB service (if installed)
# Windows:
net stop MongoDB

# Or change the port in docker-compose.yml:
ports:
  - "27018:27017"  # Use port 27018 instead
```

Then update the backend `.env`:
```
MONGODB_URI=mongodb://localhost:27018/tiktok-travel-analyzer
```

### Cannot Connect to MongoDB
1. Check if containers are running: `docker-compose ps`
2. Check logs: `docker-compose logs mongodb`
3. Restart containers: `docker-compose restart`

### Reset Database
To start fresh with an empty database:
```bash
docker-compose down -v
docker-compose up -d
```

## Data Persistence

MongoDB data is persisted in Docker volumes:
- `mongodb_data` - Database files
- `mongodb_config` - Configuration files

Even if you stop the containers, your data will be preserved. Only `docker-compose down -v` will delete the data.
