# syntax=docker/dockerfile:1
# Multi-stage build for React frontend (Budget < 60 MB)
FROM node:22.14.0-alpine3.20 AS builder

WORKDIR /app
COPY package.json ./
RUN npm install

COPY . ./
RUN npm run build

# Runner stage using minimal Nginx
FROM nginx:1.27.2-alpine-slim

# Set default SERVER_NAME if not supplied
ENV SERVER_NAME=shoplite.test

# Copy nginx template configuration and SSL auto-enabler entrypoint
COPY default.conf.template /etc/nginx/templates/default.conf.template
COPY 40-enable-ssl.sh /docker-entrypoint.d/40-enable-ssl.sh

# Copy compiled static HTML/JS/CSS assets
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80 443

# Healthcheck testing frontend server (use 127.0.0.1 to avoid IPv6 localhost resolution issues in Alpine)
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- --header="Host: ${SERVER_NAME}" http://127.0.0.1/health || exit 1

# Exec-form CMD
CMD ["nginx", "-g", "daemon off;"]
