FROM node:24-bookworm-slim AS web
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
RUN npm ci -w apps/web --no-audit --no-fund
COPY design design
COPY apps/web apps/web
RUN npm run build -w apps/web

FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
RUN npm ci -w apps/api --omit=dev --no-audit --no-fund && npm cache clean --force
COPY apps/api apps/api
RUN cd apps/api && npx prisma generate && mkdir /data && chown node /data
COPY --from=web /app/apps/web/dist apps/web/dist
ENV NODE_ENV=production DATA_DIR=/data
USER node
WORKDIR /app/apps/api
CMD ["node", "src/index.ts"]
