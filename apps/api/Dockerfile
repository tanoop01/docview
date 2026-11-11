# Multi-stage production Dockerfile for DocView Backend API
FROM node:22-alpine AS base
RUN npm install -g pnpm@12.18.0

FROM base AS builder
WORKDIR /app
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml turbo.json tsconfig.base.json ./
COPY packages/ ./packages/
COPY apps/api/ ./apps/api/

RUN pnpm approve-builds --all && pnpm --filter @docview/api... install
RUN pnpm --filter @docview/api build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4000

# Create unprivileged runner user
RUN addgroup -S docview && adduser -S docview -G docview

COPY --from=builder /app/apps/api/dist ./dist
COPY --from=builder /app/apps/api/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules

USER docview
EXPOSE 4000

CMD ["node", "dist/index.js"]
