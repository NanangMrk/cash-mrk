FROM node:24-bookworm-slim AS bangun
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
RUN npm ci -w apps/web --no-audit --no-fund
COPY design design
COPY apps/web apps/web
RUN npm run build -w apps/web

FROM nginx:1.29-alpine
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=bangun /app/apps/web/dist /usr/share/nginx/html
