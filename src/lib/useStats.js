import { useEffect, useState } from 'react';
import { DEMO } from '../data/demo';
import { api, sheetOn } from './sheet';

// Live head counts for the admin Home tiles: people and colleges from the account list, and requests waiting for this admin.
export function useLiveStats(role) {
  const [s, setS] = useState({ people: 0, colleges: 0, fellows: 0, pending: 0 });
  useEffect(() => {
    if (DEMO || !sheetOn()) return undefined;
    let on = true;
    const load = async () => {
      try {
        const pub = await api('public', {}, { withToken: false });
        const ap = role === 'admin' ? await api('approvals', {}, { withToken: false }) : { signups: [], certs: [] };
        if (on) setS({ people: pub.stats?.people || 0, colleges: pub.stats?.colleges || 0, fellows: pub.stats?.fellows || 0, pending: (ap.signups?.length || 0) + (ap.certs?.length || 0) });
      } catch { /* keep the last numbers */ }
    };
    load();
    const t = setInterval(load, 60000);
    return () => { on = false; clearInterval(t); };
  }, [role]);
  return s;
}
