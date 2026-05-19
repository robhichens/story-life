import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../AuthContext';
import { useSwipe } from '../hooks/useSwipe';

// ── Timing & thresholds ────────────────────────────────────
const TRANSITION_MS = 380;
const EDGE_TAP_PX = 80; // px from edge that counts as an edge tap
const CENTER_DEADZONE = 0.25; // middle 25% triggers overlay toggle (fraction of width)

export default function Reader() {
  const { bookId } = useParams();
  const navigate = useNavigate();
  const user = useAuth();

  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(0);
  const [transitioning, setTransitioning] = useState(false);
  const [direction, setDirection] = useState(null); // 'left' | 'right'
  const [dragOffset, setDragOffset] = useState(0);
  const [overlayVisible, setOverlayVisible] = useState(false);
  const overlayTimer = useRef(null);
  const containerRef = useRef(null);

  // ── Load book ──────────────────────────────────────────────
  useEffect(() => {
    async function load() {
      try {
        // Try curated first, then user's collection
        let snap = await getDoc(doc(db, 'books', bookId));
        if (!snap.exists()) {
          snap = await getDoc(doc(db, 'users', user.uid, 'books', bookId));
        }
        if (snap.exists()) {
          setBook({ id: snap.id, ...snap.data() });
        }
      } catch (err) {
        console.error('Error loading book:', err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [bookId, user.uid]);

  // ── Auto-hide overlay after 3 s ────────────────────────────
  useEffect(() => {
    if (overlayVisible) {
      clearTimeout(overlayTimer.current);
      overlayTimer.current = setTimeout(() => setOverlayVisible(false), 3000);
    }
    return () => clearTimeout(overlayTimer.current);
  }, [overlayVisible]);

  // ── Page navigation ────────────────────────────────────────
  const navigate_page = useCallback(
    (dir) => {
      if (!book || transitioning) return;
      const pages = book.pages ?? [];
      if (dir === 'left' && currentPage >= pages.length - 1) return;
      if (dir === 'right' && currentPage <= 0) return;

      setDirection(dir);
      setTransitioning(true);
      setTimeout(() => {
        setCurrentPage((p) => (dir === 'left' ? p + 1 : p - 1));
        setTransitioning(false);
        setDirection(null);
        setDragOffset(0);
      }, TRANSITION_MS);
    },
    [book, currentPage, transitioning],
  );

  const goNext = useCallback(() => navigate_page('left'), [navigate_page]);
  const goPrev = useCallback(() => navigate_page('right'), [navigate_page]);

  // ── Swipe hook ─────────────────────────────────────────────
  const swipeHandlers = useSwipe({
    onSwipeLeft: goNext,
    onSwipeRight: goPrev,
    onDrag: setDragOffset,
  });

  // ── Tap handler ────────────────────────────────────────────
  const handleTap = useCallback(
    (e) => {
      const { clientX } = e;
      const { innerWidth } = window;
      const leftZone = clientX < EDGE_TAP_PX;
      const rightZone = clientX > innerWidth - EDGE_TAP_PX;
      const centerLeft = innerWidth * (0.5 - CENTER_DEADZONE / 2);
      const centerRight = innerWidth * (0.5 + CENTER_DEADZONE / 2);
      const inCenter = clientX >= centerLeft && clientX <= centerRight;

      if (leftZone) { goPrev(); return; }
      if (rightZone) { goNext(); return; }
      if (inCenter) { setOverlayVisible((v) => !v); }
    },
    [goNext, goPrev],
  );

  // ── Keyboard nav ───────────────────────────────────────────
  useEffect(() => {
    function onKey(e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') goNext();
      if (e.key === 'ArrowLeft'  || e.key === 'ArrowUp')   goPrev();
      if (e.key === 'Escape') navigate('/');
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [goNext, goPrev, navigate]);

  // ── Render ─────────────────────────────────────────────────
  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: '#000' }}>
        <div className="spinner" />
      </div>
    );
  }

  if (!book) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh', background: '#000', color: '#fff', gap: '16px' }}>
        <div style={{ fontSize: '2rem' }}>📖</div>
        <div>Book not found</div>
        <button style={{ color: 'var(--accent)', fontSize: '1rem' }} onClick={() => navigate('/')}>← Go home</button>
      </div>
    );
  }

  const pages = book.pages ?? [];
  const page = pages[currentPage];
  const isFirst = currentPage === 0;
  const isLast = currentPage === pages.length - 1;

  // Transform for live drag feedback
  const dragStyle = dragOffset !== 0 && !transitioning
    ? { transform: `translateX(${dragOffset * 0.4}px)` }
    : {};

  // Transition animation class
  let animClass = '';
  if (transitioning && direction === 'left')  animClass = 'sl-slide-out-left';
  if (transitioning && direction === 'right') animClass = 'sl-slide-out-right';

  return (
    <div
      ref={containerRef}
      style={readerStyles.root}
      {...swipeHandlers}
      onClick={handleTap}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* ── Page image ── */}
      <div style={{ ...readerStyles.imageWrap, ...dragStyle }} className={animClass}>
        {page?.imageUrl ? (
          <img
            src={page.imageUrl}
            alt={`Page ${currentPage + 1}`}
            style={readerStyles.image}
            draggable={false}
          />
        ) : (
          <div style={readerStyles.noImage}>📖</div>
        )}

        {/* PHASE 2: Animation layer will be injected here */}
        {/* pageAnimations prop placeholder — Phase 2 passes animation config per page */}
        <PageAnimationLayer pageAnimations={null} />
      </div>

      {/* ── Page text overlay ── */}
      {page?.text && (
        <div style={readerStyles.textBand}>
          <p style={readerStyles.text}>{page.text}</p>
        </div>
      )}

      {/* ── Edge tap hint zones (visual only, invisible) ── */}
      <div style={{ ...readerStyles.edgeZone, left: 0 }} aria-hidden />
      <div style={{ ...readerStyles.edgeZone, right: 0 }} aria-hidden />

      {/* ── Minimal chrome overlay (tap center to toggle) ── */}
      <div style={{ ...readerStyles.overlay, opacity: overlayVisible ? 1 : 0, pointerEvents: overlayVisible ? 'auto' : 'none' }}>
        <div style={readerStyles.overlayInner}>
          <button
            style={readerStyles.closeBtn}
            onClick={(e) => { e.stopPropagation(); navigate('/'); }}
            aria-label="Close reader"
          >
            ✕
          </button>
          <div style={readerStyles.pageCounter}>
            {currentPage + 1} / {pages.length}
          </div>
          <div style={readerStyles.bookTitle}>{book.title}</div>
        </div>

        {/* Prev / next arrows in overlay */}
        <button
          style={{ ...readerStyles.arrowBtn, left: '20px', opacity: isFirst ? 0.2 : 1 }}
          onClick={(e) => { e.stopPropagation(); goPrev(); }}
          disabled={isFirst}
          aria-label="Previous page"
        >‹</button>
        <button
          style={{ ...readerStyles.arrowBtn, right: '20px', opacity: isLast ? 0.2 : 1 }}
          onClick={(e) => { e.stopPropagation(); goNext(); }}
          disabled={isLast}
          aria-label="Next page"
        >›</button>
      </div>
    </div>
  );
}

