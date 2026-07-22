FROM node:22-slim AS builder
WORKDIR /app
COPY package.json package-lock.json* ./
COPY packages/core/package.json packages/core/package.json
COPY apps/dashboard/package.json apps/dashboard/package.json
RUN npm install --no-audit --no-fund
COPY packages/core packages/core
COPY apps/dashboard apps/dashboard
RUN npm run build -w apps/dashboard

FROM node:22-slim
WORKDIR /app
COPY --from=builder /app ./
ENV PORT=3000
EXPOSE 3000
CMD ["npm", "run", "start", "-w", "apps/dashboard"]
