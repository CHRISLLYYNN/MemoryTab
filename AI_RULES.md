# AI Rules — Memory Tab Photo Booth

## Tech Stack

- **Backend**: Node.js + Express (`server.js`) — REST API for payments, receipt verification, admin settings, and webhooks
- **Frontend**: Vanilla HTML/CSS/JS in `www/` — no framework, no build step, no bundler; served as static files by Express
- **Mobile wrappers**: iOS (Swift + WKWebView via XcodeGen `project.yml`, `Encantar/`) and Android (Kotlin WebView, `android/`)
- **Payments**: PayMongo QRPh, Xendit QRPh, static QR, vouchers, and staff PIN override
- **AI / receipt verification**: Google GenAI (`@google/genai`, Gemini) for camera receipt verification
- **Offline OCR**: `tesseract.js` for offline receipt text reading when AI is unavailable
- **Data store**: JSON file via `payments-store.js` (`data/payments-store.json`) — no database
- **Fonts**: Google Fonts (woff2) bundled in `www/fonts/`, referenced via `www/css/fonts.css`
- **QR codes**: bundled `vendor/qrcode.min.js` (no CDN)
- **Runtime**: Bun (`bun.lock`) for local dev; `node server.js` for production

## Rules — what libraries to use for what

- **Server framework**: Express only. Do not add Fastify, Koa, Nest, or other web frameworks.
- **AI / receipt verification**: `@google/genai` (Gemini) only. Do not add OpenAI, Anthropic, or other LLM providers.
- **Offline OCR**: `tesseract.js` only. Do not add other OCR engines.
- **Payments**: PayMongo and Xendit via raw `fetch` to their REST APIs (server-side only). Do not add their official Node SDKs unless the raw fetch approach breaks.
- **Frontend**: Vanilla JS + CSS only. Do not add React, Vue, Svelte, Tailwind, shadcn/ui, Radix, lucide-react, or any UI framework. Keep all UI in `www/css/styles.css` and `www/js/`.
- **QR codes**: `vendor/qrcode.min.js` only. Do not load QR libraries from a CDN.
- **Fonts**: Google Fonts woff2 files in `www/fonts/` via `www/css/fonts.css`. Do not use Google Fonts CDN links.
- **Mobile**: iOS = Swift/WKWebView (XcodeGen), Android = Kotlin WebView. Do not add Capacitor, Cordova, React Native, or Flutter.
- **Data store**: JSON file via `payments-store.js`. Do not add SQLite, PostgreSQL, MongoDB, or Supabase.
- **Package manager**: Bun (`bun.lock`). Install with `bun install`, run with `bun run dev` / `node server.js`.
