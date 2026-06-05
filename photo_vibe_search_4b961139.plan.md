---
name: Literary Quote Library
overview: Opal — a separate cross-platform app (iOS, Android, desktop) for organizing saved quote slides like Google Photos. TikTok Darkroom is the desktop extraction companion. Local-first OCR + vibe search, literary mood collections.
todos:
  - id: name-and-repo
    content: Scaffold Opal monorepo (apps/opal Expo app + packages/core)
    status: pending
  - id: darkroom-export
    content: Add manifest export + archive bundle export to TikTok Darkroom (companion handoff)
    status: pending
  - id: core-schema
    content: "packages/core — QuoteRecord, Collection schema, SQLite + FTS5 + sqlite-vec definitions"
    status: pending
  - id: indexer-cli
    content: "packages/indexer — OCR + embeddings + mood clusters → archive bundle (runs on desktop where photos live)"
    status: pending
  - id: expo-app-shell
    content: "Expo app — Library, Explore, Search, Collections, Timeline, Quote detail (iOS + Android + web/desktop)"
    status: pending
  - id: import-flow
    content: "Import flow — open Darkroom folder, import .bundle, or pick device photo library"
    status: pending
  - id: auto-collections
    content: Auto-generate literary mood shelves from embedding clusters
    status: pending
isProject: false
---

# Opal — Separate Cross-Platform Literary Gallery

## Product vision

**Opal** — a standalone gallery app, like Google Photos on your phone, built for **saved quote slides**. Text-first, mood-driven, literary. Cross-platform from day one: **iOS, Android, and desktop**.

The name evokes iridescence — a gem that shifts color with the light, like moods shift with context. Short, memorable, says nothing about quotes or TikTok. Anthropic energy.

TikTok Darkroom stays a **companion tool** for extraction only. Opal is what you open daily to browse, feel, search, and organize.

**Repo/workspace:** `opal/` (sibling to `tiktok-darkroom` or nested monorepo)

---

## Two apps, one workflow

```mermaid
flowchart LR
  subgraph darkroom [TikTok Darkroom - companion]
    JSON[TikTok JSON export]
    Extract[Extract slideshows]
    Folder["Flat .jpg folder\n~30k images"]
    Export["Export manifest +\narchive bundle"]
  end

  subgraph app [Opal - main app]
    Import[Import bundle or folder]
    Index[OCR + embed + cluster]
    Library[Library grid]
    Explore[Explore shelves]
    Search[Text + vibe search]
    QuoteView[Quote detail]
  end

  JSON --> Extract --> Folder --> Export --> Import
  Import --> Index
  Index --> Library
  Index --> Explore
  Index --> Search
  Library --> QuoteView
```

| App | Role | Platform | When you use it |
|---|---|---|---|
| **TikTok Darkroom** | Extraction lab | Web (desktop browser) | Once — dump new TikTok favorites |
| **Opal** | Literary gallery | iOS, Android, Mac/Windows/Linux | Daily — browse, search, organize |

**Why split (recommended):**
- Different jobs: batch extraction vs daily reading/organizing
- Gallery UX needs native mobile patterns (swipe, haptics, share sheet, photo library)
- 30k OCR on a phone is impractical — indexer runs on desktop, app consumes the bundle
- Darkroom's browser File System API doesn't translate to mobile; a native app does
- You can ship Opal on App Store / Play Store without bundling TikTok scraping logic

**Handoff format — Opal Bundle:**
```
MyQuotes.opal/
  archive.db          # SQLite — quotes, embeddings, collections
  manifest.json       # filenames, dates, TikTok metadata
  thumbs/             # 400px previews for fast grid scroll
  images/             # optional — symlink or copy of originals
```

Darkroom gets one new feature: **Export to Opal** after extraction. Opal imports the bundle anywhere.

---

## Cross-platform stack (equal iOS + Android + desktop)

**Recommendation: Expo (React Native) + shared TypeScript packages**

| Layer | Choice | Why |
|---|---|---|
| **Mobile + desktop UI** | Expo SDK 52+ with Expo Router | One React/TS codebase → iOS, Android, web; matches your existing Darkroom stack |
| **Desktop native feel** | Expo web + optional Tauri shell later | Web target covers desktop v1; Tauri adds native folder picker if web FS is limiting |
| **Local database** | expo-sqlite + sqlite-vec | Same schema everywhere; offline-first |
| **Indexer** | Python CLI in `packages/indexer` | macOS Vision OCR, sentence-transformers — runs on Mac where your 30k folder lives |
| **Shared logic** | `packages/core` | Types, search queries, collection logic — imported by Expo app and Darkroom export |
| **Thumbnails** | Generated during indexing | 30k full-res images can't live in app bundle; thumbs make grid scroll smooth on phone |

```mermaid
flowchart TB
  subgraph repos [Monorepo or sibling repos]
    Core[packages/core]
    Indexer[packages/indexer - Python CLI]
    Expo[apps/opal - Expo]
    Darkroom[tiktok-darkroom - existing]

    Core --> Expo
    Core --> Darkroom
    Indexer -->|"writes bundle"| Expo
    Darkroom -->|"exports bundle"| Expo
  end
```

**Why not Flutter:** great cross-platform, but zero code sharing with your React Darkroom codebase.

**Why not PWA-only:** weak file system access on mobile, no App Store presence, poor "gallery app" feel.

