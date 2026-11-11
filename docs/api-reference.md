# DocView REST API Reference

The DocView API coordinates document viewing sessions, secure streaming proxy with HTTP Range requests, and conversion job queueing.

**Base URL**: `http://localhost:4000` (Dev) / `https://api.docview.example.com` (Prod)  
**OpenAPI UI**: Available at `/api/docs`

---

## 1. Health Check

### `GET /health`
Returns service operational status.

**Response `200 OK`**:
```json
{
  "status": "ok",
  "service": "DocView API",
  "version": "1.0.0",
  "timestamp": "2026-11-11T14:00:00.000Z"
}
```

---

## 2. Session Management

### `POST /api/v1/sessions`
Creates an expiring, cryptographically random document viewing session (`dv_sec_...`).

**Request Headers**:
- `Content-Type: application/json`

**Request Body**:
```json
{
  "source": {
    "type": "remote",
    "url": "https://storage.example.com/confidential-report.pdf"
  },
  "filename": "confidential-report.pdf",
  "config": {
    "theme": "dark",
    "allowDownload": false,
    "allowPrint": true,
    "initialPage": 1
  },
  "ttlSeconds": 7200,
  "allowedOrigins": ["https://app.example.com"]
}
```

**Response `201 Created`**:
```json
{
  "success": true,
  "sessionId": "dv_sec_3a7b9c1d8e2f4a5b6c7d8e9f0a1b2c3d",
  "viewerUrl": "https://docview.example.com/view/dv_sec_3a7b9c1d8e2f4a5b6c7d8e9f0a1b2c3d",
  "expiresAt": "2026-11-11T16:00:00.000Z",
  "config": {
    "theme": "dark",
    "allowDownload": false,
    "allowPrint": true,
    "initialPage": 1
  }
}
```

**Errors**:
- `400 Bad Request`: Validation failure or SSRF security check violation.

---

### `GET /api/v1/sessions/:sessionId`
Retrieves session metadata, configuration, and status.

**Response `200 OK`**:
```json
{
  "success": true,
  "session": {
    "sessionId": "dv_sec_3a7b9c1d8e2f4a5b6c7d8e9f0a1b2c3d",
    "filename": "confidential-report.pdf",
    "config": {
      "theme": "dark",
      "allowDownload": false
    },
    "status": "active",
    "expiresAt": "2026-11-11T16:00:00.000Z"
  }
}
```

**Errors**:
- `404 Not Found`: Session does not exist, has expired, or was revoked.

---

### `DELETE /api/v1/sessions/:sessionId`
Immediately revokes an active session, terminating further viewing.

**Response `200 OK`**:
```json
{
  "success": true,
  "message": "Viewing session dv_sec_... has been successfully revoked."
}
```

---

### `GET /api/v1/sessions/:sessionId/content`
Streams document bytes with full support for HTTP Range requests (`bytes=start-end`) for progressive page loading.

**Headers**:
- `Range: bytes=0-65535` (optional)

**Responses**:
- `200 OK`: Full document stream
- `206 Partial Content`: Byte range chunk
- `403 Forbidden`: Requesting origin not in `allowedOrigins` or SSRF violation
- `404 Not Found`: Session expired or invalid
