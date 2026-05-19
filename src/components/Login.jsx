import { useState } from 'react';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../firebase';

const S = {
  wrap: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '32px 24px',
    background: 'var(--bg)',
  },
  logo: {
    fontFamily: 'var(--font-display)',
    fontSize: '2.8rem',
    fontWeight: 700,
    color: 'var(--accent)',
    marginBottom: '8px',
    letterSpacing: '-0.5px',
  },
  tagline: {
    color: 'var(--text-sub)',
    fontSize: '1rem',
    marginBottom: '48px',
    textAlign: 'center',
  },
  card: {
    width: '100%',
    maxWidth: '420px',
    background: 'var(--bg-card)',
    borderRadius: 'var(--r-lg)',
    padding: '36px 32px',
    boxShadow: 'var(--shadow-card)',
    border: '1px solid var(--border)',
  },
  label: {
    display: 'block',
    fontSize: '0.85rem',
    fontWeight: 600,
    color: 'var(--text-sub)',
    marginBottom: '6px',
    textTransform: 'uppercase',
    letterSpacing: '0.06em',
  },
  input: {
    width: '100%',
    padding: '14px 16px',
    borderRadius: 'var(--r-sm)',
    border: '1px solid var(--border)',
    background: 'var(--bg-input)',
    color: 'var(--text)',
    fontSize: '1rem',
    fontFamily: 'var(--font-body)',
    marginBottom: '20px',
    outline: 'none',
  },
  btn: {
    width: '100%',
    padding: '16px',
    borderRadius: 'var(--r-sm)',
    background: 'var(--accent)',
    color: '#0d1117',
    fontSize: '1rem',
    fontWeight: 700,
    marginTop: '4px',
    letterSpacing: '0.02em',
  },
  toggle: {
    marginTop: '20px',
    textAlign: 'center',
    color: 'var(--text-sub)',
    fontSize: '0.9rem',
  },
  link: {
    color: 'var(--accent)',
    cursor: 'pointer',
    fontWeight: 600,
    textDecoration: 'none',
  },
  error: {
    color: 'var(--danger)',
    fontSize: '0.875rem',
    marginBottom: '16px',
    padding: '10px 14px',
    background: 'rgba(239,68,68,0.1)',
    borderRadius: 'var(--r-sm)',
  },
};

export default function Login() {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, email, password);
      } else {
        await createUserWithEmailAndPassword(auth, email, password);
      }
    } catch (err) {
      setError(friendlyError(err.code));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={S.wrap}>
      <div style={S.logo}>StoryLife</div>
      <p style={S.tagline}>Cozy bedtime reading, one page at a time</p>
      <div style={S.card}>
        <form onSubmit={handleSubmit}>
          {error && <div style={S.error}>{error}</div>}
          <label style={S.label}>Email</label>
          <input
            style={S.input}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            required
            autoComplete="email"
          />
          <label style={S.label}>Password</label>
          <input
            style={S.input}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            required
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          />
          <button style={S.btn} type="submit" disabled={loading}>
            {loading ? 'Please wait…' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>
        <div style={S.toggle}>
          {mode === 'login' ? (
            <>
              New here?{' '}
              <span style={S.link} onClick={() => { setMode('register'); setError(''); }}>
                Create an account
              </span>
            </>
          ) : (
            <>
              Already have one?{' '}
              <span style={S.link} onClick={() => { setMode('login'); setError(''); }}>
                Sign in
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function friendlyError(code) {
  switch (code) {
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Incorrect email or password.';
    case 'auth/email-already-in-use':
      return 'That email is already registered. Try signing in.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    default:
      return 'Something went wrong. Please try again.';
  }
}
