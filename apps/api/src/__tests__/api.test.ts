import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';
import { validateSafeUrl } from '../services/ssrf-guard';

describe('DocView API & Security Tests', () => {
  const app = createApp();

  describe('SSRF Guard & URL Validation', () => {
    it('allows valid public HTTPS URLs', async () => {
      const res = await validateSafeUrl('https://raw.githubusercontent.com/mozilla/pdf.js/master/web/compressed.tracemonkey-pldi-09.pdf');
      expect(res.isSafe).toBe(true);
    });

    it('blocks localhost access', async () => {
      const res = await validateSafeUrl('http://localhost:8080/secret');
      expect(res.isSafe).toBe(false);
      expect(res.reason).toMatch(/localhost/i);
    });

    it('blocks loopback IP 127.0.0.1', async () => {
      const res = await validateSafeUrl('http://127.0.0.1:3000/doc.pdf');
      expect(res.isSafe).toBe(false);
      expect(res.reason).toMatch(/private or restricted/i);
    });

    it('blocks Cloud Metadata IP 169.254.169.254', async () => {
      const res = await validateSafeUrl('http://169.254.169.254/latest/meta-data');
      expect(res.isSafe).toBe(false);
    });

    it('blocks forbidden protocols like file:// or ftp://', async () => {
      const res = await validateSafeUrl('file:///etc/passwd');
      expect(res.isSafe).toBe(false);
      expect(res.reason).toMatch(/unsupported protocol/i);
    });
  });

  describe('Health Endpoint', () => {
    it('returns status 200 and service metadata', async () => {
      const res = await request(app).get('/health');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
      expect(res.body.service).toBe('DocView API');
    });
  });

  describe('Session Lifecycle API', () => {
    let createdSessionId: string;

    it('rejects session creation with SSRF-violating URL', async () => {
      const res = await request(app)
        .post('/api/v1/sessions')
        .send({
          source: {
            type: 'remote',
            url: 'http://127.0.0.1:9000/internal-doc.pdf',
          },
          filename: 'internal.pdf',
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('SECURITY_VIOLATION');
    });

    it('creates a viewing session for a valid public document', async () => {
      const res = await request(app)
        .post('/api/v1/sessions')
        .send({
          source: {
            type: 'remote',
            url: 'https://raw.githubusercontent.com/mozilla/pdf.js/master/web/compressed.tracemonkey-pldi-09.pdf',
          },
          filename: 'sample.pdf',
          config: {
            theme: 'dark',
            allowDownload: false,
          },
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.sessionId).toBeDefined();
      expect(res.body.viewerUrl).toContain(res.body.sessionId);
      expect(res.body.config.allowDownload).toBe(false);

      createdSessionId = res.body.sessionId;
    });

    it('retrieves an active session by sessionId', async () => {
      const res = await request(app).get(`/api/v1/sessions/${createdSessionId}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.session.sessionId).toBe(createdSessionId);
      expect(res.body.session.status).toBe('active');
    });

    it('revokes an active viewing session', async () => {
      const res = await request(app).delete(`/api/v1/sessions/${createdSessionId}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      // Subsequent get must return 404 (session revoked)
      const checkRes = await request(app).get(`/api/v1/sessions/${createdSessionId}`);
      expect(checkRes.status).toBe(404);
    });

    it('returns 404 for a non-existent sessionId', async () => {
      const res = await request(app).get('/api/v1/sessions/dv_sec_nonexistent');
      expect(res.status).toBe(404);
      expect(res.body.error).toBe('SESSION_NOT_FOUND');
    });
  });
});
