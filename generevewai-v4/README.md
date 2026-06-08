# GeneReviewAI v4 🧠⚡

> AI-powered study platform — Auth + Firestore only, no Firebase Storage.
> Upload notes → get AI reviewers, flashcards, quizzes, mock exams, study plans.

---

## Quick Start

```bash
# 1. Install app
npm install

# 2. Install function dependencies
cd netlify/functions && npm install && cd ../..

# 3. Copy env file and fill in values
cp .env.example .env.local

# 4. Run locally
netlify dev
# → http://localhost:8888
```

---

## Firebase Setup (Auth + Firestore ONLY)

### Create project
1. https://console.firebase.google.com → Add project → `generevewai`
2. Disable Analytics → Create

### Enable Authentication
- Authentication → Get started
- Enable **Email/Password** + **Google**

### Enable Firestore
- Firestore Database → Create database → **Production mode**
- Region: `asia-southeast2` (Philippines — closest)

### Get config
- Project Settings → General → Your apps → Web (`</>`)
- Register app → copy config values into `.env.local`

---

## Environment Variables

### .env.local (local dev)
```env
VITE_FIREBASE_API_KEY=AIzaSy...
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=123456789
VITE_FIREBASE_APP_ID=1:123456789:web:abc123

# NO VITE_ prefix — server-side only!
ANTHROPIC_API_KEY=sk-ant-api03-...
```

### Netlify Environment Variables (production)
Add the same values in:
**Netlify dashboard → Site settings → Environment variables**

---

## Deploy Firebase Rules

```bash
npm install -g firebase-tools
firebase login
firebase init    # select Firestore, use existing project
firebase deploy --only firestore:rules
firebase deploy --only firestore:indexes
```

---

## Deploy to Netlify

```bash
git init && git add . && git commit -m "GeneReviewAI v4"
git remote add origin https://github.com/yourname/generevewai.git
git push -u origin main
```
Then connect repo in Netlify → Add environment variables → Deploy.

Add your Netlify URL to Firebase Auth:
**Authentication → Settings → Authorized domains → Add `yourapp.netlify.app`**

---

## Complete Feature List (v4)

| Feature | Status |
|---------|--------|
| Email + Google Auth | ✅ |
| File upload (text extraction, no Storage) | ✅ |
| AI Reviewer (5 tabs) | ✅ |
| Flashcards with 3D flip | ✅ |
| Practice Quiz (MC/TF/ID) | ✅ |
| Mock Exam (timer, question grid, topic breakdown) | ✅ |
| Study Plan (AI 7-day, expandable days) | ✅ |
| Analytics (charts, radar, level progress) | ✅ |
| Achievements (13, grouped by category) | ✅ |
| Leaderboard (top 50, cached) | ✅ |
| Notifications (streak warnings, achievements) | ✅ |
| Study Session Timer (floating widget, XP reward) | ✅ |
| PDF Export (reviewer + flashcard print sheet) | ✅ |
| Subscription page (Free vs Premium) | ✅ |
| Settings (profile, preferences) | ✅ |
| XP + Level system | ✅ |
| Daily streak tracking | ✅ |
| Daily AI generation limit (10/day free) | ✅ |
| Mobile bottom navigation | ✅ |
| Offline Firestore cache | ✅ |

---

## How Files Work (No Firebase Storage)

```
User uploads file (PDF/DOCX/PPTX/TXT, max 10MB)
    ↓
Browser → Netlify Function /extract
    ↓ (server-side: pdf-parse / mammoth / jszip)
Plain text extracted
    ↓
Text saved to Firestore files/{id}.extractedText
    ↓
Original file discarded (never stored permanently)
    ↓
AI generation reads text from Firestore (free, cached)
```

---

## Folder Structure

```
generevewai/
├── netlify/functions/
│   ├── extract.js       ← PDF/DOCX/PPTX text extraction
│   ├── generate.js      ← AI generation (reviewer/quiz/flashcards/etc)
│   └── package.json     ← pdf-parse, mammoth, jszip
├── src/
│   ├── components/
│   │   ├── ui/          ← Button, Card, Badge, Progress, Input, Modal
│   │   ├── layout/      ← Layout, Sidebar, Header, BottomNav, StudyTimerWidget
│   │   └── gamification/← XPToastQueue
│   ├── hooks/
│   │   ├── useAuth.js
│   │   ├── useXP.js
│   │   ├── useStreak.js
│   │   ├── useRateLimit.js
│   │   ├── useFileText.js
│   │   └── useStudySession.js  ← NEW in v4
│   ├── lib/
│   │   ├── firebase.js         ← Auth + Firestore only
│   │   ├── ai.js               ← Netlify Function wrapper
│   │   ├── xp.js
│   │   ├── achievements.js
│   │   ├── pdfExport.js        ← NEW in v4
│   │   └── notifications.js    ← NEW in v4
│   ├── pages/           ← All 16 pages
│   ├── router/
│   ├── store/
│   └── styles/
├── firestore.rules      ← Deploy to Firebase Console
├── firestore.indexes.json
├── firebase.json
├── netlify.toml
├── .env.example
└── package.json
```

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| "Missing or insufficient permissions" | `firebase deploy --only firestore:rules` |
| "ANTHROPIC_API_KEY not set" | Add to Netlify env vars (no VITE_ prefix) |
| "File has no extracted text" | Re-upload the file — extraction may have failed |
| Google login fails on Netlify | Add Netlify URL to Firebase Auth → Authorized domains |
| Pop-up blocked on PDF export | Allow pop-ups for your site in browser settings |
| Functions 404 locally | Run `cd netlify/functions && npm install && cd ../..` first |
| Daily limit resets wrong | Delete your `subscriptions/{uid}` doc in Firestore, re-login |

---

Built with ❤️ for broke students everywhere 😄
GeneReviewAI — Study smarter, not harder.
