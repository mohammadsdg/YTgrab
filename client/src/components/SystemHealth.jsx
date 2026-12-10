import { useEffect, useState } from 'react';
import { Button } from '@mui/material';
import { MonitorHeartOutlined, ExpandMoreRounded } from '@mui/icons-material';
import './system-health.css';
import { api } from '../utils';

const size = (n) => n == null ? 'Unavailable' : n < 1024 ** 3 ? `${(n / 1024 ** 2).toFixed(0)} MB` : `${(n / 1024 ** 3).toFixed(1)} GB`;
const percent = (n) => n == null ? '—' : `${Math.round(n)}%`;
const uptime = (seconds) => `${Math.floor(seconds / 86400)}d ${Math.floor(seconds / 3600 % 24)}h`;
function History({ history, field, title }) {
  const values = history.filter(point => Number.isFinite(point[field]));
  const [picked, setPicked] = useState(null);
  const recent = values.at(-1);
  if (!recent) return <p className="metric-wait">Waiting for the next sample…</p>;
  const selected = values.find(point => point.at === picked) || recent;
  const last = values.length - 1;
  const x = point => 4 + 592 * (point.at - values[0].at) / (recent.at - values[0].at || 1);
  const y = point => 86 - point[field] * .8;
  const points = values.map(point => x(point) + ',' + y(point)).join(' ');
  return <div className="metric-history">
    <div className="metric-caption"><strong>{title} history</strong><output>{percent(selected[field])} · {new Date(selected.at).toLocaleTimeString()}</output></div>
    <div className="metric-plot">
      <svg viewBox="0 0 600 90" preserveAspectRatio="none" aria-hidden="true">
        <polygon points={`4,90 ${points} ${x(recent)},90`} fill="currentColor" opacity=".11" />
        <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        <line x1={x(selected)} x2={x(selected)} y1="0" y2="90" stroke="currentColor" opacity=".45" />
      </svg>
      <input type="range" min="0" max={last} value={values.indexOf(selected)} disabled={!last}
        aria-label={`Inspect ${title} history`} aria-valuetext={percent(selected[field]) + ' at ' + new Date(selected.at).toLocaleTimeString()}
        onChange={event => setPicked(values[Number(event.target.value)].at)}
        onPointerMove={event => {
          const rect = event.currentTarget.getBoundingClientRect();
          const index = Math.round(last * Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)));
          setPicked(values[index].at);
        }} onPointerLeave={() => setPicked(null)} onBlur={() => setPicked(null)} />
    </div>
  </div>;
}

function Readings({ rows }) {
  return <dl className="metric-readings">{rows.map(([label, value]) =>
    <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}

export default function SystemHealth() {
  const [resource, select] = useState('CPU');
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
  const memory = data?.memory;
  const storage = data?.storage;
  const utilization = { CPU: data?.cpu.percent, Memory: memory?.percent, Disk: disk?.percent };
  return <details className="health-panel" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary><MonitorHeartOutlined /><strong>System health</strong><ExpandMoreRounded /></summary>
    {open && <div className="health-inspector">
      {!data && !error && <p role="status">Reading server metrics…</p>}
      {error && <p role="status">{error} {data && 'Showing last update.'} <Button onClick={() => setRetry(n => n + 1)}>Retry</Button></p>}
      {data && <>
        <div className="metric-selector" role="group" aria-label="Inspect a resource">
          {Object.entries(utilization).map(([name,value]) => <button key={name}
            aria-pressed={resource === name} onClick={() => select(name)}>
            <span>{name}</span><strong>{percent(value)}</strong>
            <i aria-hidden="true"><i style={{transform: `scaleX(${(value || 0) / 100})`}} /></i>
          </button>)}
        </div>
        <section key={resource} aria-label={resource + ' details'} className="metric-detail">
          {resource === 'CPU' && <>
            <History history={data.history} field="cpu" title="CPU" />
            <Readings rows={[['Logical cores',data.cpu.cores],['Load · 1 / 5 / 15 min',data.cpu.load.map(n => n.toFixed(2)).join(' / ')], ...(data.containerLimits?.cpuCores != null ? [['Container CPU limit',data.containerLimits.cpuCores + ' cores']] : [])]} />
          </>}
          {resource === 'Memory' && <>
            <History history={data.history} field="memory" title="Memory" />
            <Readings rows={[['Used / total',size(memory.used) + ' / ' + size(memory.total)],['Available',size(memory.available)],['App memory',size(data.activity.processMemory)],['Swap used / total',memory.swapTotal == null ? 'Unavailable' : size(memory.swapUsed) + ' / ' + size(memory.swapTotal)], ...(data.containerLimits?.memoryLimit ? [['Container used / limit',size(data.containerLimits.memoryUsed) + ' / ' + size(data.containerLimits.memoryLimit)]] : [])]} />
          </>}
          {resource === 'Disk' && <><div className="metric-caption"><strong>Downloads disk</strong><span>{size(disk?.available)} available</span></div>
            <Readings rows={[['Used / capacity',size(disk?.used) + ' / ' + size(disk?.total)],['Saved video',size(storage.video)],['Saved audio',size(storage.audio)],['Other download files',size(storage.other)],['Application data',size(storage.appData)],['Stream cache / limit',size(storage.cache) + ' / ' + size(storage.cacheLimit)],['Cache disk available',size(data.disk.cache?.available)]]} />
            <small>{storage.partial ? 'Partial storage scan.' : 'File sizes refresh every minute.'}</small></>}
        </section>
        {disk && (disk.percent >= 90 || disk.available < 2 * 1024 ** 3) && <p className="health-error" role="status">Download storage is running low.</p>}
        <details className="metric-activity"><summary>Server activity</summary><Readings rows={[['Active downloads',data.activity.downloads],['Preparing streams',data.activity.streams],['Application uptime',uptime(data.activity.appUptime)],['Server uptime',uptime(data.activity.serverUptime)]]} /></details>
        <small>Host metrics · Updated {new Date(data.updatedAt).toLocaleTimeString()}</small>
      </>}
    </div>}
  </details>;
}
