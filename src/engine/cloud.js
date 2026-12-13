/* KATHAYEIN — optional account (username + password) for playing on several devices.
   Uses Firebase's free Spark plan straight from the browser: Firebase Authentication keeps the logins,
   Cloud Firestore keeps one save per player. No server of our own and nothing on Netlify.
   - Players type a username; Firebase receives it as "<username>@players.kathayein.app" (never emailed).
   - If window.KATHAYEIN_FIREBASE has no apiKey/projectId, accounts stay off and the game is guest-only.
   - The Firebase SDK is loaded from Google's CDN only when accounts are switched on. */
(function () {
  const IT = window.IT = window.IT || {};
  const SDK = 'https://www.gstatic.com/firebasejs/12.12.0/';
  const DOMAIN = 'players.kathayein.app', MAX_SAVE = 950000, USER_RE = /^[a-z0-9_.]{3,20}$/;
  const cfg = window.KATHAYEIN_FIREBASE || {};
  const C = IT.cloud = { available: false, checked: false, configured: !!(cfg.apiKey && cfg.projectId), user: null };
  let fb = null, listeners = [], pendingName = null;
  C.onChange = fn => listeners.push(fn);
  const emit = () => listeners.forEach(f => { try { f(C.user); } catch (e) { } });
  const fail = (message, status, data) => { const e = new Error(message); if (status) e.status = status; if (data) e.data = data; return e; };
  const MSG = {
    'auth/email-already-in-use': 'That username is taken. Try another, or log in.',
    'auth/invalid-credential': 'That username and password do not match.',
    'auth/wrong-password': 'That username and password do not match.',
    'auth/user-not-found': 'That username and password do not match.',
    'auth/invalid-login-credentials': 'That username and password do not match.',
    'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
    'auth/network-request-failed': 'No connection. Your progress is safe on this device — try again when you are online.',
    'auth/weak-password': 'Choose a password of at least 8 characters.',
    'auth/operation-not-allowed': 'Accounts are not switched on yet: in Firebase, enable Authentication → Email/Password.',
    'auth/requires-recent-login': 'Please log out and log in again, then retry.',
    'permission-denied': 'The account storage refused this request. Check the Firestore rules in the setup guide.',
    'unavailable': 'No connection. Your progress is safe on this device — try again when you are online.'
  };
  const friendly = e => e && e.status ? e : fail(MSG[e && e.code] || ('Account error: ' + ((e && (e.code || e.message)) || 'unknown')));
  const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(fail('Timed out')), ms))]);

  async function sdk() {
    if (fb) return fb;
    const [app, A, F] = await Promise.all(['firebase-app.js', 'firebase-auth.js', 'firebase-firestore.js'].map(f => import(SDK + f)));
    const a = app.initializeApp(cfg);
    fb = { A, F, auth: A.getAuth(a), db: F.getFirestore(a) };
    return fb;
  }
  const nameOf = u => u ? (u.displayName || pendingName || String(u.email || '').split('@')[0]) : null;
  const credentials = (username, password) => {
    const display = String(username || '').trim(), u = display.toLowerCase();
    if (!USER_RE.test(u)) throw fail('Usernames are 3–20 characters: letters, numbers, dot and underscore.');
    if (!password) throw fail('Enter your password.');
    return { display, email: `${u}@${DOMAIN}` };
  };

  C.init = async () => {
    if (!C.configured) { C.checked = true; emit(); return false; }
    try {
      const { A, auth } = await withTimeout(sdk(), 10000);
      await new Promise(res => { let first = true; A.onAuthStateChanged(auth, u => { C.user = u ? { username: nameOf(u) } : null; if (first) { first = false; res(); } else emit(); }); });
      C.available = true;
    } catch (e) { console.warn('Kathayein accounts unavailable', e); C.available = false; }
    C.checked = true; emit();
    return C.available;
  };
  C.signUp = async (username, password) => {
    const c = credentials(username, password);
    if (password.length < 8) throw fail('Choose a password of at least 8 characters.');
    const { A, auth } = await sdk(); pendingName = c.display;
    try { const r = await A.createUserWithEmailAndPassword(auth, c.email, password); await A.updateProfile(r.user, { displayName: c.display }); C.user = { username: c.display }; emit(); }
    catch (e) { throw friendly(e); }
  };
  C.signIn = async (username, password) => {
    const c = credentials(username, password);
    const { A, auth } = await sdk(); pendingName = null;
    try { const r = await A.signInWithEmailAndPassword(auth, c.email, password); C.user = { username: nameOf(r.user) }; emit(); }
    catch (e) { throw friendly(e); }
  };
  C.signOut = async () => { const { A, auth } = await sdk(); await A.signOut(auth); C.user = null; emit(); };
  async function reauth(password) {
    const { A, auth } = await sdk(), u = auth.currentUser; if (!u) throw fail('Log in first.');
    try { await A.reauthenticateWithCredential(u, A.EmailAuthProvider.credential(u.email, password)); } catch (e) { if (['auth/invalid-credential', 'auth/wrong-password', 'auth/invalid-login-credentials'].includes(e.code)) throw fail('That password is not right.'); throw friendly(e); }
    return u;
  }
  C.changePassword = async (current, next) => {
    if (!next || next.length < 8) throw fail('Choose a new password of at least 8 characters.');
    const { A } = await sdk(), u = await reauth(current);
    try { await A.updatePassword(u, next); } catch (e) { throw friendly(e); }
  };
  C.deleteAccount = async password => {
    const { A, F, db } = await sdk(), u = await reauth(password);
    try { await F.deleteDoc(F.doc(db, 'players', u.uid)); await A.deleteUser(u); C.user = null; emit(); } catch (e) { throw friendly(e); }
  };
  const ref = () => { const u = fb && fb.auth.currentUser; if (!u) throw fail('Your session has ended. Log in again.', 401); return fb.F.doc(fb.db, 'players', u.uid); };
  /* → { data, version, level, updatedAt } or null when the account has no save yet */
  C.pull = async () => {
    await sdk();
    try { const s = await fb.F.getDoc(ref()); if (!s.exists()) return null; const d = s.data(); return { data: d.data, version: d.version, level: d.level, updatedAt: d.updatedAt }; }
    catch (e) { throw friendly(e); }
  };
  /* → { version, updatedAt }; throws err.status 409 (err.data = what the account holds) if another device saved first */
  C.push = async (blob, level, baseVersion, force) => {
    await sdk();
    const data = JSON.stringify(blob);
    if (data.length > MAX_SAVE) throw fail('This save is too large for the account (over 950 KB). Export it from Settings to keep it safe.', 413);
    const r = ref(), F = fb.F, now = Date.now();
    try {
      return await F.runTransaction(fb.db, async tx => {
        const s = await tx.get(r), cur = s.exists() ? s.data() : null, curV = cur ? cur.version : 0;
        if (!force && (baseVersion ?? 0) !== curV) throw fail('Your account has newer progress from another device.', 409, { version: curV, level: cur ? cur.level : 1, updatedAt: cur ? cur.updatedAt : 0 });
        const version = curV + 1;
        tx.set(r, { username: (C.user && C.user.username) || '', data, version, level: Math.max(1, Math.min(100, level | 0 || 1)), updatedAt: now, device: navigator.userAgent.slice(0, 120) });
        return { version, updatedAt: now };
      });
    } catch (e) { throw friendly(e); }
  };
})();
