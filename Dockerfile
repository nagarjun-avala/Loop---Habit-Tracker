# The Loop web app. Build: docker build --build-arg API_ORIGIN=https://your-api.example.com -t loop-web .
# The API's address and the contact details are built in, so changing one means building again.
ARG NODE_VERSION=22

FROM node:${NODE_VERSION}-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS build
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Where this app forwards /api/v1 to, as seen from inside its container
ARG API_ORIGIN
# Shown on the Contact, Terms, Privacy and Refund pages (see .env.local.example)
ARG NEXT_PUBLIC_OPERATOR_NAME
ARG NEXT_PUBLIC_CONTACT_EMAIL
ARG NEXT_PUBLIC_CONTACT_PHONE
ARG NEXT_PUBLIC_CONTACT_ADDRESS
RUN test -n "$API_ORIGIN" || { echo "Set the API's address: --build-arg API_ORIGIN=https://your-api.example.com" >&2; exit 1; }
RUN BUILD_STANDALONE=true npm run build

FROM base AS runtime
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static .next/static
COPY --from=build --chown=node:node /app/public public
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --start-interval=2s \
  CMD ["node", "-e", "fetch(`http://127.0.0.1:${process.env.PORT}/login`).then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "server.js"]
