# Image for the Quality Control test stack (hdn-test.compose.yml). Not a production image: it keeps the
# development dependencies, because migration and seed need prisma and tsx.
FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
ENV NEXT_TELEMETRY_DISABLED=1
RUN mkdir -p /app /data && chown node:node /app /data
WORKDIR /app
USER node
COPY --chown=node:node package.json package-lock.json prisma.config.ts ./
COPY --chown=node:node prisma ./prisma
RUN npm ci --no-audit --no-fund
COPY --chown=node:node . .
EXPOSE 3000
# The build runs at start: cached pages read the database, and the seed gives products new ids on every run.
CMD ["sh", "-c", "npm run build && exec npm start"]
