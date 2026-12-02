import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../store/AppState';
import { readPublic, sheetOn } from './sheet';

// Banners pinned on Home: the ones saved in this browser plus, when the Google Sheet is connected, the ones every admin pinned.
export function useSpotlightItems() {
  const { state } = useApp();
  const [remote, setRemote] = useState([]);
  useEffect(() => {
    if (!sheetOn()) return undefined;
    let live = true;
    const load = () => readPublic().then((t) => { if (live) setRemote(t.spotlight || []); }).catch(() => {});
    load();
    const id = setInterval(load, 60000);
    return () => { live = false; clearInterval(id); };
  }, []);
  return useMemo(() => {
    const removed = new Set(remote.filter((r) => r.op === 'remove').map((r) => r.id));
    const adds = remote.filter((r) => r.op !== 'remove' && !removed.has(r.id)).map((r) => ({ ...r, id: String(r.id) }));
    const local = state.spotlight.filter((b) => !removed.has(b.id));
    const seen = new Set(local.map((b) => b.id));
    return [...local, ...adds.filter((b) => !seen.has(b.id))];
  }, [state.spotlight, remote]);
}
