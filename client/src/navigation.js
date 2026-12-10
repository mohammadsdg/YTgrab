import { useSyncExternalStore } from 'react';

// Each browser entry describes its open pages and sheets. Only navigation
// descriptors belong here. Playback and library data stay with their owners.
const listeners = new Set();
let entry = history.state || {};
let returning = false;
function publish() {
  entry = history.state || {};
  returning = false;
  listeners.forEach(listener => listener());
}
window.addEventListener('popstate', publish);
function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function changeTab(id, destinations = {}) {
  history.pushState({ tab: id, musicView: entry.musicView, musicSide: entry.musicSide, ...destinations }, '', '#' + id);
  publish();
}

export function useDestination(key, initial = null) {
  const snapshot = useSyncExternalStore(subscribe, () => entry[key] ?? initial);
  function open(value, replace = false) {
    if ((entry[key] ?? initial) === value) return;
    const next = { ...entry, [key]: value, owner: replace ? entry.owner : key };
    history[replace ? 'replaceState' : 'pushState'](next, '');
    publish();
  }
  function back() {
    if (returning) return;
    if (entry.owner === key) {
      returning = true;
      history.back();
    } else {
      open(initial, true);
    }
  }
  return [snapshot, open, back];
}
