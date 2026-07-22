FROM node:22-slim

WORKDIR /app

COPY package.json package-lock.json* ./
COPY packages/core/package.json packages/core/package.json
COPY packages/mcp-server/package.json packages/mcp-server/package.json

RUN npm install --omit=dev --no-audit --no-fund

COPY packages/core packages/core
COPY packages/mcp-server packages/mcp-server

ENV PORT=3333
EXPOSE 3333

CMD ["node", "packages/mcp-server/src/server-http.js"]
