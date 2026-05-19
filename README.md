# StoryLife

A cozy bedtime reading app for children — built as a React PWA, optimized for iPad.

---

## Setup

### 1. Firebase project

1. Go to [Firebase Console](https://console.firebase.google.com) and create a new project.
2. Enable **Authentication** → Email/Password sign-in.
3. Enable **Firestore Database** (start in test mode, then secure later).
4. Enable **Storage**.
5. Add a **Web App** to the project and copy the config values.

### 2. Environment variables

```bash
cp .env.example .env
```

Fill in your Firebase values in `.env`.

### 3. Install dependencies

```bash
npm install
```

### 4. Run locally

```bash
npm run dev
```

---

## Seeding Book 1 ("I Love My Dad")

The seed script uploads the physical book images to Firebase Storage and creates the Firestore document.

### Prerequisites

1. Download a **service account key** from:
   Firebase Console → Project Settings → Service Accounts → Generate new private key
   Save it as `serviceAccountKey.json` in the project root (it's git-ignored).

2. Set your storage bucket in the script or via env var:
   ```bash
   FIREBASE_STORAGE_BUCKET=your-project-id.appspot.com node scripts/seed.cjs
   ```
   Or edit `scripts/seed.cjs` and set `STORAGE_BUCKET` directly.

3. **Add page text** — open `scripts/seed.cjs` and fill in the `PAGE_TEXT` object with the actual words from each page of the book.

### Run the seed

```bash
npm run seed
```

The script is idempotent — it won't re-upload if the book document already exists.

---

## Deploy to Netlify

1. Push this repo to GitHub.
2. Connect to Netlify → set build command `npm run build`, publish dir `dist`.
3. Add your `VITE_FIREBASE_*` environment variables in Netlify's site settings.

---

## Project structure

```
src/
├── main.jsx          Entry point
├── App.jsx           Router + auth gate
├── AuthContext.jsx   Firebase auth context
├── firebase.js       Firebase SDK init
├── index.css         Design tokens + global styles
├── pages/
│   ├── Home.jsx      Library screen
│   ├── Capture.jsx   Camera capture flow
│   └── Reader.jsx    Full-screen reader — core experience
├── components/
│   ├── Login.jsx     Auth screen
│   └── BookCard.jsx  Library card
└── hooks/
    └── useSwipe.js   Pointer-based swipe detection
scripts/
└── seed.cjs          Uploads Book 1 to Firebase
```

---

## Phase 2 hooks

Phase 2 will add CSS keyframe animations to illustration elements. The following placeholders are already in place in `Reader.jsx`:

- `<PageAnimationLayer pageAnimations={null} />` — drop animation overlays here
- `pageAnimations` prop on the page component — pass per-page animation config
- Comment: `{/* PHASE 2: Animation layer will be injected here */}`

No refactoring needed to add Phase 2.

---

## Firestore data model

```
/books/{bookId}                            — curated library
  title, author, curated: true, coverImage, createdAt
  pages: [{ pageNumber, imageUrl, text }]

/users/{userId}/books/{bookId}             — user-captured books
  title, curated: false, coverImage, createdAt
  pages: [{ pageNumber, imageUrl, text }]
```

## Firebase Storage layout

```
/books/{bookId}/pages/page-{n}.jpg
/users/{userId}/books/{bookId}/pages/page-{n}.jpg
```

