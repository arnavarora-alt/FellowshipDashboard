// Certificate artwork (SVG) used for the download and the email attachment.
const esc = (s) => String(s ?? '').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c]));

export const certSvg = (name, title, note, college = '') => `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="850" viewBox="0 0 1200 850"><rect width="1200" height="850" fill="#121a17"/><rect x="30" y="30" width="1140" height="790" fill="none" stroke="#ffd12f" stroke-width="6"/><rect x="60" y="60" width="1080" height="730" fill="none" stroke="#ff5a00" stroke-width="2"/><text x="600" y="190" font-family="Arial Black,Arial" font-size="30" fill="#ffd12f" text-anchor="middle">UNDER25 CAMPUS FELLOWSHIP 2026-27</text><text x="600" y="310" font-family="Arial Black,Arial" font-size="84" fill="#ffffff" text-anchor="middle">CERTIFICATE</text><text x="600" y="380" font-family="Arial" font-size="26" fill="#a0a8a6" text-anchor="middle">is proudly presented to</text><text x="600" y="500" font-family="Arial Black,Arial" font-size="72" fill="#ffd12f" text-anchor="middle">${esc(name)}</text>${college ? `<text x="600" y="545" font-family="Arial" font-size="24" fill="#a0a8a6" text-anchor="middle">${esc(college)}</text>` : ''}<text x="600" y="610" font-family="Arial" font-size="30" fill="#ffffff" text-anchor="middle">${esc(title)}</text><text x="600" y="655" font-family="Arial" font-size="22" fill="#a0a8a6" text-anchor="middle">${esc(note)}</text><text x="600" y="740" font-family="Arial" font-size="22" fill="#ffffff" text-anchor="middle">Safe. Seen. Celebrated.</text></svg>`;

export const CERT_TYPES = [
  ['Event volunteer', 'For volunteering at an Under25 event'],
  ['Event attendee', 'For attending an Under25 event'],
  ['City meetup attendee', 'For attending an Under25 city meetup'],
  ['Performer', 'For performing at an Under25 event'],
  ['Core team member', 'For serving on an Under25 campus core team'],
  ['Head of the team', 'For leading an Under25 campus team'],
  ['Fellowship tenure', 'For completing the Under25 Campus Fellowship tenure'],
];
