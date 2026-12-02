import { useEffect, useMemo, useRef, useState } from 'react';
import { DEMO } from '../data/demo';
import { api, sheetOn } from '../lib/sheet';
import Icon from '../components/Icon';
import { Avatar, Chips, DataTable, Empty, Form, Modal, PageHead, SectionTitle, Stat, Sticker, Tabs, Tag, Tilt } from '../components/ui';
import { useApp } from '../store/AppState';
import { SUCCESSOR_FORM, INSIGHT_SECTIONS } from '../data/forms';
import { Wizard } from '../components/Wizard';
import { PhotoStrip } from '../components/Moments';
import { monthlyInsight } from '../lib/tasks';
import { ROLES } from '../data/roles';
import { certSvg, CERT_TYPES } from '../lib/certificate';
import { ALUMNI, EVENTS, PEOPLE, QNA, TEAM_OPENINGS, WORK_WITH_US } from '../data/mock';
import { ROLE_BLURBS } from '../data/content';
import { fmtDate, fmtFull } from '../lib/utils';

export function Join() {
  const { flag, setFlag, submit, user } = useApp();
  const [role, setRole] = useState(null);
  return (
    <>
      <PageHead title={user.role === 'core' ? 'Step up to a lead role' : 'Join the core team'} sub="Every Fellow builds a team. Pick a lead role you care about and apply. It takes two minutes." art="trophy-yellow" />
      <div className="grid g3">
        {TEAM_OPENINGS.map((r) => {
          const done = flag(`applied:${r}`);
          return (
            <Tilt key={r}>
              <div className="lift stack-sm">
                <div className="row-between"><h3>{r}</h3>{done && <Tag tone="green">Applied</Tag>}</div>
                <p className="dim small">{ROLE_BLURBS[r]}</p>
                <button className={`btn btn-sm ${done ? 'btn-soft' : ''}`} style={{ alignSelf: 'flex-start', marginTop: 8 }} onClick={() => setRole(r)} disabled={done}>{done ? 'Application sent' : 'Apply'}</button>
              </div>
            </Tilt>
          );
        })}
      </div>
      <Modal open={!!role} onClose={() => setRole(null)} title={`Apply: ${role}`}>
        <Form
          submitLabel="Send application"
          fields={[
            { name: 'why', label: 'Why this role?', type: 'textarea', required: true },
            { name: 'exp', label: 'Anything you have done that proves it', type: 'textarea' },
            { name: 'hours', label: 'Hours per week you can give', type: 'select', options: ['2 to 3', '4 to 6', '7 or more'], required: true },
          ]}
          onSubmit={(v) => { submit('core-application', { role, ...v }, `Application sent for ${role}.`); setFlag(`applied:${role}`, true); setRole(null); }}
        />
      </Modal>
    </>
  );
}

