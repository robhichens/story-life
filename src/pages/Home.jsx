import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, getDocs, getDoc, doc } from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { db, auth } from '../firebase';
import { useAuth } from '../AuthContext';
import BookCard from '../components/BookCard';

const S = {
  page: {
    minHeight: '100vh',
    background: 'var(--bg)',
    display: 'flex',
    flexDirection: 'column',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '24px 28px 12px',
    borderBottom: '1px solid var(--border)',
  },
  logo: {
    fontFamily: 'var(--font-display)',
    fontSize: '1.8rem',
    fontWeight: 700,
    color: 'var(--accent)',
    letterSpacing: '-0.3px',
  },
  headerActions: { display: 'flex', gap: '12px', alignItems: 'center' },
  captureBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '12px 20px',
    background: 'var(--accent)',
    color: '#0d1117',
    borderRadius: 'var(--r-md)',
    fontWeight: 700,
    fontSize: '0.95rem',
    lineHeight: 1,
  },
  signOutBtn: {
    padding: '10px 14px',
    borderRadius: 'var(--r-sm)',
    color: 'var(--text-sub)',
    fontSize: '0.85rem',
    border: '1px solid var(--border)',
    transition: 'color 0.2s',
  },
  content: { flex: 1, padding: '32px 28px', maxWidth: '1200px', margin: '0 auto', width: '100%' },
  sectionTitle: {
    fontFamily: 'var(--font-display)',
    fontSize: '1.3rem',
    fontWeight: 600,
    color: 'var(--text)',
    marginBottom: '20px',
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
  },
  sectionTitleAccent: {
    width: '4px',
    height: '22px',
    background: 'var(--accent)',
    borderRadius: '2px',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
    gap: '20px',
    marginBottom: '48px',
  },
  empty: {
    padding: '40px 24px',
    textAlign: 'center',
    color: 'var(--text-sub)',
    background: 'var(--bg-card)',
    borderRadius: 'var(--r-md)',
    border: '1px dashed var(--border)',
    marginBottom: '48px',
  },
  emptyIcon: { fontSize: '2.5rem', marginBottom: '12px' },
  emptyTitle: { fontFamily: 'var(--font-display)', fontSize: '1.05rem', marginBottom: '6px', color: 'var(--text)' },
  emptyHint: { fontSize: '0.875rem', color: 'var(--text-muted)' },
};

export default function Home() {
  const user = useAuth();
  const navigate = useNavigate();
  const [curatedBooks, setCuratedBooks] = useState([]);
  const [myBooks, setMyBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');

  useEffect(() => {
    async function fetchBooks() {
      try {
        // Direct fetch of the known seeded document — verifies project connection
        const directSnap = await getDoc(doc(db, 'books', 'book-i-love-my-dad'));
        console.log('Direct doc exists:', directSnap.exists(), directSnap.data());

        // Fetch all curated books — filter client-side to avoid index requirements
        const curatedSnap = await getDocs(collection(db, 'books'));
        const all = curatedSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
        console.log('Fetched books collection:', all.length, 'docs', all);
        setCuratedBooks(all.filter((b) => b.curated === true));

        // User's own captured books
        const mySnap = await getDocs(collection(db, 'users', user.uid, 'books'));
        setMyBooks(mySnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      } catch (err) {
        console.error('Error fetching books:', err);
        setFetchError(err.message || 'Failed to load books');
      } finally {
        setLoading(false);
      }
    }
    fetchBooks();
  }, [user.uid]);

  return (
    <div style={S.page}>
      <header style={S.header}>
        <div style={S.logo}>StoryLife</div>
        <div style={S.headerActions}>
          <button style={S.captureBtn} onClick={() => navigate('/capture')}>
            <CameraIcon />
            Add Book
          </button>
          <button style={S.signOutBtn} onClick={() => signOut(auth)}>
            Sign out
          </button>
        </div>
      </header>

      <main style={S.content}>
        {fetchError && (
          <div style={{ color: 'var(--danger)', background: 'rgba(239,68,68,0.1)', padding: '12px 16px', borderRadius: 'var(--r-sm)', marginBottom: '24px', fontSize: '0.875rem' }}>
            Firebase error: {fetchError}
          </div>
        )}
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', paddingTop: '80px' }}>
            <div className="spinner" />
          </div>
        ) : (
          <>
            {/* ── Curated Library ── */}
            <SectionHeading label="Story Library" />
            {curatedBooks.length > 0 ? (
              <div style={S.grid}>
                {curatedBooks.map((b) => (
                  <BookCard key={b.id} book={b} />
                ))}
              </div>
            ) : (
              <div style={S.empty}>
                <div style={S.emptyIcon}>📚</div>
                <div style={S.emptyTitle}>Library coming soon</div>
                <div style={S.emptyHint}>Run the seed script to load the first book.</div>
              </div>
            )}

            {/* ── My Books ── */}
            <SectionHeading label="My Books" />
            {myBooks.length > 0 ? (
              <div style={S.grid}>
                {myBooks.map((b) => (
                  <BookCard key={b.id} book={b} />
                ))}
              </div>
            ) : (
              <div style={S.empty}>
                <div style={S.emptyIcon}>📷</div>
                <div style={S.emptyTitle}>No books yet</div>
                <div style={S.emptyHint}>Tap &ldquo;Add Book&rdquo; to photograph your first story.</div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}

function SectionHeading({ label }) {
  return (
    <div style={S.sectionTitle}>
      <div style={S.sectionTitleAccent} />
      {label}
    </div>
  );
}

function CameraIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z" />
      <circle cx="12" cy="13" r="4" />
    </svg>
  );
}
