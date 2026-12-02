// Demo mode is only switched on in builds made on the owner's PC (npm run dev, and the local single-file HTML).
// The public site is built without it: no demo accounts and no sample records ship in its code, and real people
// log in with accounts that live in the Google Sheet backend.
import { USERS } from './roles';

export const DEMO = import.meta.env?.VITE_DEMO === '1';
export const LOGINS = DEMO ? USERS : [];
