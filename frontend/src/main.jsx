import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createClient } from '@supabase/supabase-js';
import { Admin, Driver, Passenger, Profile } from './portals';
import './index.css';

const { VITE_API_URL, VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY } = import.meta.env;
const auth = VITE_SUPABASE_URL && VITE_SUPABASE_PUBLISHABLE_KEY
  ? createClient(VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY, { auth: {
      persistSession: true, autoRefreshToken: true, detectSessionInUrl: true,
    } }).auth
  : null;

async function api(path, method = 'GET', body) {
  const multipart = body instanceof FormData;
  const request = async refresh => {
    const result = refresh ? await auth.refreshSession() : await auth.getSession();
    if (result.error) throw result.error;
    const session = result.data.session;
    if (!session) throw new Error('Sign in to continue.');
    try {
      return await fetch((VITE_API_URL || '').replace(/\/$/, '') + '/api/v1' + path, {
        method,
        headers: { Authorization: 'Bearer ' + session.access_token, ...(body && !multipart && { 'Content-Type': 'application/json' }) },
        body: multipart ? body : body && JSON.stringify(body),
        cache: 'no-store',
      });
    } catch {
      throw new Error('Unable to reach the transport service. Check your connection and try again.');
    }
  };
  let response = await request(false);
  if (response.status === 401) response = await request(true);
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.detail || ({
    401: 'Your session could not be verified. Sign out and sign in again.',
    403: 'This account does not have access.',
    409: 'The request conflicts with an existing record.',
  })[response.status] || 'Request failed. Try again.');
  return data;
}

api.connectTracking = function connectTracking(tripId, receive, setConnected) {
  let cancelled = false;
  let client;
  const { data: { subscription } } = auth.onAuthStateChange(event => {
    if (event === 'SIGNED_OUT') void client?.deactivate();
    if (event === 'TOKEN_REFRESHED' && client?.connected) setTimeout(async () => {
      await client.deactivate();
      if (!cancelled) client.activate();
    }, 0);
  });
  import('@stomp/stompjs').then(({ Client }) => {
    if (cancelled) return;
    const endpoint = new URL((VITE_API_URL || '').replace(/\/$/, '') + '/ws', window.location.origin);
    endpoint.protocol = endpoint.protocol === 'https:' ? 'wss:' : 'ws:';
    client = new Client({
      brokerURL: endpoint.href,
      reconnectDelay: 5000,
      connectionTimeout: 8000,
      heartbeatIncoming: 0,
      heartbeatOutgoing: 0,
      beforeConnect: async () => {
        const { data: { session } } = await auth.getSession();
        if (!session) { void client.deactivate(); return; }
        client.connectHeaders = { Authorization: 'Bearer ' + session.access_token };
      },
      onConnect: () => {
        client.subscribe('/topic/trips/' + tripId + '/location', receive);
        setConnected(true);
        receive();
      },
      onWebSocketClose: () => { if (!cancelled) setConnected(false); },
      onStompError: () => { if (!cancelled) setConnected(false); },
    });
    client.activate();
  }).catch(() => { if (!cancelled) setConnected(false); });
  return () => { cancelled = true; subscription.unsubscribe(); void client?.deactivate(); };
};

function SignIn({ recovery }) {
  const [mode, setMode] = useState('login');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    const { email, password } = Object.fromEntries(new FormData(event.currentTarget));
    const redirectTo = window.location.origin + '/';
    try {
      const result = recovery ? await auth.updateUser({ password })
        : mode === 'signup' ? await auth.signUp({ email, password, options: { emailRedirectTo: redirectTo } })
        : mode === 'reset' ? await auth.resetPasswordForEmail(email, { redirectTo })
        : await auth.signInWithPassword({ email, password });
      if (result.error) throw result.error;
      if (recovery) {
        await auth.signOut();
        window.location.replace('/');
      } else if (mode === 'signup') setMessage('Check your email to confirm your account.');
      else if (mode === 'reset') setMessage('If the address is registered, check your email for a recovery link.');
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  const title = recovery ? 'Set a new password' : { login: 'Sign in', signup: 'Create an account', reset: 'Reset password' }[mode];
  return <section className="panel auth-panel">
    <h2>{title}</h2>
    {auth ? <form onSubmit={submit} key={title}>
      {!recovery && <label>Email<input type="email" name="email" autoComplete="email" required /></label>}
      {mode !== 'reset' && <label>Password<input type="password" name="password"
        autoComplete={mode === 'login' && !recovery ? 'current-password' : 'new-password'}
        minLength={mode === 'signup' || recovery ? 8 : undefined} required /></label>}
      <button disabled={busy}>{busy ? 'Please wait' : title}</button>
    </form> : <p>Set the Supabase URL and publishable key in the frontend environment to enable sign-in.</p>}
    {message && <p role="status">{message}</p>}
    {auth && !recovery && <div className="actions">
      {Object.entries({ login: 'Sign in', signup: 'Create an account', reset: 'Forgot password' })
        .filter(([key]) => key !== mode).map(([key, label]) => <button key={key} className="secondary"
          onClick={() => { setMode(key); setMessage(''); }}>{label}</button>)}
    </div>}
  </section>;
}

function App() {
  const [session, setSession] = useState(undefined);
  const [profile, setProfile] = useState(null);
  const [recovery, setRecovery] = useState(false);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('portal');
  const userId = session?.user.id;

  useEffect(() => {
    if (!auth) return;
    const { data: { subscription } } = auth.onAuthStateChange((event, current) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      if (event === 'SIGNED_OUT') setRecovery(false);
      setSession(current);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    let active = true;
    setProfile(null);
    setError('');
    setTab('portal');
    if (userId && !recovery) api('/me').then(data => { if (active) setProfile(data); })
      .catch(reason => { if (active) setError(reason.message); });
    return () => { active = false; };
  }, [userId, recovery]);

  async function signOut() {
    const { error: failure } = await auth.signOut({ scope: 'local' });
    if (failure) setError(failure.message);
  }

  return <>
    <header className="topbar"><div className="shell topbar-inner">
      <a href="/" className="brand"><span aria-hidden="true">TP</span> Transport Services</a>
      {session && !recovery && <nav aria-label="Account">
        <button className="secondary" onClick={() => setTab('portal')}>Portal</button>
        <button className="secondary" onClick={() => setTab('profile')} disabled={!profile}>Profile</button>
        <button className="secondary" onClick={signOut}>Sign out</button>
      </nav>}
    </div></header>
    <main className="shell">
      {error && <p className="error" role="alert">{error}</p>}
      {auth && session === undefined ? <p role="status">Checking session...</p> : recovery || !session
        ? <div className="welcome"><div>
            <h1>College transport, online</h1>
            <p>Apply for a transport pass, find your assigned bus and check boarding in one place.</p>
          </div><SignIn recovery={recovery} /></div>
        : profile ? <div key={profile.id}>
          <div className="page-heading"><p className="role">{({ ADMIN: 'Administrator', DRIVER: 'Driver', PASSENGER: 'Passenger' })[profile.role]}</p>
            <h1>{tab === 'profile' ? 'Your profile' : profile.displayName ? 'Welcome, ' + profile.displayName : 'Transport portal'}</h1>
          </div>
          {tab === 'profile' ? <Profile api={api} profile={profile} onSave={setProfile} />
            : profile.role === 'ADMIN' ? <Admin api={api} />
            : profile.role === 'DRIVER' ? <Driver api={api} />
            : <Passenger api={api} />}
        </div> : !error && <p role="status">Loading your profile...</p>}
    </main>
  </>;
}

createRoot(document.getElementById('root')).render(<App />);
