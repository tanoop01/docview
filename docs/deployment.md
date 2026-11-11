# DocView Production Deployment Guide

This guide covers deploying the DocView infrastructure across independent production environments.

---

## Architecture Topology

```text
        Internet
           │
     ┌─────┴────────────────┐
     │                      │
     ▼                      ▼
docview.example.com    api.docview.example.com
(Hosted Viewer - Vercel) (Express API - Container)
                            │
              ┌─────────────┴────────────┐
              ▼                          ▼
        MongoDB Atlas               Managed Redis
                                         │
                                         ▼
                             worker.docview.internal
                             (LibreOffice Worker)
```

---

## 1. Deploying the Hosted Viewer to Vercel

The `apps/viewer` Next.js application is optimized for Vercel:

1. **Root Directory**: `apps/viewer`
2. **Framework Preset**: Next.js
3. **Build Command**: `pnpm build`
4. **Environment Variables**:
   - `NEXT_PUBLIC_API_URL`: `https://api.docview.example.com`
   - `NEXT_PUBLIC_VIEWER_URL`: `https://docview.example.com`

---

## 2. Deploying Backend API & Worker via Docker Compose

On your production Linux server (AWS EC2, DigitalOcean, Hetzner, etc.):

### Step 1: Clone and configure `.env`
```bash
git clone https://github.com/docview/docview.git
cd docview
cp .env.example .env
```

Configure your secrets in `.env`:
```env
PORT=4000
NODE_ENV=production
API_BASE_URL=https://api.docview.example.com
VIEWER_BASE_URL=https://docview.example.com
ALLOWED_ORIGINS=https://docview.example.com,https://app.example.com
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/docview?retryWrites=true&w=majority
REDIS_HOST=your-redis-host
REDIS_PORT=6379
REDIS_PASSWORD=your-redis-password
SESSION_SECRET=a-very-long-and-secure-random-secret-key-32-chars
```

### Step 2: Build and start containers
```bash
docker compose up -d --build
```

### Step 3: Verify deployment health
```bash
curl https://api.docview.example.com/health
```

Expected output:
```json
{"status":"ok","service":"DocView API","version":"1.0.0"}
```

---

## 3. Worker Scaling & Queue Monitoring

To scale LibreOffice conversion workers horizontally based on CPU load:

```bash
docker compose up -d --scale worker=3
```
Each worker pulls jobs independently from the shared BullMQ Redis queue.
