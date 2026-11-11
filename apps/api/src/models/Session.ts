import mongoose, { Schema, Document } from 'mongoose';
import { DocViewConfig } from '@docview/viewer-bridge';

export interface ISession extends Document {
  sessionId: string;
  source: {
    type: 'remote' | 's3' | 'upload';
    url: string;
    mimeType?: string;
  };
  filename: string;
  config: DocViewConfig;
  clientAppId?: string;
  allowedOrigins?: string[];
  status: 'active' | 'revoked' | 'expired';
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const SessionSchema = new Schema<ISession>(
  {
    sessionId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    source: {
      type: {
        type: String,
        enum: ['remote', 's3', 'upload'],
        required: true,
      },
      url: {
        type: String,
        required: true,
      },
      mimeType: String,
    },
    filename: {
      type: String,
      required: true,
    },
    config: {
      theme: { type: String, enum: ['light', 'dark', 'system'], default: 'dark' },
      showToolbar: { type: Boolean, default: true },
      showSidebar: { type: Boolean, default: true },
      showThumbnails: { type: Boolean, default: true },
      allowDownload: { type: Boolean, default: true },
      allowPrint: { type: Boolean, default: true },
      allowFullscreen: { type: Boolean, default: true },
      initialPage: { type: Number, default: 1 },
      initialZoom: { type: Schema.Types.Mixed, default: 'fit-width' },
      scrollMode: { type: String, enum: ['continuous', 'single-page'], default: 'continuous' },
    },
    clientAppId: {
      type: String,
      index: true,
    },
    allowedOrigins: [String],
    status: {
      type: String,
      enum: ['active', 'revoked', 'expired'],
      default: 'active',
      index: true,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 }, // MongoDB TTL index: automatically deletes expired sessions!
    },
  },
  {
    timestamps: true,
  }
);

export const SessionModel = mongoose.model<ISession>('Session', SessionSchema);