export function Involve() {
  const { flag, toggle, submit, user } = useApp();
  const [tab, setTab] = useState('perform');
  const events = EVENTS.filter((e) => !e.leaders && ['On-ground', 'City meetup'].includes(e.type));
  return (
    <>
      <PageHead title="Perform and volunteer" sub="Take the stage or lend a hand at an event. Every shift and every act earns a certificate." art="ok-purple" />
      <PhotoStrip keys={['mic', 'speaker', 'cheer']} />
      <div className="stack">
        <Tabs value={tab} onChange={setTab} tabs={[{ id: 'perform', label: 'Perform' }, { id: 'volunteer', label: 'Volunteer' }]} />
        {tab === 'perform' && (
          <div className="card">
            <h3 style={{ marginBottom: 14 }}>Tell us what you do</h3>
            <Form
              submitLabel="Submit"
              fields={[
                { name: 'act', label: 'Your act', type: 'select', options: ['Singing', 'Band', 'Dance', 'Stand-up', 'Spoken word', 'Instrumental', 'Other'], required: true },
                { name: 'event', label: 'Event', type: 'select', options: events.map((e) => e.title), required: true },
                { name: 'link', label: 'Link to a clip (optional)', placeholder: 'https://' },
                { name: 'mins', label: 'Minutes you need', type: 'number', default: '5' },
                { name: 'about', label: 'About you', type: 'textarea' },
              ]}
              onSubmit={(v, reset) => { submit('perform', { college: user.college, ...v }, 'Thanks! We will reach out about your slot.'); reset(); }}
            />
          </div>
        )}
        {tab === 'volunteer' && (
          <div className="card">
            <h3>Pick an event to help at</h3>
            {events.map((e) => (
              <div className="list-row" key={e.id}><div className="grow"><b>{e.title}</b><p className="dim small">{fmtFull(e.when)} · {e.where}</p></div>
                <button className={`btn btn-sm ${flag(`vol:${e.id}`) ? 'btn-soft' : ''}`} aria-pressed={flag(`vol:${e.id}`)} onClick={() => toggle(`vol:${e.id}`)}>{flag(`vol:${e.id}`) ? 'Signed up' : 'Volunteer'}</button></div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

export function Suggestions() {
  const { submit, state, user } = useApp();
  const mine = state.submissions.filter((s) => s.type === 'suggestion' && s.userId === user.id);
  return (
    <>
      <PageHead title="Suggestions" sub="What should we build, run or fix next? Short is fine." art="arrow-yellow" />
      <div className="split">
        <div className="card">
          <Form
            submitLabel="Send suggestion"
            fields={[
              { name: 'area', label: 'Area', type: 'select', options: ['Events', 'Club page', 'Opportunities', 'This dashboard', 'Something else'], required: true },
              { name: 'text', label: 'Your suggestion', type: 'textarea', required: true },
            ]}
            onSubmit={(v, reset) => { submit('suggestion', v, 'Suggestion sent. Thank you!'); reset(); }}
          />
        </div>
        <div className="card"><h3>Your suggestions</h3>{mine.length ? mine.map((s) => <div className="list-row" key={s.id}><div className="grow"><b>{s.data.area}</b><p className="dim small">{s.data.text}</p></div><span className="tiny dim">{fmtDate(s.at)}</span></div>) : <p className="dim">None yet.</p>}</div>
      </div>
    </>
  );
}

export function Certificates() {
  const { user, state, addCertRequest, toast } = useApp();
  const localMine = state.certRequests.filter((r) => r.userId === user.id);
  // On the live site the decisions are made on other devices, so the status is read back from the backend.
  const [remote, setRemote] = useState([]);
  useEffect(() => {
    if (DEMO || !sheetOn()) return undefined;
    let on = true;
    const load = () => api('myCerts', {}, { withToken: false }).then((j) => { if (on) setRemote(j.requests.map((r) => ({ ...r, userId: user.id, name: user.name, college: user.college }))); }).catch(() => {});
    load();
    const t = setInterval(load, 30000);
    return () => { on = false; clearInterval(t); };
  }, [user.id, user.name, user.college, state.certRequests.length]);
  const mine = DEMO ? localMine : [...remote, ...localMine.filter((l) => !remote.some((r) => r.id === l.id))].sort((a, b) => new Date(b.at) - new Date(a.at));
  const approver = user.role === 'fellow' ? 'the Under25 admin team' : 'your Fellow or the Under25 admin team';
  const get = (r) => {
    const note = (CERT_TYPES.find((t) => t[0] === r.type) || [])[1] || r.type;
    const blob = new Blob([certSvg(r.name, r.type, note, r.college)], { type: 'image/svg+xml' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `under25-certificate-${r.type.toLowerCase().replace(/\s+/g, '-')}.svg`;
    a.click();
    toast('Certificate downloaded');
  };
  return (
    <>
      <PageHead title="Certificates" sub="CV points you can show. Request one, and once it is approved it is emailed to you." art="trophy-orange" />
      <div className="split">
        <div className="card stack">
          <h3>Request a certificate</h3>
          <div className="callout"><Icon name="BadgeCheck" /><p className="small">Approved by {approver}. After approval the certificate is emailed to <b>{user.email}</b>.</p></div>
          <Form
            submitLabel="Request certificate"
            fields={[
              { name: 'type', label: 'Certificate for', type: 'select', required: true, options: CERT_TYPES.map((t) => t[0]) },
              { name: 'details', label: 'Which event or period? (helps the approver)', type: 'textarea', placeholder: 'e.g. Club Orientation, 28 Nov' },
            ]}
            onSubmit={(v, reset) => { addCertRequest(v); reset(); }}
          />
        </div>
        <div className="card">
          <h3>Your requests</h3>
          {mine.length ? mine.map((r) => (
            <Tilt key={r.id} max={3} glare={false}>
              <div className="row lift" style={{ flexWrap: 'nowrap' }}>
                <span className="avatar"><Icon name={r.status === 'approved' ? 'Award' : r.status === 'declined' ? 'X' : 'Clock'} size={20} /></span>
                <div className="grow"><b>{r.type}</b><p className="dim small">{r.status === 'approved' ? `Approved by ${r.by}. Emailed to you.` : r.status === 'declined' ? 'Not approved this time.' : 'Waiting for approval.'}</p></div>
                {r.status === 'approved' ? <button className="btn btn-sm" onClick={() => get(r)} aria-label={`Download ${r.type} certificate`}><Icon name="Download" size={16} /></button> : <Tag tone={r.status === 'declined' ? 'orange' : 'yellow'}>{r.status === 'declined' ? 'Declined' : 'Pending'}</Tag>}
              </div>
            </Tilt>
          )) : <p className="dim">No requests yet.</p>}
        </div>
      </div>
    </>
  );
}

export function Nominate() {
  const { submit, state, user } = useApp();
  const mine = state.submissions.filter((s) => s.type === 'successor-nomination' && s.userId === user.id);
  const position = ROLES[user.role].label;
  return (
    <>
      <PageHead title="Nominate your successor" sub="Moving on from Under25, or at the end of your tenure? Nominate the person who should take up your position next." art="ok-yellow" />
      <div className="split">
        <div className="stack">
          <div className="callout"><Icon name="BadgeCheck" /><p className="small"><b>Position being handed over: {position}, {user.college}.</b> This is only for succession. To celebrate someone, use a shoutout in the Weekly Hang Session.</p></div>
          <div className="card">
            <Form
              submitLabel="Send nomination"
              initial={{ college: user.college }}
              fields={SUCCESSOR_FORM}
              onSubmit={(v, reset) => { submit('successor-nomination', { position, college: user.college, nominatedBy: user.name, ...v }, `${v.name} nominated to take over as ${position}.`); reset(); }}
            />
          </div>
        </div>
        <div className="card"><h3>Your nominations</h3>{mine.length ? mine.map((s) => <div className="list-row" key={s.id}><Avatar name={s.data.name} size="sm" /><div className="grow"><b>{s.data.name}</b><p className="dim small">{s.data.reason} · handover {fmtDate(s.data.handover)}</p></div><Tag tone="yellow">Under review</Tag></div>) : <p className="dim">None yet.</p>}</div>
      </div>
    </>
  );
}

export function Insight() {
  const { submit, flag, setFlag, user } = useApp();
  const ins = monthlyInsight(new Date(), user, { flags: {} });
  const key = ins?.monthKey || new Date().toISOString().slice(0, 7);
  const done = flag(`insight:${key}:${user.id}`);
  const locked = ins?.locked && user.role !== 'admin';
  const month = new Date().toLocaleDateString('en-IN', { month: 'long' });
  return (
    <>
      <PageHead title={`${month} insights`} sub="The monthly insight form. It becomes a mandatory task for Fellows and Heads of Operations on the 25th of every month." art="arrow-green" />
      {done ? (
        <div className="card"><Sticker name="trophy-yellow" size={90} /><h3 style={{ margin: '10px 0 4px' }}>Thank you, this month’s form is in</h3><p className="dim">We read every one. The next one opens on the 25th of next month.</p></div>
      ) : locked ? (
        <div className="callout"><Icon name="Lock" /><div><b>Opens on {fmtDate(ins.unlock, { day: 'numeric', month: 'long' })}.</b><p className="small">It appears in your tasks that day as a mandatory task.</p></div></div>
      ) : (
        <div className="card">
          <Wizard
            sections={INSIGHT_SECTIONS}
            initial={{ name: user.name, email: user.email, college: user.college }}
            submitLabel="Submit insights"
            onSubmit={(v) => { submit('insight', { month: key, role: user.role, ...v }, 'Insight form submitted.'); setFlag(`insight:${key}:${user.id}`, true); }}
          />
        </div>
      )}
    </>
  );
}

export function QnA() {
  const { flag, toggle, submit, state } = useApp();
  const [ask, setAsk] = useState(false);
  const mine = state.submissions.filter((s) => s.type === 'qna');
  return (
    <>
      <PageHead title="QnA" sub="Real questions from Fellows, answered by the Under25 team and seniors." art="ok-orange" right={<button className="btn" onClick={() => setAsk(true)}>Ask a question</button>} />
      <div className="stack">
        {mine.map((s) => <div className="card" key={s.id}><div className="row"><Tag tone="yellow">Waiting for an answer</Tag></div><h3 style={{ margin: '8px 0 0' }}>{s.data.q}</h3></div>)}
        {QNA.map((q) => (
          <div className="card" key={q.id}>
            <div className="row-between" style={{ alignItems: 'flex-start' }}>
              <div style={{ maxWidth: '68ch' }}><h3 style={{ fontSize: 22 }}>{q.q}</h3><p className="tiny dim" style={{ margin: '4px 0 10px' }}>Asked by {q.by}</p><p>{q.a}</p></div>
              <button className={`btn btn-sm ${flag(`qv:${q.id}`) ? 'btn-soft' : 'btn-ghost'}`} aria-pressed={flag(`qv:${q.id}`)} onClick={() => toggle(`qv:${q.id}`)}><Icon name="ArrowUp" size={16} /> {q.votes + (flag(`qv:${q.id}`) ? 1 : 0)}</button>
            </div>
          </div>
        ))}
      </div>
      <Modal open={ask} onClose={() => setAsk(false)} title="Ask a question">
        <Form submitLabel="Post question" fields={[{ name: 'q', label: 'Your question', type: 'textarea', required: true }]} onSubmit={(v) => { submit('qna', v, 'Question posted.'); setAsk(false); }} />
      </Modal>
    </>
  );
}

export function Alumni() {
  const { submit, user } = useApp();
  const [who, setWho] = useState(null);
  const list = user.role === 'admin' ? ALUMNI : ALUMNI.filter((a) => a.college === user.college);
  return (
    <>
      <PageHead title="Alumni connect" sub={user.role === 'admin' ? 'Senior Fellows from every college.' : `Senior Fellows from ${user.college}, who have been exactly where you are.`} art="trophy-purple" />
      {!list.length && <Empty title={`No alumni from ${user.college} yet`} text="When Fellows from your college finish their tenure, they will show up here." />}
      <div className="grid g3">
        {list.map((a) => (
          <Tilt key={a.name}>
            <div className="lift stack-sm"><Avatar name={a.name} size="lg" /><h3 style={{ fontSize: 26 }}>{a.name}</h3><p className="dim small">{a.line}</p><p className="tiny dim">{a.college}</p>
              <div className="chips">{a.topics.map((t) => <Tag key={t} tone="soft">{t}</Tag>)}</div>
              <button className="btn btn-sm" style={{ alignSelf: 'flex-start', marginTop: 6 }} onClick={() => setWho(a)}>Ask {a.name}</button></div>
          </Tilt>
        ))}
      </div>
      <Modal open={!!who} onClose={() => setWho(null)} title={`Ask ${who?.name || ''}`}>
        <Form submitLabel="Send" fields={[{ name: 'q', label: 'Your question', type: 'textarea', required: true }]} onSubmit={(v) => { submit('alumni-ask', { to: who.name, ...v }, `Question sent to ${who.name}.`); setWho(null); }} />
      </Modal>
    </>
  );
}
