import { useEffect, useState } from 'react';
import { Button } from '@mui/material';
import { api } from '../utils';

const size = (n) => n == null ? 'Unavailable' : n < 1024 ** 3 ? `${(n / 1024 ** 2).toFixed(0)} MB` : `${(n / 1024 ** 3).toFixed(1)} GB`;
const percent = (n) => n == null ? '—' : `${Math.round(n)}%`;
const uptime = (seconds) => `${Math.floor(seconds / 86400)}d ${Math.floor(seconds / 3600 % 24)}h`;
function Chart({ history, field, label }) {
  const values = history.filter(point => point[field] != null);
  if (values.length < 2) return <div className="health-chart-placeholder">Collecting history…</div>;
  const points = values.map((point, index) => `${index * 100 / (values.length - 1)},${40 - Math.max(0, Math.min(100, point[field])) * .4}`).join(' ');
  return <svg className="health-chart" viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label={`${label} recent history`}><polyline points={points} fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" /></svg>;
}
function Resource({ title, value, detail, history, field }) {
  return <section className="health-resource"><div className="health-resource-heading"><strong>{title}</strong><b>{percent(value)}</b></div><div className="health-meter" role="progressbar" aria-label={`${title} utilization`} aria-valuemin={0} aria-valuemax={100} {...(value == null ? {} : { 'aria-valuenow': Math.round(value) })}><span className={value >= 90 ? 'warning' : ''} style={{ width: `${value || 0}%` }} /></div><p>{detail}</p>{history && <Chart history={history} field={field} label={title} />}</section>;
}
export default function SystemHealth() {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!open) return undefined;
    let stopped = false, timer, controller, generation = 0;
    const load = async () => {
      if (document.hidden || stopped) return;
      const request = ++generation;
      controller = new AbortController();
      try { const result = await api('/api/system-health', { signal: controller.signal }); if (!stopped && request === generation) { setData(result); setError(''); } }
      catch (err) { if (!stopped && request === generation && err.name !== 'AbortError') setError('Could not update server health.'); }
      if (!stopped && request === generation && !document.hidden) timer = setTimeout(load, 5000);
    };
    const visibility = () => { generation++; clearTimeout(timer); controller?.abort(); if (!document.hidden) load(); };
    document.addEventListener('visibilitychange', visibility);
    load();
    return () => { stopped = true; clearTimeout(timer); controller?.abort(); document.removeEventListener('visibilitychange', visibility); };
  }, [open, retry]);
  const disk = data?.disk.downloads;
  return <details className="diagnostics-panel health-panel" onToggle={event => setOpen(event.currentTarget.open)}><summary>System health</summary>
    {!data && !error && <p className="health-muted">Checking server…</p>}
    {error && <p role="status" className="health-error">{error} {data && 'Showing the last successful update.'} <Button size="small" onClick={() => setRetry(n => n + 1)}>Retry</Button></p>}
    {data && <div className="health-content">
      <p className="health-muted">Host metrics · Updated {new Date(data.updatedAt).toLocaleTimeString()}{error ? ' · Stale' : ''}</p>
      <div className="health-resources">
        <Resource title="CPU" value={data.cpu.percent} detail={`${data.cpu.cores} logical cores · Load ${data.cpu.load.map(n => n.toFixed(2)).join(' / ')}`} history={data.history} field="cpu" />
        <Resource title="Memory" value={data.memory.percent} detail={`${size(data.memory.used)} used of ${size(data.memory.total)} · ${size(data.memory.available)} available`} history={data.history} field="memory" />
        <Resource title="Downloads disk" value={disk?.percent} detail={disk ? `${size(disk.available)} available of ${size(disk.total)}` : 'Unavailable'} />
      </div>
      {disk && (disk.percent >= 90 || disk.available < 2 * 1024 ** 3) && <p className="health-error" role="status">Download storage is running low.</p>}
      <div className="health-details"><p><span>Saved video</span><strong>{size(data.storage.video)}</strong></p><p><span>Saved audio</span><strong>{size(data.storage.audio)}</strong></p><p><span>Other download files</span><strong>{size(data.storage.other)}</strong></p><p><span>Application data</span><strong>{size(data.storage.appData)}</strong></p><p><span>Streaming cache</span><strong>{size(data.storage.cache)} / {size(data.storage.cacheLimit)}</strong></p><p><span>Cache filesystem available</span><strong>{size(data.disk.cache?.available)}</strong></p><p><span>Swap used</span><strong>{data.memory.swapTotal == null ? 'Unavailable' : `${size(data.memory.swapUsed)} / ${size(data.memory.swapTotal)}`}</strong></p><p><span>Active jobs</span><strong>{data.activity.downloads} downloads · {data.activity.streams} streams</strong></p><p><span>App memory</span><strong>{size(data.activity.processMemory)}</strong></p><p><span>App / server uptime</span><strong>{uptime(data.activity.appUptime)} / {uptime(data.activity.serverUptime)}</strong></p></div>
      {data.storage.partial && <p className="health-muted">Storage scan is incomplete or was limited to 20,000 entries.</p>}
      {data.containerLimits && <p className="health-muted">Cgroup limits: {data.containerLimits.memoryLimit ? `${size(data.containerLimits.memoryUsed)} used of ${size(data.containerLimits.memoryLimit)} memory` : 'memory unrestricted'}{data.containerLimits.cpuCores != null ? ` / ${data.containerLimits.cpuCores.toFixed(2)} CPU cores` : ''}.</p>}
      <p className="health-muted">Host figures may differ from container limits. Storage totals refresh at most once a minute.</p>
    </div>}
  </details>;
}