/* ── Phase 2 stub — receives animation config per page ──────
   In Phase 2 this component will render CSS-animated overlays
   tied to illustration elements on the current page.           */
function PageAnimationLayer({ pageAnimations }) {
  // PHASE 2: Render animated elements from pageAnimations config
  if (!pageAnimations) return null;
  return <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} />;
}

/* ── Reader styles ─────────────────────────────────────────── */
const readerStyles = {
  root: {
    position: 'fixed',
    inset: 0,
    background: '#000',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    touchAction: 'none',
    userSelect: 'none',
    WebkitUserSelect: 'none',
  },
  imageWrap: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: `transform ${TRANSITION_MS}ms cubic-bezier(0.4, 0, 0.2, 1)`,
  },
  image: {
    width: '100%',
    height: '100%',
    objectFit: 'contain',
    display: 'block',
  },
  noImage: {
    fontSize: '6rem',
    color: 'rgba(255,255,255,0.2)',
  },
  textBand: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: '28px 32px 36px',
    background: 'linear-gradient(to top, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.6) 60%, transparent 100%)',
    pointerEvents: 'none',
  },
  text: {
    fontFamily: 'var(--font-display)',
    fontSize: 'clamp(1.1rem, 3vw, 1.6rem)',
    lineHeight: 1.55,
    color: '#fef9f0',
    textShadow: '0 1px 8px rgba(0,0,0,0.8)',
    textAlign: 'center',
    maxWidth: '700px',
    margin: '0 auto',
  },
  edgeZone: {
    position: 'absolute',
    top: 0, bottom: 0,
    width: `${EDGE_TAP_PX}px`,
    // Invisible — just for documentation; tap logic is in handleTap
  },
  overlay: {
    position: 'absolute',
    inset: 0,
    transition: 'opacity 0.3s ease',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  overlayInner: {
    width: '100%',
    padding: '20px 80px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '4px',
    background: 'linear-gradient(to bottom, rgba(0,0,0,0.7) 0%, transparent 100%)',
  },
  closeBtn: {
    position: 'absolute',
    top: '20px',
    left: '20px',
    width: '44px', height: '44px',
    borderRadius: '50%',
    background: 'rgba(255,255,255,0.12)',
    color: '#fff',
    fontSize: '1rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backdropFilter: 'blur(8px)',
  },
  pageCounter: {
    fontSize: '0.85rem',
    color: 'rgba(255,255,255,0.6)',
    fontFamily: 'var(--font-body)',
    letterSpacing: '0.08em',
  },
  bookTitle: {
    fontFamily: 'var(--font-display)',
    fontSize: '1.1rem',
    fontWeight: 600,
    color: 'rgba(255,255,255,0.9)',
    textAlign: 'center',
  },
  arrowBtn: {
    position: 'absolute',
    top: '50%',
    transform: 'translateY(-50%)',
    width: '52px', height: '52px',
    borderRadius: '50%',
    background: 'rgba(255,255,255,0.12)',
    color: '#fff',
    fontSize: '1.8rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backdropFilter: 'blur(8px)',
    transition: 'opacity 0.2s',
  },
};

/* ── Injected slide animation styles ─────────────────────────
   These can't live in index.css because the class names are
   applied dynamically by the Reader component.                 */
const styleTag = document.createElement('style');
styleTag.textContent = `
  .sl-slide-out-left  { animation: slideOutLeft  ${TRANSITION_MS}ms cubic-bezier(0.4,0,0.2,1) both; }
  .sl-slide-out-right { animation: slideOutRight ${TRANSITION_MS}ms cubic-bezier(0.4,0,0.2,1) both; }
`;
document.head.appendChild(styleTag);
