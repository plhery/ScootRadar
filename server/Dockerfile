FROM node:26-alpine AS build
WORKDIR /app
COPY server/package.json server/package-lock.json ./
RUN npm ci --ignore-scripts
COPY tsconfig.json ./
COPY data ./data
COPY src ./src
COPY server ./server
RUN ./node_modules/.bin/esbuild server/scooter-cache.ts --bundle --platform=node --format=esm --target=node26 --outfile=cache.mjs

FROM node:26-alpine
WORKDIR /app
RUN mkdir /data && chown node:node /data
COPY --from=build /app/cache.mjs ./cache.mjs
USER node
ENV NODE_ENV=production PORT=3001 SCOOTER_SNAPSHOT_PATH=/data/scooters.json
EXPOSE 3001
HEALTHCHECK --interval=2s --timeout=5s --start-period=60s --retries=10 CMD node -e "fetch('http://localhost:3001/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
# One V8 worker thread rather than Node's four: the container has two CPUs (DEPLOY.md), and the four collecting
# the garbage of a 1.3 GB heap beside the main thread took more than both, so the kernel stopped the main thread
# mid-collection until the next 100 ms (docs/OBSERVABILITY.md, event_loop_held).
CMD ["node", "--v8-pool-size=1", "cache.mjs"]
