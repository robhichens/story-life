/**
 * StoryLife seed script — uploads Book 1 to Firebase Storage + Firestore.
 *
 * Prerequisites:
 *   1. npm install (firebase-admin is a devDependency)
 *   2. Download a service account key from Firebase Console →
 *      Project Settings → Service Accounts → Generate new private key
 *      and save it as serviceAccountKey.json in the project root.
 *   3. Set FIREBASE_STORAGE_BUCKET in your environment or edit the
 *      storageBucket value below.
 *
 * Usage:
 *   node scripts/seed.cjs
 */

'use strict';

const admin = require('firebase-admin');
const fs = require('fs');
const path = require('path');

// ── Config ────────────────────────────────────────────────────
const SERVICE_ACCOUNT_PATH = path.resolve(__dirname, '..', 'serviceAccountKey.json');
const BOOK_DIR = 'C:\\Users\\rober\\story-life-LPB\\sl-seed-content\\Book 1';
const STORAGE_BUCKET = process.env.FIREBASE_STORAGE_BUCKET || 'story-life-lpb.firebasestorage.app';
const BOOK_ID = 'book-i-love-my-dad';

// Page text — fill these in with the actual text from the book.
// Keys match the filename without extension.
const PAGE_TEXT = {
  'cover_i-love-my-dad': '',
  'title-page': '',
  'turn-1':  '',
  'turn-2':  '',
  'turn-3':  '',
  'turn-4':  '',
  'turn-5':  '',
  'turn-6':  '',
  'turn-7':  '',
  'turn-8':  '',
  'turn-9':  '',
  'turn-10': '',
  'end-page': '',
};

// Canonical page order
const PAGE_ORDER = [
  'cover_i-love-my-dad',
  'title-page',
  'turn-1',
  'turn-2',
  'turn-3',
  'turn-4',
  'turn-5',
  'turn-6',
  'turn-7',
  'turn-8',
  'turn-9',
  'turn-10',
  'end-page',
];

// ── Bootstrap ─────────────────────────────────────────────────
if (!fs.existsSync(SERVICE_ACCOUNT_PATH)) {
  console.error(`\n❌  Service account key not found at:\n   ${SERVICE_ACCOUNT_PATH}\n`);
  console.error('Download it from Firebase Console → Project Settings → Service Accounts.\n');
  process.exit(1);
}

const serviceAccount = require(SERVICE_ACCOUNT_PATH);

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  storageBucket: STORAGE_BUCKET,
});

const db = admin.firestore();
const bucket = admin.storage().bucket();

// ── Main ──────────────────────────────────────────────────────
async function seed() {
  console.log('\n🌱  StoryLife seed script starting…\n');

  // Check existing
  const existing = await db.collection('books').doc(BOOK_ID).get();
  if (existing.exists) {
    console.log(`ℹ️  Book "${BOOK_ID}" already exists in Firestore. Skipping.\n   Delete the document first if you want to re-seed.\n`);
    process.exit(0);
  }

  const pages = [];

  for (let i = 0; i < PAGE_ORDER.length; i++) {
    const key = PAGE_ORDER[i];
    const localPath = path.join(BOOK_DIR, key + '.jpg');

    if (!fs.existsSync(localPath)) {
      console.warn(`⚠️  Missing file: ${localPath} — skipping`);
      continue;
    }

    const storagePath = `books/${BOOK_ID}/pages/page-${i + 1}.jpg`;
    console.log(`   Uploading page ${i + 1} / ${PAGE_ORDER.length}: ${key}.jpg`);

    await bucket.upload(localPath, {
      destination: storagePath,
      metadata: { contentType: 'image/jpeg' },
    });

    const file = bucket.file(storagePath);
    await file.makePublic();
    const publicUrl = `https://storage.googleapis.com/${bucket.name}/${storagePath}`;

    pages.push({
      pageNumber: i + 1,
      imageUrl: publicUrl,
      text: PAGE_TEXT[key] ?? '',
    });
  }

  const coverUrl = pages[0]?.imageUrl ?? '';

  await db.collection('books').doc(BOOK_ID).set({
    title: 'I Love My Dad',
    author: '',
    curated: true,
    coverImage: coverUrl,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    pages,
  });

  console.log(`\n✅  Seeded "${BOOK_ID}" with ${pages.length} pages.\n`);
  process.exit(0);
}

seed().catch((err) => {
  console.error('\n❌  Seed failed:', err.message, '\n');
  process.exit(1);
});
