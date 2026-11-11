export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'DocView API',
    version: '1.0.0',
    description:
      'Universal, Reusable, Cross-Platform Document Viewing Infrastructure — REST API Reference for Session Management, Document Streaming, and Conversions.',
  },
  servers: [
    {
      url: 'http://localhost:4000',
      description: 'Local Development Server',
    },
  ],
  paths: {
    '/health': {
      get: {
        summary: 'Health check endpoint',
        responses: {
          200: {
            description: 'API is healthy and operational',
          },
        },
      },
    },
    '/api/v1/sessions': {
      post: {
        summary: 'Create a secure viewing session',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['source', 'filename'],
                properties: {
                  source: {
                    type: 'object',
                    required: ['type', 'url'],
                    properties: {
                      type: { type: 'string', enum: ['remote', 's3', 'upload'] },
                      url: { type: 'string', format: 'uri' },
                    },
                  },
                  filename: { type: 'string', example: 'report.pdf' },
                  config: {
                    type: 'object',
                    properties: {
                      theme: { type: 'string', enum: ['light', 'dark', 'system'] },
                      allowDownload: { type: 'boolean' },
                      allowPrint: { type: 'boolean' },
                      initialPage: { type: 'integer' },
                    },
                  },
                  ttlSeconds: { type: 'integer', example: 7200 },
                },
              },
            },
          },
        },
        responses: {
          201: {
            description: 'Viewing session created successfully',
          },
          400: {
            description: 'Validation error or SSRF security check violation',
          },
        },
      },
    },
    '/api/v1/sessions/{sessionId}': {
      get: {
        summary: 'Get viewing session details and configuration',
        parameters: [
          {
            name: 'sessionId',
            in: 'path',
            required: true,
            schema: { type: 'string' },
          },
        ],
        responses: {
          200: { description: 'Session metadata and status' },
          404: { description: 'Session not found or expired' },
        },
      },
      delete: {
        summary: 'Revoke an active viewing session immediately',
        parameters: [
          {
            name: 'sessionId',
            in: 'path',
            required: true,
            schema: { type: 'string' },
          },
        ],
        responses: {
          200: { description: 'Session successfully revoked' },
          404: { description: 'Session not found' },
        },
      },
    },
    '/api/v1/sessions/{sessionId}/content': {
      get: {
        summary: 'Stream document content with HTTP Range request support',
        parameters: [
          {
            name: 'sessionId',
            in: 'path',
            required: true,
            schema: { type: 'string' },
          },
          {
            name: 'Range',
            in: 'header',
            required: false,
            schema: { type: 'string', example: 'bytes=0-1024' },
          },
        ],
        responses: {
          200: { description: 'Full document binary stream' },
          206: { description: 'Partial Content byte range' },
          403: { description: 'Forbidden URL or unauthorized origin' },
          404: { description: 'Session not found or expired' },
        },
      },
    },
  },
};
