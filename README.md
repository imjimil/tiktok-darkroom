<div align="center">

# Darkroom

**Save every TikTok photo slideshow you ever bookmarked. Come back in six months and download only what's new.**

Local-first. No account, no login, nothing uploaded.

![Node](https://img.shields.io/badge/node-%E2%89%A520-2C2A29?style=flat-square)
![React](https://img.shields.io/badge/React-18-2C2A29?style=flat-square)
![Vite](https://img.shields.io/badge/Vite-6-2C2A29?style=flat-square)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-2C2A29?style=flat-square)
![Tests](https://img.shields.io/badge/tests-vitest-A8606B?style=flat-square)
![License](https://img.shields.io/badge/license-MIT-A8606B?style=flat-square)

<img src="docs/screenshots/home.png" alt="Darkroom home screen: drop your TikTok export" width="100%" />

</div>

---

## Why

If you save quote slideshows, recipes, outfit carousels or art on TikTok, they're stuck in the app. Posts get deleted, accounts go private, and TikTok has no "download all my bookmarks" button.

TikTok *does* let you export your data. That export includes a link to every post you've bookmarked and liked. Darkroom reads it, finds the photo slideshows, and saves every slide at full resolution, without the watermark, to your computer or phone.

The part that makes it worth keeping around is **the compare**. Request a new export in six months, drop it next to the old one, and Darkroom downloads only the posts you've bookmarked since.

## Features

- **Full-quality originals.** Every slide is saved at the resolution it was uploaded, with no watermark.
- **Download only the difference.** Drop this time's export and last time's. Darkroom works out which is newer and gets just the new posts.
- **Never downloads twice.** It also remembers what this device has already saved, so overlapping exports, retries and refreshes never duplicate anything.
- **Pause, close, come back.** Progress is saved after every post. Refresh mid-download and nothing is lost.
- **Failures don't vanish.** Network blips are retried automatically. Anything that still fails is listed with a one-tap retry, and it's retried even if your older export contained it.
- **Fast.** Three posts at a time, about 1.3s per post on real exports (≈45 minutes for 2,000 slideshows).
- **Folder or ZIP.** On desktop Chrome or Edge, photos drop straight into a folder you pick. Everywhere else, including phones, they download as ~80 MB ZIP parts.
- **Bookmarks, likes, time range.** Choose bookmarks, likes or both, and limit to the last 30 days, 90 days or year.
- **Creator mode.** No export? Paste a public @username to save their slideshows.
- **An archive worth browsing.** A masonry contact sheet of everything in your folder, with a polaroid-style viewer (swipe on phones, arrow keys on desktop).

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/compare.png" alt="Comparing a new export with last time's" /></td>
    <td width="50%"><img src="docs/screenshots/develop.png" alt="Developing: progress and slides fading into focus" /></td>
  </tr>
  <tr>
    <td align="center"><sub><b>Compare.</b> New export vs last time's: only the difference is downloaded.</sub></td>
    <td align="center"><sub><b>Develop.</b> Slides fade into focus as they're saved.</sub></td>
  </tr>
</table>

<table>
  <tr>
    <td width="33%"><img src="docs/screenshots/phone-home.png" alt="Phone: home" /></td>
    <td width="33%"><img src="docs/screenshots/phone-compare.png" alt="Phone: compare" /></td>
    <td width="33%"><img src="docs/screenshots/phone-develop.png" alt="Phone: developing" /></td>
  </tr>
</table>

<sub>Screenshots use sample data.</sub>

## How it works

```mermaid
flowchart LR
  A[New export<br/>user_data_tiktok.json] --> C{Compare}
  B[Older export<br/>optional] --> C
  D[(Already saved<br/>on this device)] --> C
  C -->|new posts only| E[Look up post]
  E -->|video| F[Skip]
  E -->|slideshow| G[Download every slide]
  G --> H[Folder or ZIP]
  H --> D
```

1. **Request your data.** In TikTok go to *Settings and privacy → Account → Download your data*, choose **JSON**, and request it. It usually arrives within a few hours.
2. **Drop it into Darkroom.** If you kept the export from last time, drop both files. The order doesn't matter.
3. **Develop.** Pick a folder (or ZIP), press *Develop*, and watch the slides come in. Pause any time.
4. **Keep the export.** Next time, drop it next to the new one.

### What counts as "new"

A post is downloaded when it's in the new export, isn't in the older export, and this device hasn't already saved it. Two details make this safe:

- **Bookmarks and likes are compared separately.** A post you only *liked* last time but have *bookmarked* now still counts as new, because you never downloaded it.
- **Failures are never hidden.** If a post failed on this device before, it's retried even though the older export contains it.

Each device keeps a record of every post it has handled (saved, video or failed). In folder mode, that record is mirrored to a `manifest.json` inside the folder, so it travels with your photos.

## Getting started

Requires **Node 20+**.

```bash
git clone https://github.com/imjimil/tiktok-darkroom.git
cd tiktok-darkroom
npm install
npm run dev
```

Open **http://localhost:5173**. The app runs on Vite (port 5173) and a small API server (port 3001) starts alongside it.

> **Best on desktop Chrome or Edge**: they can save straight into a folder. Safari, Firefox and phones use ZIP downloads instead.

### Deploy to Vercel

The repo is set up for Vercel (`vercel.json` + `api/index.ts`). Import the repository and deploy. No environment variables are required.

Every saved photo passes through the API's image proxy (see the FAQ), so a large archive uses bandwidth on your Vercel account: roughly **3 MB per slideshow**. That's comfortably inside the free tier for personal use. If you make the site public, think about adding a usage cap.

## Privacy

- **Your export never leaves your browser.** It's parsed locally. Only individual post links are sent to the lookup service.
- **No accounts, no analytics, no database.** The download record lives in your browser (IndexedDB) and, in folder mode, in `manifest.json` next to your photos.
- **The server is a pass-through.** It looks up each post and forwards image bytes without storing anything. It only fetches from TikTok's image servers (and TikWM), and it logs only failed requests.

## FAQ

<details>
<summary><b>Why is there a server at all?</b></summary>

Browsers can *display* TikTok images from anywhere, but a web page can only *read the bytes* (to put them in a folder or ZIP) if TikTok's image servers allow it, and they don't. The small API server fetches each image and hands it back from the same origin. It also spaces out post lookups to stay within the lookup service's rate limit.
</details>

<details>
<summary><b>Where do the post details come from?</b></summary>

TikTok's own web pages now return a bot check instead of post data, so Darkroom uses [TikWM](https://www.tikwm.com), the same kind of service most TikTok downloader sites rely on. It returns direct links to TikTok-hosted, watermark-free `photomode` images.
</details>

<details>
<summary><b>I lost my old export. Will it download everything again?</b></summary>

Not on the same device. Darkroom remembers every post it has saved, and in folder mode it reads `manifest.json` from the folder, so already-saved posts are skipped even without the old file. On a new device with ZIP downloads, the old export is how it knows what you already have.
</details>

<details>
<summary><b>Some posts couldn't be saved.</b></summary>

Usually the post was deleted or made private after you bookmarked it, and nothing can recover those. For anything else, press *Retry* on the finished screen, or just run Darkroom again; failed posts are always retried.
</details>

<details>
<summary><b>Does it download videos?</b></summary>

No. Darkroom is built for photo slideshows. Videos are recognized and skipped (and remembered, so they aren't checked again).
</details>

<details>
<summary><b>Can I close the tab while it's running?</b></summary>

Yes. Progress is saved after every post. When you come back, press *Continue*. In ZIP mode, the part in progress is saved when you pause; if the tab closes before that, those few posts are simply downloaded again.
</details>

## Project structure

```
client/                 React + Vite app
  src/services/
    parser.ts           Reads TikTok export JSON (2024 and 2026 layouts)
    ledger.ts           What's new, saved, or failed: compare + queue logic
    downloader.ts       Look up → download slides → save, 3 posts at a time
    destination.ts      Folder writer (File System Access API) + ZIP parts
    storage.ts          IndexedDB: download record, loaded files, job state
  src/components/       Home, Review (compare), Develop, Archive
server/                 Express API
  routes/extract.ts     Post lookup via TikWM
  routes/proxy.ts       Image proxy (TikTok image hosts only)
  middleware/rateLimiter.ts
api/index.ts            Vercel entry
```

## Development

```bash
npm run dev                       # app + API with hot reload
npm test --workspace=client       # unit tests (compare, queue, downloader)
npm run build                     # type-check and build both
```

The tests cover the parts that decide whether everything gets downloaded: the compare and queue rules, filenames and dates, `manifest.json` migration, and the downloader's pause, failure, retry and ZIP behavior.

## License

[MIT](LICENSE). Use it, fork it, build on it.

## Disclaimer

Darkroom is an independent project and isn't affiliated with, endorsed by, or connected to TikTok or ByteDance. It's meant for saving content you've bookmarked for personal use. Respect creators' rights, and don't redistribute their work.
