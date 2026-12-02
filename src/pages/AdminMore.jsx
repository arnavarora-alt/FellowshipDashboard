import { useCallback, useEffect, useMemo, useState } from 'react';
import { DEMO } from '../data/demo';
import { api, sheetOn } from '../lib/sheet';
import Icon from '../components/Icon';
import { Avatar, DataTable, Empty, Form, Modal, PageHead, SectionTitle, Stat, Tabs, Tag } from '../components/ui';
import { CampusTag, PhotoPicker } from '../components/extra';
import { useSpotlightItems } from '../lib/useSpotlight';
import { SheetBar, mergeById, useSheet } from '../components/SheetBar';
import { APPROVER_TEXT, canApprove, useApp } from '../store/AppState';
import { canApproveCert } from '../lib/approvals';
import { download, fmtDate, fmtFull, relDay, toCSV } from '../lib/utils';
import { EVENTS, PARTNERS } from '../data/mock';

const ROLE_LABEL = { fellow: 'Fellow', hoc: 'Head of Content', hoo: 'Head of Operations', core: 'Core team member', community: 'Community member' };
const ROLE_TONE = { fellow: 'yellow', hoc: 'purple', hoo: 'orange', core: 'green', community: '' };

/* ---------------- Sign-up approvals (Fellow, HoC, HoO and admin) ---------------- */
export function Approvals() {
  const { state, user, approveSignup, rejectSignup, decideCert } = useApp();
  // Live site: requests come from the backend (already limited to what this person may approve). Demo: from this browser.
  const [live, setLive] = useState({ signups: [], certs: [], recent: [], loading: !DEMO, error: '' });
  const refresh = useCallback(() => {
    if (DEMO || !sheetOn()) return Promise.resolve();
    return api('approvals', {}, { withToken: false })
      .then((j) => setLive({ signups: j.signups, certs: j.certs, recent: j.recent, loading: false, error: '' }))
      .catch((e) => setLive((l) => ({ ...l, loading: false, error: e.message })));
  }, []);
  useEffect(() => {
    refresh();
    if (DEMO) return undefined;
    const t = setInterval(refresh, 30000);
    return () => clearInterval(t);
  }, [refresh]);
  const decide = async (fn, ...args) => { await fn(...args); if (!DEMO) refresh(); };
  const mine = DEMO ? state.signups.filter((s) => canApprove(user, s)) : live.signups;
  const certs = DEMO ? state.certRequests.filter((r) => canApproveCert(user, r)) : live.certs;
  const recent = DEMO ? state.signups.filter((s) => s.status !== 'pending' && s.role !== 'community' && (user.role === 'admin' || s.college.toLowerCase() === user.college.toLowerCase())).slice(0, 6) : live.recent;
  const rule = {
    admin: 'You can approve anyone. Fellow requests are approved by the Under25 admin team.',
    fellow: 'You approve Heads of Content, Heads of Operations and core team members from your college.',
    hoc: 'You approve core team members who are joining the Content team.',
    hoo: 'You approve core team members who are joining the Operations team.',
  }[user.role];
  return (
    <>
      <PageHead title="Approvals" sub="Sign-ups for lead roles and certificate requests. When you approve, the ID and password or the certificate is emailed to the person." art="ok-yellow" />
      <div className="stack">
        <div className="callout"><Icon name="UserCheck" /><div><b>{rule}</b><p className="small">Community members do not need approval. They get their ID and password as soon as they sign up.</p></div></div>
        <div className="grid g2">
          {mine.map((s) => (
            <div className="card" key={s.id}>
              <div className="row" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
                <Avatar src={s.photo} name={s.name} size="lg" />
                <div className="grow">
                  <div className="row-between"><h3 style={{ fontSize: 22 }}>{s.name}</h3><Tag tone={ROLE_TONE[s.role]}>{ROLE_LABEL[s.role]}{s.team ? ` · ${s.team}` : ''}</Tag></div>
                  <p className="dim small row" style={{ gap: 6 }}>{s.college} <CampusTag college={s.college} /></p>
                  <p className="tiny dim" style={{ margin: '6px 0' }}>{s.email} · {s.phone} · asked {relDay(s.at).toLowerCase()}</p>
                  <p className="tiny dim">{APPROVER_TEXT[s.role]}</p>
                  <div className="row" style={{ marginTop: 12, gap: 8 }}>
                    <button className="btn btn-sm" onClick={() => decide(approveSignup, s.id, user.name)}>Approve and email login</button>
                    <button className="btn btn-sm btn-ghost" onClick={() => decide(rejectSignup, s.id, user.name)}>Decline</button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
        {live.error && !DEMO && <div className="callout warn"><Icon name="TriangleAlert" /><p className="small">{live.error}</p></div>}
        {!mine.length && !certs.length && <Empty title="Nothing waiting for you" text="New requests from your college show up here." />}
        {certs.length > 0 && (
          <>
            <SectionTitle>Certificate requests</SectionTitle>
            <div className="grid g2">
              {certs.map((r) => (
                <div className="card" key={r.id}>
                  <div className="row-between"><h3 style={{ fontSize: 22 }}>{r.type}</h3><Tag tone={ROLE_TONE[r.role]}>{ROLE_LABEL[r.role] || r.role}</Tag></div>
                  <p className="dim small">{r.name} · {r.college} · asked {relDay(r.at).toLowerCase()}</p>
                  {r.details && <p className="small" style={{ margin: '8px 0' }}>{r.details}</p>}
                  <p className="tiny dim">The certificate is emailed to {r.email} when you approve.</p>
                  <div className="row" style={{ marginTop: 12, gap: 8 }}>
                    <button className="btn btn-sm" onClick={() => decide(decideCert, r.id, 'approved', user.name, r)}>Approve and email</button>
                    <button className="btn btn-sm btn-ghost" onClick={() => decide(decideCert, r.id, 'declined', user.name, r)}>Decline</button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
        {recent.length > 0 && (
          <>
            <SectionTitle>Recently decided</SectionTitle>
            <div className="card">{recent.map((s) => <div className="list-row" key={s.id}><Avatar src={s.photo} name={s.name} size="sm" /><div className="grow"><b>{s.name}</b><p className="dim small">{ROLE_LABEL[s.role]} · {s.college}{s.by ? ` · by ${s.by}` : ''}</p></div><Tag tone={s.status === 'approved' ? 'green' : 'orange'}>{s.status}</Tag></div>)}</div>
          </>
        )}
      </div>
    </>
  );
}

/* ---------------- Every form filled on the site, with CSV ---------------- */
const LABELS = {
  'event-listing': 'Event listings', 'event-report': 'Executed event reports', 'summit-request': 'Summit slot requests', insight: 'Insight forms', 'successor-nomination': 'Successor nominations',
  'club-award-nomination': 'Campus Award nominations', 'signup-request': 'Sign-up requests', suggestion: 'Suggestions', 'core-application': 'Core team applications', perform: 'Perform requests',
  help: 'Help requests', 'role-posting': 'Published roles', 'event-proposal': 'Event proposals', photos: 'Photo uploads', challenge: 'Challenge proofs', qna: 'Questions', 'alumni-ask': 'Alumni questions', draft: 'Draft Room posts', shoutout: 'Shoutouts',
};
const flat = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? `${v.length} item(s) attached` : typeof v === 'string' && v.startsWith('data:') ? '[file attached]' : v ?? '']));

export function useDatasets(remote = {}) {
  const { state, everyone } = useApp();
  return useMemo(() => {
    const who = (id) => everyone.find((u) => u.id === id)?.name || id || '';
    const sets = {
      'event-listing': state.listedEvents.map((e) => ({ id: e.id, at: e.at, by: who(e.ownerId), status: e.status, ...flat(e.form || {}) })),
      'signup-request': state.signups.map((s) => ({ id: s.id, at: s.at, by: s.name, status: s.status, role: ROLE_LABEL[s.role], team: s.team, college: s.college, email: s.email, phone: s.phone, approvedBy: s.by || '' })),
    };
    state.submissions.forEach((s) => { (sets[s.type] ||= []).push({ id: s.id, at: s.at, by: who(s.userId), ...flat(s.data) }); });
    Object.entries(remote).forEach(([type, rows]) => { sets[type] = mergeById(sets[type] || [], rows.map((r) => ({ ...r, by: r.by || r.name }))); });
    return sets;
  }, [state, everyone, remote]);
}

export function SubmissionsAdmin() {
  const sheet = useSheet();
  const sets = useDatasets(sheet.rows);
  const types = Object.keys(sets).filter((k) => sets[k].length || ['event-listing', 'summit-request', 'insight'].includes(k));
  const [type, setType] = useState(() => (sets.help?.length ? 'help' : 'event-listing'));
  const [view, setView] = useState(null);
  const { state } = useApp();
  const rows = sets[type] || [];
  const keys = [...new Set(rows.flatMap((r) => Object.keys(r)))].filter((k) => k !== 'id');
  const cols = keys.map((k) => ({ key: k, label: k === 'at' ? 'Submitted' : k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()), render: k === 'at' ? (r) => fmtFull(r.at) : undefined }));
  const sub = state.submissions.find((s) => s.id === view?.id);
  return (
    <>
      <PageHead title="Form submissions" sub="Everything filled in on this site lands here. Download any form as a CSV that opens in Excel." art="shapes-yellow" />
      <div className="stack">
        <SheetBar sheet={sheet} />
        <div className="row-between">
          <select className="select" style={{ maxWidth: 340 }} value={type} onChange={(e) => setType(e.target.value)} aria-label="Form">
            {types.map((t) => <option key={t} value={t}>{LABELS[t] || t} ({sets[t]?.length || 0})</option>)}
          </select>
          <button className="btn btn-ghost" disabled={!rows.length} onClick={() => download(`${type}.csv`, toCSV(rows, cols))}><Icon name="Download" size={16} /> Download CSV</button>
        </div>
        {rows.length ? <DataTable key={type} rows={rows} cols={[...cols, { key: 'id', label: '', noCsv: true, render: (r) => <button className="btn btn-sm btn-ghost" onClick={() => setView(r)}>Open</button> }]} csv={`${type}.csv`} pageSize={10} /> : <Empty title="No submissions yet" text="Forms of this type will show up here as soon as someone files one." />}
      </div>
      <Modal open={!!view} onClose={() => setView(null)} title={LABELS[type] || 'Submission'} wide>
        {view && (
          <div className="stack-sm">
            {Object.entries(view).filter(([k]) => k !== 'id').map(([k, v]) => <div className="row-between" key={k} style={{ alignItems: 'flex-start' }}><span className="dim">{k}</span><b style={{ textAlign: 'right', maxWidth: '70%', overflowWrap: 'anywhere' }}>{k === 'at' ? fmtFull(v) : String(v)}</b></div>)}
            {sub?.data?.photos && <div className="row" style={{ gap: 10, marginTop: 8 }}>{sub.data.photos.map((p, i) => <img key={i} src={p} alt={`Attachment ${i + 1}`} style={{ width: 150, height: 110, objectFit: 'cover', borderRadius: 12 }} />)}</div>}
          </div>
        )}
      </Modal>
    </>
  );
}

/* ---------------- Credentials log (admin only) ---------------- */
export function Credentials() {
  const { state } = useApp();
  const sheet = useSheet(['credentials']);
  const [shown, setShown] = useState({});
  const remote = (sheet.rows.credentials || []).map((c) => ({ id: `sheet-${c.userId}-${c.at}`, userId: c.userId, college: c.college, fellow: c.fellow, handle: c.handle, platform: c.platform, login: c.login, pw: c.password, at: c.at }));
  const local = state.credentials;
  const have = new Set(local.map((c) => c.userId));
  const latest = {};
  remote.forEach((c) => { if (!have.has(c.userId) && (!latest[c.userId] || c.at > latest[c.userId].at)) latest[c.userId] = c; });
  const rows = [...local, ...Object.values(latest)].map((c) => ({ ...c, updated: fmtDate(c.at) }));
  const cols = [{ key: 'college', label: 'College' }, { key: 'fellow', label: 'Fellow' }, { key: 'handle', label: 'Page' }, { key: 'platform', label: 'Platform' }, { key: 'login', label: 'Login ID' },
    { key: 'pw', label: 'Password', render: (r) => <span className="row" style={{ gap: 8 }}><code>{shown[r.id] ? r.pw : '••••••••'}</code><button className="btn btn-icon" style={{ width: 30, height: 30 }} aria-label={shown[r.id] ? 'Hide password' : 'Show password'} onClick={() => setShown((s) => ({ ...s, [r.id]: !s[r.id] }))}><Icon name="Eye" size={14} /></button></span> },
    { key: 'updated', label: 'Updated' }];
  return (
    <>
      <PageHead title="Credentials log" sub="Club page logins submitted by Fellows through the site. Only the Under25 admin team can open this." art="ok-orange" />
      <div className="stack">
        <SheetBar sheet={sheet} />
        <div className="callout warn"><Icon name="TriangleAlert" /><p className="small"><b>Demo storage.</b> These live in this browser, unencrypted. A live version needs a secure backend. The CSV below opens in Excel.</p></div>
        <DataTable rows={rows} cols={cols} csv="credentials-log.csv" />
      </div>
    </>
  );
}

/* ---------------- Campus agreements: approve to grant Campus Partner ---------------- */
export function Agreements() {
  const { state, setAgreementStatus, toast } = useApp();
  const partners = [...new Set([...PARTNERS, ...state.agreements.filter((a) => a.status === 'approved').map((a) => a.college)])];
  return (
    <>
      <PageHead title="Campus agreements" sub="Signed agreements shared by Fellows as Drive links. Approve one and the college becomes a Campus Partner, visible to every user." art="shapes-orange" />
      <div className="stack">
        <div className="grid g2">
          {state.agreements.map((a) => (
            <div className="card" key={a.id}>
              <div className="row-between"><h3 style={{ fontSize: 22 }}>{a.college}</h3><Tag tone={a.status === 'approved' ? 'green' : a.status === 'rejected' ? 'orange' : 'yellow'}>{a.status}</Tag></div>
              <p className="dim small">Shared by {a.by} · {relDay(a.at).toLowerCase()}</p>
              <div className="row" style={{ marginTop: 12, gap: 8 }}>
                {a.link && <a className="btn btn-sm btn-ghost" href={a.link} target="_blank" rel="noreferrer noopener"><Icon name="ExternalLink" size={15} /> Open agreement</a>}
                <button className="btn btn-sm" disabled={a.status === 'approved'} onClick={() => { setAgreementStatus(a.id, 'approved'); toast(`${a.college} is now a Campus Partner`); }}>Approve</button>
                <button className="btn btn-sm btn-ghost" disabled={a.status === 'rejected'} onClick={() => setAgreementStatus(a.id, 'rejected')}>Reject</button>
              </div>
            </div>
          ))}
        </div>
        {!state.agreements.length && <Empty title="No agreements uploaded yet" />}
        <SectionTitle>Campus Partners</SectionTitle>
        <div className="card"><div className="chips">{partners.map((p) => <span key={p} className="tag tag-yellow" style={{ fontSize: 14, padding: '6px 14px' }}><Icon name="BadgeCheck" size={15} /> {p}</span>)}</div></div>
      </div>
    </>
  );
}

/* ---------------- Spotlight banners ---------------- */
export function SpotlightAdmin() {
  const { addSpotlight, removeSpotlight, toast } = useApp();
  const items = useSpotlightItems();
  const art = { purple: 'trophy-purple', yellow: 'ok-yellow', green: 'arrow-green', orange: 'ok-orange', ink: 'shapes-yellow' };
  const [kind, setKind] = useState('Session');
  const [photo, setPhoto] = useState([]);
  const session = kind === 'Session';
  const fields = session
    ? [
      { name: 'title', label: 'Session title', required: true, placeholder: 'Weekly Hang Session' },
      { name: 'when', label: 'Date and time (IST)', type: 'datetime-local', required: true },
      { name: 'zoom', label: 'Zoom meeting link', required: true, placeholder: 'https://zoom.us/j/…' },
      { name: 'audience', label: 'Who sees it', type: 'select', options: ['Fellows and leaders', 'Everyone'], default: 'Fellows and leaders', required: true },
      { name: 'sub', label: 'Extra line (optional)', placeholder: 'Bring a post for the Draft Room' },
    ]
    : [
      { name: 'title', label: 'Title', required: true },
      { name: 'sub', label: 'One line under the title', required: true },
      { name: 'cta', label: 'Button text', required: true, default: 'See more' },
      { name: 'href', label: 'Link (Instagram post, form or an in-app path like /events)', required: true, placeholder: 'https://instagram.com/p/…' },
      { name: 'tone', label: 'Colour', type: 'select', options: ['purple', 'yellow', 'green', 'orange', 'ink'], default: 'purple', required: true },
    ];
  return (
    <>
      <PageHead title="Spotlight banners" sub="Banners pinned at the top of everyone’s Home. Pin an upcoming session with its Zoom link, or an announcement. Event and session banners from the events list are added automatically." art="ok-purple" />
      <div className="split">
        <div className="card stack">
          <div className="field"><label htmlFor="sp-kind">Type</label><select id="sp-kind" className="select" value={kind} onChange={(e) => setKind(e.target.value)}>{['Session', 'MVPs of the month', 'Community standouts', 'Challenge of the month', 'Announcement'].map((k) => <option key={k}>{k}</option>)}</select></div>
          <Form
            key={kind}
            submitLabel={session ? 'Pin session' : 'Pin banner'}
            fields={fields}
            onSubmit={(v, reset) => {
              if (session && !/^https?:\/\/\S+\.\S+/.test(v.zoom.trim())) { toast('The Zoom link must start with https://'); return; }
              const base = { kind, title: v.title, sub: v.sub || '' };
              addSpotlight(session
                ? { ...base, when: new Date(v.when).toISOString(), zoom: v.zoom.trim(), audience: v.audience === 'Everyone' ? 'everyone' : 'leaders', tone: 'purple', photo: photo[0] || '', op: 'add' }
                : { ...base, cta: v.cta, href: v.href, tone: v.tone, art: art[v.tone], op: 'add' });
              toast(session ? 'Session pinned to Home' : 'Banner pinned to Home');
              setPhoto([]); reset();
            }}
            footer={session ? <span className="tiny dim">Photo below is optional. Without one, the Under25 mascot is used.</span> : null}
          />
          {session && <div className="field"><span className="label">Banner photo (optional, one JPG)</span><PhotoPicker value={photo} onChange={setPhoto} max={420} quality={0.6} label="Add photo" hint="Shrunk to a small size. Leave empty to use the default mascot." /></div>}
        </div>
        <div className="card"><h3>Pinned now</h3>
          {items.map((b) => <div className="list-row" key={b.id}><span className={`avatar tone-${b.tone === 'ink' ? 'green' : b.tone || 'purple'}`} style={{ color: b.tone === 'purple' || b.tone === 'green' || !b.tone ? 'var(--white)' : 'var(--ink)' }}><Icon name={b.kind === 'Session' ? 'Video' : 'Sparkles'} size={18} /></span><div className="grow"><b>{b.title}</b><p className="dim small">{b.kind}{b.when ? ` · ${fmtFull(b.when)}` : ''}{b.audience === 'leaders' ? ' · Fellows and leaders' : ''}</p></div><button className="btn btn-icon" style={{ width: 34, height: 34 }} aria-label={`Remove ${b.title}`} onClick={() => removeSpotlight(b.id)}><Icon name="X" size={16} /></button></div>)}
          {!items.length && <p className="dim">Nothing pinned.</p>}
        </div>
      </div>
    </>
  );
}

/* ---------------- Drive links sheet: every Drive link in one place ---------------- */
export function DriveLinks() {
  const { state, everyone } = useApp();
  const sheet = useSheet(['event-report', 'summit-request']);
  const who = (id) => everyone.find((u) => u.id === id)?.name || id || '';
  const rows = useMemo(() => {
    const ev = Object.entries(state.reports).map(([id, r]) => ({ id: 'r-' + id, type: 'Event photos', college: [...EVENTS, ...state.listedEvents].find((e) => e.id === id)?.college || '', context: [...EVENTS, ...state.listedEvents].find((e) => e.id === id)?.title || id, link: r.drive, by: r.by, at: r.at }));
    const sm = state.submissions.filter((s) => s.type === 'summit-request' && s.data.drive).map((s) => ({ id: s.id, type: 'Summit auditorium photos', college: s.data.college, context: 'Summit at Campus slot request', link: s.data.drive, by: who(s.userId), at: s.at }));
    const rr = (sheet.rows['event-report'] || []).filter((r) => r.drive).map((r) => ({ id: `r-${r.id}`, type: 'Event photos', college: r.college, context: r.event, link: r.drive, by: r.name || r.by, at: r.at }));
    const rs = (sheet.rows['summit-request'] || []).filter((r) => r.drive).map((r) => ({ id: r.id, type: 'Summit auditorium photos', college: r.college, context: 'Summit at Campus slot request', link: r.drive, by: r.name, at: r.at }));
    const sub = new Set([...sm, ...ev].map((r) => r.link + r.college));
    return [...ev, ...sm, ...[...rr, ...rs].filter((r) => !sub.has(r.link + r.college))].sort((a, b) => new Date(b.at) - new Date(a.at));
  }, [state, everyone, sheet.rows]);
  const cols = [{ key: 'type', label: 'Type' }, { key: 'college', label: 'College' }, { key: 'context', label: 'Event or request' }, { key: 'link', label: 'Drive link', render: (r) => <a className="link" href={r.link} target="_blank" rel="noreferrer noopener">Open</a> }, { key: 'by', label: 'Shared by' }, { key: 'at', label: 'Date', render: (r) => fmtDate(r.at) }];
  return (
    <>
      <PageHead title="Drive links sheet" sub="Every Drive link shared on the site, in one sheet: event photos from executed-event reports and auditorium photos from Summit requests." art="shapes-green" />
      <div className="stack">
        <SheetBar sheet={sheet} />
        <div className="callout"><Icon name="Link2" /><p className="small">Photos are not stored on the dashboard. Teams share Drive links instead, plus one small JPG cover photo per event for Home.</p></div>
        <DataTable rows={rows} cols={cols} csv="drive-links.csv" empty="No Drive links yet. They appear when an event is marked executed." />
      </div>
    </>
  );
}

/* ---------------- Care requests: what people send from "Need help?" ---------------- */
export function CareRequests() {
  const { state, everyone, flag, toggle } = useApp();
  const sheet = useSheet(['help']);
  const local = state.submissions.filter((s) => s.type === 'help').map((s) => {
    const u = everyone.find((x) => x.id === s.userId);
    return { id: s.id, at: s.at, from: u?.name || s.userId || 'Unknown', role: u?.role ? ROLE_LABEL[u.role] || u.role : '', college: u?.college || '', email: u?.email || '', topic: s.data.topic, message: s.data.text };
  });
  const remote = (sheet.rows.help || []).map((r) => ({ id: r.id, at: r.at, from: r.name || r.userId || 'Unknown', role: ROLE_LABEL[r.role] || r.role || '', college: r.college || '', email: r.email || '', topic: r.topic, message: r.text }));
  const rows = mergeById(local, remote).sort((a, b) => new Date(b.at) - new Date(a.at)).map((r) => ({ ...r, status: flag(`care:${r.id}`) ? 'Resolved' : 'Open' }));
  const open = rows.filter((r) => r.status === 'Open').length;
  const cols = [
    { key: 'at', label: 'Sent', render: (r) => fmtFull(r.at) }, { key: 'from', label: 'From' }, { key: 'role', label: 'Role' }, { key: 'college', label: 'College' }, { key: 'email', label: 'Email' },
    { key: 'topic', label: 'Topic' }, { key: 'message', label: 'Message', render: (r) => <span style={{ maxWidth: 340, display: 'inline-block' }}>{r.message}</span> },
    { key: 'status', label: 'Status', render: (r) => <button className={`btn btn-sm ${r.status === 'Resolved' ? 'btn-soft' : ''}`} onClick={() => toggle(`care:${r.id}`)} aria-pressed={r.status === 'Resolved'}>{r.status === 'Resolved' ? 'Resolved' : 'Mark resolved'}</button> },
  ];
  return (
    <>
      <PageHead title="Care requests" sub="Everything people send from Need help? to the Under25 Care team." art="ok-purple" />
      <div className="stack">
        <SheetBar sheet={sheet} />
        <div className="card"><div className="grid g3"><Stat label="Open" value={open} /><Stat label="Resolved" value={rows.length - open} /><Stat label="Total" value={rows.length} /></div></div>
        <DataTable rows={rows} cols={cols} csv="care-requests.csv" empty="No requests yet. They appear when someone sends a note from Need help?" />
      </div>
    </>
  );
}
