import http from 'http';
import https from 'https';
import { URL } from 'url';
import { Response } from 'express';
import { validateSafeUrl } from './ssrf-guard';

/**
 * Streams a remote document safely to an Express response with HTTP Range request support
 */
export async function streamRemoteDocument(
  targetUrl: string,
  res: Response,
  rangeHeader?: string
): Promise<void> {
  // 1. SSRF Safety check
  const safety = await validateSafeUrl(targetUrl);
  if (!safety.isSafe) {
    res.status(403).json({
      error: 'FORBIDDEN_URL',
      message: `Access to target document URL is blocked by security policy: ${safety.reason}`,
    });
    return;
  }

  const parsedUrl = new URL(targetUrl);
  const clientLib = parsedUrl.protocol === 'https:' ? https : http;

  const headers: Record<string, string> = {
    'User-Agent': 'DocView-Proxy/1.0',
    Accept: '*/*',
  };

  if (rangeHeader) {
    headers['Range'] = rangeHeader;
  }

  const request = clientLib.get(
    targetUrl,
    { headers, timeout: 30000 },
    (incomingRes) => {
      const statusCode = incomingRes.statusCode || 200;

      // Handle HTTP redirects safely (re-validating the redirect URL against SSRF)
      if ([301, 302, 307, 308].includes(statusCode) && incomingRes.headers.location) {
        const redirectUrl = new URL(incomingRes.headers.location, targetUrl).toString();
        // Recurse to stream redirect target
        streamRemoteDocument(redirectUrl, res, rangeHeader).catch((err) => {
          if (!res.headersSent) {
            res.status(502).json({ error: 'GATEWAY_ERROR', message: err.message });
          }
        });
        return;
      }

      if (statusCode >= 400) {
        res.status(statusCode).json({
          error: 'DOCUMENT_FETCH_FAILED',
          message: `Remote server responded with HTTP ${statusCode}`,
        });
        return;
      }

      // Forward relevant headers
      const contentType = incomingRes.headers['content-type'] || 'application/pdf';
      const contentLength = incomingRes.headers['content-length'];
      const contentRange = incomingRes.headers['content-range'];
      const acceptRanges = incomingRes.headers['accept-ranges'] || 'bytes';

      res.status(statusCode);
      res.setHeader('Content-Type', contentType);
      res.setHeader('Accept-Ranges', acceptRanges);
      if (contentLength) res.setHeader('Content-Length', contentLength);
      if (contentRange) res.setHeader('Content-Range', contentRange);

      // Pipe data stream directly
      incomingRes.pipe(res);
    }
  );

  request.on('error', (err) => {
    if (!res.headersSent) {
      res.status(502).json({
        error: 'PROXY_NETWORK_ERROR',
        message: `Failed to fetch remote document: ${err.message}`,
      });
    }
  });

  request.on('timeout', () => {
    request.destroy();
    if (!res.headersSent) {
      res.status(504).json({
        error: 'GATEWAY_TIMEOUT',
        message: 'Timed out while streaming remote document',
      });
    }
  });
}
