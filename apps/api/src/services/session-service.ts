import crypto from 'crypto';
import mongoose from 'mongoose';
import { SessionModel, ISession } from '../models/Session';
import { env } from '../config/env';
import { DocViewConfig } from '@docview/viewer-bridge';

export interface CreateSessionDTO {
  source: {
    type: 'remote' | 's3' | 'upload';
    url: string;
    mimeType?: string;
  };
  filename: string;
  config?: DocViewConfig;
  ttlSeconds?: number;
  clientAppId?: string;
  allowedOrigins?: string[];
}

// In-memory fallback map for offline/testing mode when MongoDB is not connected
const inMemorySessions = new Map<string, any>();

export class SessionService {
  private static isMongoConnected(): boolean {
    return mongoose.connection.readyState === 1;
  }

  public static async createSession(dto: CreateSessionDTO): Promise<any> {
    const randomHex = crypto.randomBytes(16).toString('hex');
    const sessionId = `dv_sec_${randomHex}`;
    const ttl = dto.ttlSeconds || env.SESSION_DEFAULT_TTL_SECONDS;
    const expiresAt = new Date(Date.now() + ttl * 1000);

    const sessionData = {
      sessionId,
      source: dto.source,
      filename: dto.filename,
      config: dto.config || {},
      clientAppId: dto.clientAppId,
      allowedOrigins: dto.allowedOrigins || [],
      status: 'active' as const,
      expiresAt,
    };

    if (this.isMongoConnected()) {
      const created = await SessionModel.create(sessionData);
      return created.toObject();
    } else {
      // Memory store fallback
      inMemorySessions.set(sessionId, { ...sessionData, createdAt: new Date() });
      return inMemorySessions.get(sessionId);
    }
  }

  public static async getSession(sessionId: string): Promise<any | null> {
    if (this.isMongoConnected()) {
      const session = await SessionModel.findOne({ sessionId });
      if (!session) return null;
      if (session.status !== 'active') return null;
      if (session.expiresAt.getTime() <= Date.now()) return null;
      return session.toObject();
    } else {
      const session = inMemorySessions.get(sessionId);
      if (!session) return null;
      if (session.status !== 'active') return null;
      if (session.expiresAt.getTime() <= Date.now()) {
        inMemorySessions.delete(sessionId);
        return null;
      }
      return session;
    }
  }

  public static async revokeSession(sessionId: string): Promise<boolean> {
    if (this.isMongoConnected()) {
      const result = await SessionModel.updateOne(
        { sessionId },
        { $set: { status: 'revoked' } }
      );
      return result.modifiedCount > 0;
    } else {
      const session = inMemorySessions.get(sessionId);
      if (session) {
        session.status = 'revoked';
        return true;
      }
      return false;
    }
  }
}
