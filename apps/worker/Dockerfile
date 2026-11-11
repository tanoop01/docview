# Production Isolated Container for DocView Office Conversion Worker
FROM node:22-bookworm-slim

# Install Headless LibreOffice and minimal font packages
RUN apt-get update && apt-get install -y --no-install-recommends \
    libreoffice-writer \
    libreoffice-calc \
    libreoffice-impress \
    fonts-liberation \
    fonts-dejavu-core \
    default-jre-headless \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Create unprivileged application user
RUN groupadd -r docview && useradd -r -g docview -m docview

WORKDIR /app

# Setup temp directory for document processing with strict permissions
RUN mkdir -p /tmp/docview && chown -R docview:docview /tmp/docview

# Copy package descriptors and built files
COPY package.json ./
RUN npm install -g pnpm@12.18.0

USER docview

ENV NODE_ENV=production
ENV LIBREOFFICE_PATH=/usr/bin/soffice
ENV TEMP_STORAGE_DIR=/tmp/docview

CMD ["node", "dist/index.js"]
