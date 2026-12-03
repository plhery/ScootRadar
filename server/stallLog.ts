import { PerformanceObserver, performance } from 'node:perf_hooks';

/** CPU time used so far, in microseconds: the main thread's own, and the whole process's with its other threads'. */
export interface CpuTimes {
  thread: number;
  process: number;
}

function cpuTimes(): CpuTimes {
  const thread = process.threadCpuUsage();
  const all = process.cpuUsage();
  return { thread: thread.user + thread.system, process: all.user + all.system };
}

/**
 * Logs the event loop held for `thresholdMs` or more, with the collections that ended around it, and
 * any garbage collection half that long. The cache held it for about 3.5 seconds every 20 minutes, at
 * minute 11 of the idle cycle, from 22 October 2026 on, and Prometheus could not say which feed or
 * whether the collector did it. Each collection ended around it comes with when, in milliseconds from
 * the moment the loop was let go: one whose own work held it ends just after.
 *
 * Each hold also says how much CPU time the main thread (`mainCpuMs`) and the whole process (`processCpuMs`)
 * used from the check before it to the one after (the hold and up to `checkMs` more). The holds rose from 28 on 1
 * December 2026 to 65 on the 2nd, most of them from 14:00 UTC, and of the 95 from 08:23 on the 1st to 06:30 on the
 * 3rd, 12 began as Prometheus read the gauges and 7 within a second of the minute's save: the others came at any
 * second, no one feed's collection ending after more than 5 of them, with no garbage collection of half a second,
 * while Manhattan's bikes were answered in 39 ms of the loop (Server-Timing's read, filter and serialise). A main
 * thread that used about as long as it held the loop did the work itself, its
 * JavaScript or a collection of garbage on it; one that used much less was stopped, as when the container has used
 * its two CPUs for the period (`nr_throttled` in its cpu.stat), which the process's time beside it shows.
 */
export function watchStalls(log: (line: string) => void, thresholdMs = 1_000, checkMs = 250, cpu: () => CpuTimes = cpuTimes) {
  const ended: { id: string; at: number }[] = [];
  let last = performance.now();
  let lastCpu = cpu();
  const timer = setInterval(() => {
    const now = performance.now();
    const used = cpu();
    const heldMs = now - last - checkMs;
    const mainCpuMs = Math.round((used.thread - lastCpu.thread) / 1000);
    const processCpuMs = Math.round((used.process - lastCpu.process) / 1000);
    last = now;
    lastCpu = used;
    if (heldMs < thresholdMs) return;
    // The collection that held it may end a few awaits later: those ending up to two seconds after count.
    const from = now - heldMs - 2_000;
    const until = now + 2_000;
    setTimeout(() => log(JSON.stringify({ event: 'event_loop_held', ms: Math.round(heldMs), mainCpuMs, processCpuMs,
      ended: ended.filter(entry => entry.at >= from && entry.at <= until)
        .map(entry => ({ id: entry.id, ms: Math.round(entry.at - now) })) })), 2_000).unref();
  }, checkMs);
  timer.unref();
  const collections = new PerformanceObserver(list => {
    for (const entry of list.getEntries()) {
      if (entry.duration >= thresholdMs / 2) {
        log(JSON.stringify({ event: 'gc_pause', ms: Math.round(entry.duration), kind: (entry as { detail?: { kind?: number } }).detail?.kind }));
      }
    }
  });
  collections.observe({ entryTypes: ['gc'] });
  return {
    /** A collection of the feed ended now. */
    ended(id: string) {
      ended.push({ id, at: performance.now() });
      if (ended.length > 64) ended.shift();
    },
    stop() {
      clearInterval(timer);
      collections.disconnect();
    },
  };
}
