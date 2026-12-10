const os = require('node:os');

// Samples are collected only when a client requests health data.
module.exports = function registerHealthRoutes({ app, fs, DOWNLOAD_DIR, STREAM_DIR, DATA_DIR, jobs, streamJobs, MAX_STREAM_CACHE_BYTES }) {
  let previousCpu = null;
  let storageCache = null;
  let storageRequest = null;
  const history = [];
  const readCpu = () => os.cpus().reduce((sum, cpu) => {
    sum.idle += cpu.times.idle;
    sum.total += Object.values(cpu.times).reduce((a, b) => a + b, 0);
    return sum;
  }, { idle: 0, total: 0 });
  async function memory() {
    const result = { total: os.totalmem(), available: os.freemem(), swapTotal: null, swapUsed: null };
    if (process.platform === 'linux') {
      try {
        const info = Object.fromEntries((await fs.promises.readFile('/proc/meminfo', 'utf8')).split('\n').map(line => {
          const match = line.match(/^(\w+):\s+(\d+)/);
          return match ? [match[1], Number(match[2]) * 1024] : ['', 0];
        }));
        result.available = info.MemAvailable ?? result.available;
        result.swapTotal = info.SwapTotal ?? null;
        result.swapUsed = info.SwapTotal != null && info.SwapFree != null ? info.SwapTotal - info.SwapFree : null;
      } catch { /* OS fallback */ }
    }
    result.used = Math.max(0, result.total - result.available);
    result.percent = result.total ? result.used / result.total * 100 : null;
    return result;
  }
  async function filesystem(directory) {
    try {
      const stat = await fs.promises.statfs(directory);
      const total = Number(stat.blocks) * Number(stat.bsize);
      const available = Number(stat.bavail) * Number(stat.bsize);
      const used = (Number(stat.blocks) - Number(stat.bfree)) * Number(stat.bsize);
      return { total, available, used, percent: total ? used / total * 100 : null };
    } catch { return null; }
  }
  async function storage() {
    if (storageCache && Date.now() - storageCache.at < 60_000) return storageCache.value;
    if (storageRequest) return storageRequest;
    storageRequest = (async () => {
      let video = 0, audio = 0, other = 0, cache = 0, appData = 0, count = 0, partial = false;
      const walk = async (root, kind) => {
        const pending = [root];
        while (pending.length && count < 20_000) {
          const dir = pending.pop();
          let entries;
          try { entries = await fs.promises.readdir(dir, { withFileTypes: true }); } catch { partial = true; continue; }
          for (const entry of entries) {
            if (++count > 20_000) { partial = true; break; }
            const file = require('node:path').join(dir, entry.name);
            if (entry.isDirectory()) {
              if (kind !== 'data' || (file !== STREAM_DIR && file !== DOWNLOAD_DIR)) pending.push(file);
            }
            else if (entry.isFile()) {
              let size; try { size = (await fs.promises.stat(file)).size; } catch { partial = true; continue; }
              if (kind === 'cache') cache += size;
              else if (kind === 'data') appData += size;
              else if (/\.(mp3|m4a|opus|ogg|flac|wav|aac)$/i.test(entry.name)) audio += size;
              else if (/\.(mp4|mkv|webm|mov|avi)$/i.test(entry.name)) video += size;
              else other += size;
            }
          }
        }
        if (pending.length) partial = true;
      };
      await walk(DOWNLOAD_DIR, 'downloads');
      await walk(STREAM_DIR, 'cache');
      if (DATA_DIR) await walk(DATA_DIR, 'data');
      const value = { video, audio, other, cache, appData, partial, cacheLimit: MAX_STREAM_CACHE_BYTES };
      storageCache = { at: Date.now(), value };
      return value;
    })().finally(() => { storageRequest = null; });
    return storageRequest;
  }
  async function containerLimits() {
    if (process.platform !== 'linux') return null;
    try {
      const [memoryMax, memoryCurrent, cpuMax] = await Promise.all([
        fs.promises.readFile('/sys/fs/cgroup/memory.max', 'utf8'),
        fs.promises.readFile('/sys/fs/cgroup/memory.current', 'utf8'),
        fs.promises.readFile('/sys/fs/cgroup/cpu.max', 'utf8')
      ]);
      const [quota, period] = cpuMax.trim().split(/\s+/);
      const limit = memoryMax.trim() === 'max' ? null : Number(memoryMax);
      const cores = quota === 'max' ? null : Number(quota) / Number(period);
      if (!Number.isFinite(limit) && !Number.isFinite(cores)) return null;
      return { memoryLimit: Number.isFinite(limit) ? limit : null, memoryUsed: Number(memoryCurrent) || 0, cpuCores: Number.isFinite(cores) ? cores : null };
    } catch { return null; }
  }
  app.get('/api/system-health', async (_req, res) => {
    try {
      const cpu = readCpu();
      const delta = previousCpu && cpu.total - previousCpu.total;
      const percent = delta > 0 ? Math.max(0, Math.min(100, (1 - (cpu.idle - previousCpu.idle) / delta) * 100)) : null;
      previousCpu = cpu;
      const [ram, downloadsDisk, cacheDisk, breakdown, limits] = await Promise.all([memory(), filesystem(DOWNLOAD_DIR), filesystem(STREAM_DIR), storage(), containerLimits()]);
      const now = Date.now();
      // Avoid duplicate samples from multiple open tabs and bound memory use.
      if (!history.length || now - history[history.length - 1].at >= 4000) {
        history.push({ at: now, cpu: percent, memory: ram.percent });
        if (history.length > 60) history.shift();
      }
      res.set('Cache-Control', 'no-store');
      res.json({ updatedAt: now, scope: 'host', containerLimits: limits, cpu: { percent, cores: os.cpus().length, load: os.loadavg() }, memory: ram,
        disk: { downloads: downloadsDisk, cache: cacheDisk }, storage: breakdown, history,
        activity: { downloads: Object.values(jobs).filter(j => j.status === 'processing').length,
          streams: Object.values(streamJobs).filter(j => ['downloading', 'converting'].includes(j.status)).length, processMemory: process.memoryUsage().rss, appUptime: process.uptime(), serverUptime: os.uptime() } });
    } catch { res.status(503).json({ error: 'System health is temporarily unavailable.' }); }
  });
};
