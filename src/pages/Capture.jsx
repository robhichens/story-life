import { useState, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db, storage } from '../firebase';
import { useAuth } from '../AuthContext';

const S = {
  page: { minHeight: '100vh', background: 'var(--bg)', display: 'flex', flexDirection: 'column' },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    padding: '20px 24px',
    borderBottom: '1px solid var(--border)',
  },
  backBtn: {
    width: '40px', height: '40px',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    borderRadius: 'var(--r-sm)',
    color: 'var(--text-sub)',
    border: '1px solid var(--border)',
    fontSize: '1.1rem',
    flexShrink: 0,
  },
  title: { fontFamily: 'var(--font-display)', fontSize: '1.4rem', fontWeight: 600 },
  content: { flex: 1, padding: '28px 24px', maxWidth: '600px', margin: '0 auto', width: '100%' },
  cameraArea: {
    position: 'relative',
    background: '#000',
    borderRadius: 'var(--r-md)',
    overflow: 'hidden',
    aspectRatio: '4 / 3',
    marginBottom: '20px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    border: '1px solid var(--border)',
  },
  video: { width: '100%', height: '100%', objectFit: 'cover', display: 'block' },
  previewImg: { width: '100%', height: '100%', objectFit: 'contain', display: 'block', background: '#000' },
  shutterRow: { display: 'flex', gap: '16px', justifyContent: 'center', marginBottom: '28px', alignItems: 'center' },
  shutter: {
    width: '72px', height: '72px',
    borderRadius: '50%',
    background: 'var(--accent)',
    boxShadow: '0 0 0 4px rgba(245,158,11,0.25)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontSize: '1.5rem',
    transition: 'transform 0.1s',
  },
  retakeBtn: {
    padding: '12px 20px',
    borderRadius: 'var(--r-sm)',
    border: '1px solid var(--border)',
    color: 'var(--text-sub)',
    fontSize: '0.9rem',
  },
  keepBtn: {
    padding: '12px 20px',
    borderRadius: 'var(--r-sm)',
    background: 'var(--accent)',
    color: '#0d1117',
    fontWeight: 700,
    fontSize: '0.9rem',
  },
  pageStrip: {
    display: 'flex',
    gap: '8px',
    overflowX: 'auto',
    paddingBottom: '8px',
    marginBottom: '24px',
  },
  thumb: {
    flexShrink: 0,
    width: '60px', height: '80px',
    borderRadius: 'var(--r-sm)',
    objectFit: 'cover',
    border: '2px solid var(--border)',
  },
  addThumb: {
    flexShrink: 0,
    width: '60px', height: '80px',
    borderRadius: 'var(--r-sm)',
    border: '2px dashed var(--border)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    color: 'var(--text-muted)',
    fontSize: '1.4rem',
    background: 'var(--bg-card)',
  },
  label: { display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-sub)', marginBottom: '6px', letterSpacing: '0.06em', textTransform: 'uppercase' },
  input: {
    width: '100%', padding: '14px 16px',
    borderRadius: 'var(--r-sm)',
    border: '1px solid var(--border)',
    background: 'var(--bg-input)',
    color: 'var(--text)',
    fontSize: '1rem',
    fontFamily: 'var(--font-body)',
    marginBottom: '20px',
    outline: 'none',
  },
  doneBtn: {
    width: '100%', padding: '16px',
    borderRadius: 'var(--r-sm)',
    background: 'var(--accent)',
    color: '#0d1117',
    fontWeight: 700,
    fontSize: '1rem',
  },
  hint: { textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '12px' },
};

