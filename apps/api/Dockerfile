FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
RUN npm ci -w apps/api --omit=dev --no-audit --no-fund
COPY apps/api apps/api
RUN cd apps/api && npx prisma generate && mkdir /data && chown node /data
ENV NODE_ENV=production DATA_DIR=/data
USER node
WORKDIR /app/apps/api
CMD ["node", "src/index.ts"]
