import { useRef, useState } from 'react';
import Icon from '../components/Icon';
import { Form, PageHead, Tag } from '../components/ui';
import { useApp } from '../store/AppState';
import { sheetOn, uploadFile } from '../lib/sheet';
import { fmtDate } from '../lib/utils';

const ROLES_OPEN = ['Program and community', 'Content and social media', 'Design', 'Events and operations', 'Brand partnerships', 'Marketing', 'Tech', 'Finance', 'People and talent', 'Other'];
const MAX_CV = 2_000_000;

// Everyone except admin can share a CV and a preferred role. Admin reads these under Form submissions.
export function WorkWithUs() {
  const { user, state, submit } = useApp();
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const fileRef = useRef(null);
  const mine = state.submissions.filter((s) => s.type === 'work-with-us' && s.userId === user.id);

  const pick = (f) => {
    setErr('');
    if (!f) { setFile(null); return; }
    if (!/\.(pdf|docx?)$/i.test(f.name)) { setErr('Use a PDF or Word file for your CV.'); return; }
    if (f.size > MAX_CV) { setErr(`That file is ${(f.size / 1_000_000).toFixed(1)} MB. Keep it under 2 MB.`); return; }
    setFile(f);
  };

  return (
    <>
      <PageHead title="Work with Under25" sub="Want to work with the Under25 team? Tell us the role you would like and share your CV." art="trophy-purple" />
      <div className="split">
        <div className="card">
          <Form
            submitLabel={busy ? 'Sending…' : 'Send to Under25'}
            initial={{ name: user.name, email: user.email, college: user.college }}
            fields={[
              { name: 'name', label: 'Your name', required: true },
              { name: 'email', label: 'Email', type: 'email', required: true },
              { name: 'phone', label: 'Phone number', type: 'tel', required: true },
              { name: 'college', label: 'College', required: true },
              { name: 'preferredRole', label: 'Preferred role', type: 'select', options: ROLES_OPEN, required: true },
              { name: 'about', label: 'Why this role? What have you done that proves it?', type: 'textarea', required: true },
              { name: 'cvLink', label: 'Drive link to your CV (if you are not uploading a file)', placeholder: 'https://drive.google.com/…' },
            ]}
            onSubmit={async (v, reset) => {
              if (busy) return;
              if (!file && !v.cvLink.trim()) { setErr('Upload your CV or paste a Drive link to it.'); return; }
              setBusy(true); setErr('');
              try {
                let link = v.cvLink.trim();
                if (file) {
                  if (!sheetOn()) throw new Error('CV upload needs the Google Sheet connection, which is not set up on this copy. Paste a Drive link instead.');
                  link = await uploadFile(file);
                }
                submit('work-with-us', { ...v, cvLink: link, cvFile: file?.name || '' }, 'Sent. The Under25 team will get back to you.');
                reset(); setFile(null);
              } catch (e) { setErr(e.message); } finally { setBusy(false); }
            }}
            footer={err ? <span className="err" role="alert">{err}</span> : null}
          />
          <div className="field" style={{ marginTop: 14 }}>
            <span className="label">Upload your CV (PDF or Word, under 2 MB)</span>
            <input ref={fileRef} type="file" accept=".pdf,.doc,.docx" hidden onChange={(e) => pick(e.target.files?.[0])} />
            <div className="row">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => fileRef.current?.click()}><Icon name="Upload" size={16} /> {file ? 'Change file' : 'Choose file'}</button>
              {file && <span className="small">{file.name}</span>}
            </div>
            {!sheetOn() && <p className="tiny dim">File upload switches on when the Google Sheet is connected. Until then, paste a Drive link above.</p>}
          </div>
        </div>
        <div className="card">
          <h3>What you sent</h3>
          {mine.length ? mine.map((s) => (
            <div className="list-row" key={s.id}><div className="grow"><b>{s.data.preferredRole}</b><p className="dim small">{fmtDate(s.at)}{s.data.cvFile ? ` · ${s.data.cvFile}` : ''}</p></div><Tag tone="yellow">Sent</Tag></div>
          )) : <p className="dim">Nothing yet. Your CV goes only to the Under25 team.</p>}
        </div>
      </div>
    </>
  );
}