export default function Capture() {
  const user = useAuth();
  const navigate = useNavigate();
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);

  const [phase, setPhase] = useState('idle'); // idle | camera | preview | titling | saving
  const [previewUrl, setPreviewUrl] = useState(null);
  const [capturedPages, setCapturedPages] = useState([]); // { blob, objectUrl }
  const [title, setTitle] = useState('');
  const [error, setError] = useState('');

  const startCamera = useCallback(async () => {
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 3840 }, height: { ideal: 2160 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setPhase('camera');
    } catch {
      setError('Camera access denied. Please allow camera permissions and try again.');
    }
  }, []);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  const capturePhoto = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);

    canvas.toBlob(
      (blob) => {
        const url = URL.createObjectURL(blob);
        setPreviewUrl(url);
        stopCamera();
        setPhase('preview');
        // stash blob for later upload
        canvasRef.current._pendingBlob = blob;
      },
      'image/jpeg',
      0.92,
    );
  }, [stopCamera]);

  const keepPage = useCallback(() => {
    const blob = canvasRef.current._pendingBlob;
    const url = previewUrl;
    setCapturedPages((prev) => [...prev, { blob, objectUrl: url }]);
    setPhase('idle');
    setPreviewUrl(null);
  }, [previewUrl]);

  const retake = useCallback(() => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    startCamera();
  }, [previewUrl, startCamera]);

  const removePage = useCallback((i) => {
    setCapturedPages((prev) => {
      URL.revokeObjectURL(prev[i].objectUrl);
      return prev.filter((_, idx) => idx !== i);
    });
  }, []);

  async function handleDone() {
    if (!title.trim()) { setError('Please enter a title for this book.'); return; }
    if (capturedPages.length === 0) { setError('Capture at least one page.'); return; }

    setError('');
    setPhase('saving');

    try {
      const bookId = `book-${Date.now()}`;
      const pageUrls = [];

      for (let i = 0; i < capturedPages.length; i++) {
        const storageRef = ref(storage, `users/${user.uid}/books/${bookId}/pages/page-${i + 1}.jpg`);
        await uploadBytes(storageRef, capturedPages[i].blob, { contentType: 'image/jpeg' });
        const url = await getDownloadURL(storageRef);
        pageUrls.push(url);
      }

      await addDoc(collection(db, 'users', user.uid, 'books'), {
        title: title.trim(),
        curated: false,
        coverImage: pageUrls[0],
        createdAt: serverTimestamp(),
        pages: pageUrls.map((url, i) => ({ pageNumber: i + 1, imageUrl: url, text: '' })),
      });

      // Clean up object URLs
      capturedPages.forEach((p) => URL.revokeObjectURL(p.objectUrl));
      navigate('/');
    } catch (err) {
      console.error(err);
      setError('Upload failed. Please check your connection and try again.');
      setPhase('titling');
    }
  }

  return (
    <div style={S.page}>
      <header style={S.header}>
        <button style={S.backBtn} onClick={() => { stopCamera(); navigate('/'); }}>‹</button>
        <h1 style={S.title}>Add a Book</h1>
      </header>

      <main style={S.content}>
        {/* Camera / preview area */}
        <div style={S.cameraArea}>
          {phase === 'camera' && (
            <video ref={videoRef} style={S.video} playsInline muted />
          )}
          {phase === 'preview' && previewUrl && (
            <img src={previewUrl} style={S.previewImg} alt="Captured page" />
          )}
          {(phase === 'idle' || phase === 'titling' || phase === 'saving') && (
            <div style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '24px' }}>
              <div style={{ fontSize: '3rem', marginBottom: '12px' }}>📷</div>
              <div style={{ fontSize: '0.9rem' }}>
                {phase === 'saving' ? 'Saving your book…' : 'Tap the button below to open the camera'}
              </div>
            </div>
          )}
        </div>

        {/* Hidden canvas for capture */}
        <canvas ref={canvasRef} style={{ display: 'none' }} />

        {error && (
          <div style={{ color: 'var(--danger)', fontSize: '0.875rem', marginBottom: '16px', padding: '10px 14px', background: 'rgba(239,68,68,0.1)', borderRadius: 'var(--r-sm)' }}>
            {error}
          </div>
        )}

        {/* Controls */}
        {phase === 'idle' && (
          <>
            {capturedPages.length > 0 && (
              <>
                <p style={S.hint}>Page {capturedPages.length} captured — keep shooting or fill in the title below.</p>
                <div style={S.pageStrip}>
                  {capturedPages.map((p, i) => (
                    <img
                      key={i}
                      src={p.objectUrl}
                      style={S.thumb}
                      alt={`Page ${i + 1}`}
                      onClick={() => removePage(i)}
                      title="Tap to remove"
                    />
                  ))}
                  <div style={S.addThumb}>+</div>
                </div>
              </>
            )}
            <div style={S.shutterRow}>
              <button style={S.shutter} onClick={startCamera} aria-label="Open camera">📷</button>
            </div>
            {capturedPages.length > 0 && (
              <>
                <label style={S.label}>Book Title</label>
                <input
                  style={S.input}
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Goodnight Moon"
                />
                <button style={S.doneBtn} onClick={handleDone} disabled={phase === 'saving'}>
                  Save Book
                </button>
              </>
            )}
          </>
        )}

        {phase === 'camera' && (
          <div style={S.shutterRow}>
            <button style={S.shutter} onClick={capturePhoto} aria-label="Take photo">⚪</button>
          </div>
        )}

        {phase === 'preview' && (
          <div style={S.shutterRow}>
            <button style={S.retakeBtn} onClick={retake}>Retake</button>
            <button style={S.keepBtn} onClick={keepPage}>Keep Page</button>
          </div>
        )}

        {phase === 'saving' && (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '20px' }}>
            <div className="spinner" />
          </div>
        )}
      </main>
    </div>
  );
}
