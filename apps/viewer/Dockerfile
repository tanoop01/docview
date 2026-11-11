# Multi-stage production Dockerfile for DocView Hosted Viewer
FROM node:22-alpine AS base
RUN npm install -g pnpm@12.18.0

FROM base AS builder
WORKDIR /app
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml turbo.json tsconfig.base.json ./
COPY packages/ ./packages/
COPY apps/viewer/ ./apps/viewer/

RUN pnpm approve-builds --all && pnpm --filter @docview/viewer... install
RUN pnpm --filter @docview/viewer build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000

# Create non-root runner user
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs

COPY --from=builder /app/apps/viewer/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/apps/viewer/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/viewer/.next/static ./.next/static

USER nextjs
EXPOSE 3000

CMD ["node", "apps/viewer/server.js"]
