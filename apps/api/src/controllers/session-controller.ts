import { Request, Response } from 'express';
import { z } from 'zod';
import { SessionService } from '../services/session-service';
import { validateSafeUrl } from '../services/ssrf-guard';
import { streamRemoteDocument } from '../services/stream-service';
import { env } from '../config/env';

const createSessionSchema = z.object({
  source: z.object({
    type: z.enum(['remote', 's3', 'upload']),
    url: z.string().url(),
    mimeType: z.string().optional(),
  }),
  filename: z.string().min(1),
  config: z
    .object({
      theme: z.enum(['light', 'dark', 'system']).optional(),
      showToolbar: z.boolean().optional(),
      showSidebar: z.boolean().optional(),
      showThumbnails: z.boolean().optional(),
      allowDownload: z.boolean().optional(),
      allowPrint: z.boolean().optional(),
      allowFullscreen: z.boolean().optional(),
      initialPage: z.number().int().positive().optional(),
      initialZoom: z.union([z.number(), z.enum(['fit-width', 'fit-page'])]).optional(),
      scrollMode: z.enum(['continuous', 'single-page']).optional(),
    })
    .optional(),
  ttlSeconds: z.number().int().positive().optional(),
  clientAppId: z.string().optional(),
  allowedOrigins: z.array(z.string()).optional(),
});

export class SessionController {
  public static async create(req: Request, res: Response): Promise<void> {
    try {
      const parsed = createSessionSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: 'VALIDATION_ERROR',
          details: parsed.error.format(),
        });
        return;
      }

      // Check SSRF safety of source URL upfront
      const ssrfCheck = await validateSafeUrl(parsed.data.source.url);
      if (!ssrfCheck.isSafe) {
        res.status(400).json({
          error: 'SECURITY_VIOLATION',
          message: `The provided document URL failed safety checks: ${ssrfCheck.reason}`,
        });
        return;
      }

      const session = await SessionService.createSession(parsed.data);

      res.status(201).json({
        success: true,
        sessionId: session.sessionId,
        viewerUrl: `${env.VIEWER_BASE_URL}/view/${session.sessionId}`,
        expiresAt: session.expiresAt,
        config: session.config,
      });
    } catch (err: any) {
      res.status(500).json({
        error: 'INTERNAL_SERVER_ERROR',
        message: err?.message || 'Failed to create viewing session',
      });
    }
  }

  public static async get(req: Request, res: Response): Promise<void> {
    try {
      const { sessionId } = req.params;
      const session = await SessionService.getSession(sessionId);

      if (!session) {
        res.status(404).json({
          error: 'SESSION_NOT_FOUND',
          message: 'The requested viewing session does not exist or has expired.',
        });
        return;
      }

      res.json({
        success: true,
        session: {
          sessionId: session.sessionId,
          filename: session.filename,
          config: session.config,
          status: session.status,
          expiresAt: session.expiresAt,
        },
      });
    } catch (err: any) {
      res.status(500).json({
        error: 'INTERNAL_SERVER_ERROR',
        message: err?.message || 'Failed to retrieve session',
      });
    }
  }

  public static async revoke(req: Request, res: Response): Promise<void> {
    try {
      const { sessionId } = req.params;
      const revoked = await SessionService.revokeSession(sessionId);

      if (!revoked) {
        res.status(404).json({
          error: 'SESSION_NOT_FOUND',
          message: 'Session could not be found to revoke.',
        });
        return;
      }

      res.json({
        success: true,
        message: `Viewing session ${sessionId} has been successfully revoked.`,
      });
    } catch (err: any) {
      res.status(500).json({
        error: 'INTERNAL_SERVER_ERROR',
        message: err?.message || 'Failed to revoke session',
      });
    }
  }

  public static async getContent(req: Request, res: Response): Promise<void> {
    try {
      const { sessionId } = req.params;
      const session = await SessionService.getSession(sessionId);

      if (!session) {
        res.status(404).json({
          error: 'SESSION_EXPIRED_OR_NOT_FOUND',
          message: 'Document session is invalid, revoked or expired.',
        });
        return;
      }

      // Check origin header against allowedOrigins if specified
      const requestOrigin = req.headers.origin;
      if (
        session.allowedOrigins &&
        session.allowedOrigins.length > 0 &&
        requestOrigin &&
        !session.allowedOrigins.includes(requestOrigin)
      ) {
        res.status(403).json({
          error: 'ORIGIN_FORBIDDEN',
          message: 'Embedding origin is not authorized for this viewing session.',
        });
        return;
      }

      const rangeHeader = req.headers.range;
      await streamRemoteDocument(session.source.url, res, rangeHeader);
    } catch (err: any) {
      if (!res.headersSent) {
        res.status(500).json({
          error: 'CONTENT_STREAM_ERROR',
          message: err?.message || 'Failed to stream document content',
        });
      }
    }
  }
}
