<p align="center">
  <img src="docs/nexus-hero.png" width="920" alt="NEXUS AI — Ask anything" />
</p>

<p align="center">
  <a href="https://ai-web-rho-fawn.vercel.app"><img src="https://img.shields.io/badge/Live-Open_app-ffffff?style=for-the-badge&labelColor=000000" alt="Live app" /></a>
  <a href="https://nextjs.org"><img src="https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js" /></a>
  <a href="https://www.typescriptlang.org"><img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" /></a>
</p>

<p align="center">
  <a href="https://ai-web-rho-fawn.vercel.app">Open app</a>
  ·
  <a href="#workflow">Workflow</a>
  ·
  <a href="#features">Features</a>
  ·
  <a href="#quick-start">Quick start</a>
  ·
  <a href="#creator">Creator</a>
</p>

## Overview

NEXUS AI is a production chat product. It is built to feel fast, stay on topic, and work on every device — from a first-time guest to a signed-in daily user.

**Live:** [ai-web-rho-fawn.vercel.app](https://ai-web-rho-fawn.vercel.app)

## Workflow

<p align="center">
  <img src="docs/nexus-workflow.gif" width="920" alt="NEXUS AI workflow — ask, think, search, answer, next" />
</p>

Every turn follows the same path. The diagram loops through it.

```mermaid
flowchart LR
  A[Ask] --> B[Think]
  B --> C[Search]
  C --> D[Answer]
  D --> E[Next]
  E -->|tap a chip| A
```

### 1. Ask

- Open **Chat** from Home. On a phone the brand stays left, Login stays right, and the prompt sits at the bottom — tap the box and the keypad opens.
- Type a question, paste an error, or upload a document / spreadsheet.
- **Guest:** 6 chats a day. **Signed in:** 30 chats per UTC day.
- After login or account create, header Login + Get Started become a small **letter circle** (first letter of the name).
- A Recommended chip is already a full question. Mouse tap / click **sends** it.

### 2. Think

- While the reply is built you see motion: a spinning ring, a pulse, and a three-dot wave.
- It is not a frozen icon or a static “Thinking” label.

### 3. Search

- **Today / news / latest / current** always uses live web search. There is no user toggle.
- Time and date use **your** zone. If you name another city or country, that place’s clock is used — never a model-guessed time.
- History questions are answered. The app does not refuse the past because of a cutoff.

### 4. Answer

- **Bold first line.** Then short bullets. No filler.
- Stays on topic: writing, code, research, or the file you uploaded.
- Same shape on phone, tablet, and desktop. All text stays readable on black.

### 5. Next

- Up to six Recommended follow-ups under the reply. Tap one and it sends as the next message.
- The letter circle opens a dropdown: **Profile** and **Logout**.
- **Profile** holds Profile, Current Plan, Account Info, Danger Zone, and Security.
- **Settings** keeps language and notifications only.

| Who | Daily cap | Header |
| :--- | :--- | :--- |
| Guest | 6 | Login · Get Started |
| Signed in | 30 / UTC | Letter circle → Profile · Logout |

## Features

| | |
| :--- | :--- |
| **Write** | Draft emails, essays, captions, and reports. Rewrite until the tone is right. |
| **Code** | Paste an error or a snippet. Get a clear fix in plain English. |
| **Research** | Summarize notes, compare options, and turn thoughts into a brief. |
| **Files** | Upload a document or spreadsheet and ask questions about it. |
| **Access** | Guest chats, then a higher daily limit after login. |
| **Every device** | Phone, tablet, and desktop — header left, prompt at the bottom on mobile. |

## Pages

| Route | What it is |
| :--- | :--- |
| `/home` | Landing and founder |
| `/chat` | Full-screen AI chat |
| `/pricing` | Plans |
| `/login` · `/signup` | Account |
| `/settings` | Language and notifications |
| `/profile` | Plan, account, security |
| `/help` | FAQ |
| `/dashboard` | Overview |

## Stack

- **App** — Next.js 16, React 19, TypeScript
- **UI** — Tailwind CSS 4, Radix, Lucide
- **Data** — Prisma (optional)
- **Deploy** — Vercel

## Quick start

```bash
git clone https://github.com/atulchoudhary7781-dot/AI-web.git
cd AI-web
npm install
```

Create a `.env` file in the project root (never commit it):

```bash
OPENROUTER_API_KEY=your_key
DATABASE_URL=             # optional
```

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The app lands on **Home**.

## Project layout

```text
src/app          routes and API
src/components   chat, intro, layout, UI
src/lib          models, quota, files, helpers
public           logo and images
docs             GitHub README art
```

## Notes

- Keep API keys in `.env`. They are gitignored.
- Chat stays available even if the database is not configured.
- Built to run worldwide without pinning the app to localhost.

## Creator

**Atul Choudhary** · AI Product Engineer · Delhi

He builds production AI systems — agentic workflows, RAG, and cinematic web clients. NEXUS AI is his platform.

[LinkedIn](https://www.linkedin.com/in/atul-choudhary-018037301/)

---

<p align="center">
  <sub>NEXUS AI · built with care</sub>
</p>
