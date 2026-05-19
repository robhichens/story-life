import { useNavigate } from 'react-router-dom';

const S = {
  card: {
    position: 'relative',
    borderRadius: 'var(--r-md)',
    overflow: 'hidden',
    background: 'var(--bg-card)',
    boxShadow: 'var(--shadow-card)',
    cursor: 'pointer',
    transition: 'transform 0.2s ease, box-shadow 0.2s ease',
    aspectRatio: '3 / 4',
    display: 'flex',
    flexDirection: 'column',
    border: '1px solid var(--border)',
  },
  cover: {
    flex: 1,
    objectFit: 'cover',
    width: '100%',
    display: 'block',
    background: 'var(--bg-card)',
  },
  coverPlaceholder: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'linear-gradient(135deg, #1e2a44, #2d3a5e)',
    fontSize: '3rem',
  },
  info: {
    padding: '12px 14px',
    background: 'var(--bg-card)',
  },
  title: {
    fontFamily: 'var(--font-display)',
    fontSize: '0.95rem',
    fontWeight: 600,
    color: 'var(--text)',
    lineHeight: 1.3,
    marginBottom: '2px',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  meta: {
    fontSize: '0.75rem',
    color: 'var(--text-sub)',
  },
  badge: {
    position: 'absolute',
    top: '10px',
    right: '10px',
    background: 'var(--accent)',
    color: '#0d1117',
    fontSize: '0.65rem',
    fontWeight: 700,
    padding: '3px 8px',
    borderRadius: '99px',
    letterSpacing: '0.05em',
    textTransform: 'uppercase',
  },
};

export default function BookCard({ book, className }) {
  const navigate = useNavigate();
  const pages = book.pages?.length ?? 0;

  return (
    <div
      style={S.card}
      className={`fade-up ${className ?? ''}`}
      onClick={() => navigate(`/reader/${book.id}`)}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = 'translateY(-4px)';
        e.currentTarget.style.boxShadow = '0 8px 32px rgba(0,0,0,0.5)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = 'translateY(0)';
        e.currentTarget.style.boxShadow = 'var(--shadow-card)';
      }}
    >
      {book.curated && <span style={S.badge}>Library</span>}

      {book.coverImage ? (
        <img src={book.coverImage} alt={book.title} style={S.cover} loading="lazy" />
      ) : (
        <div style={S.coverPlaceholder}>📖</div>
      )}

      <div style={S.info}>
        <div style={S.title}>{book.title}</div>
        {book.author && <div style={S.meta}>{book.author}</div>}
        {!book.author && <div style={S.meta}>{pages} page{pages !== 1 ? 's' : ''}</div>}
      </div>
    </div>
  );
}
