# syntax=docker/dockerfile:1.7
# Backend only. PostgreSQL and Redis are external services.
# The app scaffold must provide package.json, package-lock.json, src/ and a dist/ build.
ARG NODE_VERSION=26.15.0

FROM node:${NODE_VERSION}-bookworm-slim AS deps
WORKDIR /app
ENV NODE_ENV=development
COPY package.json package-lock.json ./
RUN npm ci

FROM deps AS build
WORKDIR /app
COPY tsconfig*.json ./
COPY src ./src
COPY content ./content
# If the scaffold keeps migrations outside src, copy them here and expose a migrate target.
RUN npm run build \
  && npm prune --omit=dev

# Local development target. Source is mounted by docker-compose dev profile.
FROM deps AS dev
WORKDIR /app
ENV NODE_ENV=development
COPY tsconfig*.json ./
COPY src ./src
CMD ["npm", "run", "dev"]

# One-off migration target. Run with DATABASE_URL pointing to the external DB.
FROM build AS migrate
ENV NODE_ENV=production
CMD ["node", "dist/db/migrate-cli.js"]

FROM node:${NODE_VERSION}-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000
RUN apt-get update \
  && apt-get install -y --no-install-recommends tini ca-certificates \
  && rm -rf /var/lib/apt/lists/*
COPY --from=build --chown=node:node /app/package.json /app/package-lock.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/content ./content
USER node
EXPOSE 3000
STOPSIGNAL SIGTERM
HEALTHCHECK --interval=30s --timeout=3s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["node", "dist/server.js"]
