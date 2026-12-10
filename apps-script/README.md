# MemoryTab QR digital copies — Google Drive setup

This folder contains the Google Apps Script that receives the booth's photos and
serves the guest gallery. Each buyer uses **their own** Google account; nothing is
sent to the seller.

## What the guest gets

After printing, the booth shows a QR code. Scanning it opens a simple page with:

- 🌈 Colour photo (JPG)
- ⚫ Black & white photo (PNG)
- 🎞️ Animated GIF of the whole strip

Files are stored in the buyer's Google Drive:

```
My Drive / MemoryTab Photos / <session id> /
```

## One-time setup (about 2 minutes)

1. Open <https://script.google.com> and create a new project.
2. Replace the default code with [`Code.gs`](./Code.gs).
3. Click **Deploy → New deployment → Web app**.
   - **Execute as:** Me
   - **Who has access:** Anyone
4. Authorise the script when Google asks.
5. Copy the **Web app URL** (it ends in `/exec`).
6. In the booth: **Admin → QR Digital Copies**
   - Choose **My own storage link**
   - Paste the Web app URL
   - Click **Test connection**
   - Click **Save Digital Copy Settings**
7. Print one test set and scan the QR to confirm.

## Selling the app

- Ship `Code.gs` with the app (or email it to the buyer).
- Never ship your own `/exec` URL as a default — the buyer must use their own.
- If the booth is used fully offline, set **QR Digital Copies → Off**. Guests can
  still print and save to the iPad.
- If a Workspace domain blocks link sharing, the gallery still opens for the
  account that owns the Drive folder; individual download links may require
  that account to be signed in.

## Limits

- Google Apps Script quotas apply (consumer accounts have daily limits).
- Very large events may hit those quotas; for high volume, point the booth at a
  custom upload endpoint instead.
