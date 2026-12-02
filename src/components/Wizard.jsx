import { useId, useState } from 'react';
import { motion } from 'motion/react';
import Icon from './Icon';
import { Progress } from './ui';

// Multi-section form (like a Google Form with sections). Required fields are checked section by section.
export function Wizard({ sections, initial = {}, onSubmit, submitLabel = 'Submit' }) {
  const id = useId();
  const all = sections.flatMap((s) => s.fields);
  const [i, setI] = useState(0);
  const [v, setV] = useState(() => Object.fromEntries(all.map((f) => [f.name, initial[f.name] ?? ''])));
  const [err, setErr] = useState({});
  const sec = sections[i];
  const last = i === sections.length - 1;

  const set = (k, val) => { setV((s) => ({ ...s, [k]: val })); setErr((e) => ({ ...e, [k]: '' })); };
  const check = () => {
    const bad = {};
    sec.fields.forEach((f) => {
      const val = String(v[f.name] ?? '').trim();
      if (f.required && !val) bad[f.name] = `${f.label} is required.`;
      else if (f.type === 'email' && val && !/^\S+@\S+\.\S+$/.test(val)) bad[f.name] = 'Enter a valid email.';
      else if (f.type === 'number' && val && Number.isNaN(Number(val))) bad[f.name] = 'Enter a number.';
      if (f.other && v[f.name] === 'Other' && !String(v[`${f.name}Other`] ?? '').trim()) bad[`${f.name}Other`] = 'Tell us what the other option is.';
    });
    setErr(bad);
    return !Object.keys(bad).length;
  };
  const next = () => { if (check()) { setI((n) => n + 1); window.scrollTo({ top: 0, behavior: 'smooth' }); } };
  const back = () => { setErr({}); setI((n) => n - 1); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const submit = (e) => {
    e.preventDefault();
    if (!last) return next();
    if (check()) onSubmit(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'string' ? x.trim() : x])));
  };

  return (
    <form onSubmit={submit} noValidate className="stack">
      <div>
        <div className="row-between small dim" style={{ marginBottom: 6 }}><span>Section {i + 1} of {sections.length}</span><span>{Math.round((i / sections.length) * 100)}% done</span></div>
        <Progress value={i + 1} max={sections.length} />
      </div>
      <motion.div key={i} className="stack" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}>
        <h2 className="display" style={{ fontSize: 34 }}>{sec.title}</h2>
        {sec.intro && <p className="dim" style={{ whiteSpace: 'pre-line', maxWidth: '70ch' }}>{sec.intro}</p>}
        {sec.fields.map((f) => {
          const fid = `${id}-${f.name}`;
          const common = { id: fid, value: v[f.name], onChange: (e) => set(f.name, e.target.value), placeholder: f.placeholder, 'aria-invalid': !!err[f.name] };
          return (
            <div key={f.name} className="field">
              <label htmlFor={f.type === 'radio' ? undefined : fid} id={`${fid}-l`}>{f.label}{f.required ? ' *' : ''}</label>
              {f.help && <span className="tiny dim">{f.help}</span>}
              {f.type === 'radio' ? (
                <div className="chips" role="radiogroup" aria-labelledby={`${fid}-l`}>
                  {f.options.map((o) => <button key={o} type="button" role="radio" aria-checked={v[f.name] === o} className="chip" aria-pressed={v[f.name] === o} onClick={() => set(f.name, o)}>{o}</button>)}
                </div>
              ) : f.type === 'textarea' ? <textarea className="textarea" {...common} />
                : f.type === 'select' ? (
                  <select className="select" {...common}><option value="">Choose</option>{f.options.map((o) => <option key={o} value={o}>{o}</option>)}</select>
                ) : <input className="input" type={f.type === 'number' ? 'text' : f.type || 'text'} inputMode={f.type === 'number' ? 'numeric' : undefined} {...common} />}
              {f.other && v[f.name] === 'Other' && (
                <input className="input" placeholder="Other: tell us" value={v[`${f.name}Other`] || ''} onChange={(e) => set(`${f.name}Other`, e.target.value)} aria-label={`${f.label}, other`} />
              )}
              {(err[f.name] || err[`${f.name}Other`]) && <span className="err" role="alert">{err[f.name] || err[`${f.name}Other`]}</span>}
            </div>
          );
        })}
      </motion.div>
      <div className="row">
        {i > 0 && <button type="button" className="btn btn-ghost" onClick={back}><Icon name="ChevronRight" size={16} style={{ transform: 'rotate(180deg)' }} /> Back</button>}
        <button className="btn" type="submit">{last ? submitLabel : 'Next'}</button>
      </div>
    </form>
  );
}
