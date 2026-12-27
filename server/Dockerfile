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
# A heap of 2304 MiB rather than the 1632 MiB Node gives it of the container's 3072: with 1.2 to 1.35 GB alive after
# each full collection, V8, which puts the next one halfway to its limit at most, marked the whole heap every 70
# seconds on 13 December 2026, the main thread 2 seconds of each time, and the holds came then (DEPLOY.md).
# With the last three flags only the limit of the heap and its buffers together starts a full collection. V8 also began
# one whenever the buffers outside the heap had grown by 64 MB since the last (operators' replies, the metrics, each
# minute's save), and the turn that made the buffers marked the whole heap before it let the loop go, 0.5 to 1 second:
# in a copy of the cache, 88 full collections an hour. Now the heap grows by half before the next: 32 an hour, a third
# of the time held (docs/OBSERVABILITY.md, event_loop_held). None is made only to hand memory back.
# CACHE_GC_FLAGS, set in Coolify, takes the place of those three, without a build (DEPLOY.md).
CMD ["sh", "-c", "exec node --v8-pool-size=1 --max-old-space-size=2304 ${CACHE_GC_FLAGS:---external-memory-accounted-in-global-limit --heap-growing-percent=50 --no-memory-reducer} cache.mjs"]