**Why not separate native iOS + Android:** 2× work for equal ship date.

---

## Mobile gallery UX (Google Photos patterns)

Native patterns that matter on phone:

| Pattern | Implementation |
|---|---|
| **Bottom tab bar** | Library · Explore · Search · Collections · More |
| **Pinch-to-zoom** | Quote detail — image + text |
| **Swipe between quotes** | Horizontal pager in detail view |
| **Long-press multi-select** | Add to collection, star, share |
| **Share sheet** | Copy quote text or share image |
| **Pull-to-refresh** | Re-scan for new imports |
| **Haptic feedback** | Star, copy, collection add |
| **Safe area / notch** | Expo handles via react-native-safe-area-context |
| **Dark mode** | System-aware; quotes often look better on dark |

**Library home:** masonry grid of quote cards — thumbnail + OCR excerpt overlay.

**Explore:** horizontal mood shelves (*Sunlight and sadness*, *3am self-talk*).

**Search:** omnibar — text mode + vibe mode ("crying under a shining sun while eating cherry ice cream").

**Quote detail:** text-first — large serif quote, copy button, star, similar quotes, original image below.

**Timeline:** scroll by TikTok bookmark date.

**Collections:** auto shelves + your manual albums.

---

## Where your photos are today

Still in your **Darkroom native folder** — flat `.jpg` files:

```
2023-08-09_7123456789_01.jpg
```

The indexer reads this folder (on Mac), builds `archive.db`, generates thumbs, and packages a `.opal` bundle. You copy that bundle to your phone (AirDrop, iCloud Drive, USB) or point the desktop Expo app at the folder directly.

---

## Indexer pipeline (unchanged logic, new packaging)

| Step | Tool | Runs on |
|---|---|---|
| OCR | macOS Vision or PaddleOCR | Desktop (Mac) |
| Text embedding | sentence-transformers | Desktop |
| Mood/theme clusters | HDBSCAN + LLM label per cluster | Desktop |
| Thumbnail generation | 400px JPEG | Desktop |
| Bundle export | `archive.db` + `thumbs/` + `manifest.json` | Desktop |

**30k one-time index:** ~2–6 hours on Apple Silicon, resumable, $0 local.

Mobile app **never** runs full OCR on 30k — it reads the pre-built index. Optional: OCR single new imports on-device for screenshots added via camera roll.

---

## Data model: QuoteRecord

```typescript
QuoteRecord {
  id: string
  filename: string
  postId: string
  savedDate: string

  ocrText: string
  ocrConfidence: number
  excerpt: string            // ~120 chars for card preview

  tiktokTitle?: string
  tiktokAuthor?: string

  themes: string[]
  moods: string[]
  motifs: string[]
  tags: string[]

  textEmbedding: float[]     // stored in sqlite-vec
  thumbPath: string          // relative to bundle

  starred: boolean
  collectionIds: string[]

  indexedAt: number
}
```

---

## Darkroom changes (minimal companion work)

Only what's needed for handoff — no Library UI in Darkroom:

1. **Denormalize metadata** — `title`, `author` onto each saved image record
2. **Export manifest** — JSON of all images + metadata
3. **Export to Opal** — calls indexer CLI or packages manifest for Opal import
4. **Open existing folder** — if IndexedDB session lost but folder remains

Darkroom stays the film-lab aesthetic. Opal gets its own design system — literary, airy, reading-focused.

---

## Build phases

### Phase A — Foundation
- Scaffold Opal Expo monorepo (`apps/opal`, `packages/core`)
- SQLite schema + FTS5 in expo-sqlite
- Archive bundle format spec
- Darkroom: manifest export + denormalize metadata

### Phase B — Indexer
- Python CLI: OCR → embed → cluster → thumbs → bundle
- Resumable batch, progress bar
- Literary shelf label generation

### Phase C — Expo app (balanced v1, all platforms)
- Import flow (bundle + folder on desktop)
- Library grid + quote cards
- Search (text + vibe)
- Explore mood shelves
- Timeline
- Collections (auto + manual)
- Quote detail (text-first, copy, share)

### Phase D — Polish + store prep
- Similar quotes, favorites, memories
- iOS + Android TestFlight / internal testing
- Desktop web or Tauri build
- App Store / Play Store assets

---

## What NOT to build (yet)

- Cloud sync service (use iCloud Drive / Google Drive folder sync for bundle manually)
- TikTok extraction inside Opal (keep in Darkroom)
- In-app social features
- Full-res sync to phone (thumbs + on-demand full res via desktop bundle)

---

## Design direction (Opal)

Distinct from Darkroom's film lab:

- **Literary reading experience** — quote text is hero content
- **Serif display** for quote body on detail screens (reading surface, not dashboard)
- **Airy gallery density** — breathing room, not packed
- **Evocative shelf titles** — *The kind of sad that tastes like summer*, not "Melancholy"
- **Native mobile first** — tab bar, swipe, share sheet, haptics
- Calm neutral palette, one accent — no purple AI gradients

---

## Decisions captured

| Decision | Choice |
|---|---|
| Separate app? | **Yes** — standalone cross-platform gallery app |
| Platforms | **Equal** — iOS, Android, desktop from v1 |
| Darkroom relationship | **Companion** — Darkroom extracts, Palimpsest organizes (recommended; cleanest split) |
| Stack | **Expo + shared TS packages + Python indexer** |
| App name | **Opal** |
