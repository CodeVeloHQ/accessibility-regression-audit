FROM node:22.19.0-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends chromium ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /audit
COPY package*.json ./
RUN npm ci --omit=dev
COPY src ./src
COPY schema ./schema
COPY config.example.yaml ./config.example.yaml
ENV CHROME_PATH=/usr/bin/chromium
ENTRYPOINT ["node", "/audit/src/cli.js"]
