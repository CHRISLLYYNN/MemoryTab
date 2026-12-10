# MEMORY TAB — iOS build (no Mac needed)

This folder contains a **hybrid iOS project** for your current web app.

It gives you:

- **Canon SELPHY CP1500 colour printing** through native iOS AirPrint
- **Vozy G80 thermal receipt printing** through native Bluetooth (CoreBluetooth)
- Camera capture inside the app
- Save colour photos and GIFs to the iPad Photos app
- Your current web app bundled offline inside the `.app`

> A Windows PC cannot compile/sign an `.ipa` by itself. The included GitHub Actions workflow builds the unsigned `.ipa` in the cloud. You then sign/install it with 3uTools.

---

## 1. Upload to GitHub

1. Create a new GitHub repository (can be private).
2. Upload the **contents of this folder** (`project.yml`, `Encantar`, `www`, `.github`, etc.).
3. Make sure the branch is named `main` or `master`.
4. Push/commit. The build starts automatically.

Alternative: in GitHub, go to **Actions → Build Memory Tab unsigned IPA → Run workflow**.

---

## 2. Download the built IPA

1. Wait for the workflow to finish.
2. Open the completed run.
3. Download the artifact named **MemoryTab-unsigned-ipa**.
4. Unzip it to get `MemoryTab-unsigned.ipa`.

If the workflow fails, send me the error log and I’ll fix the project.

---

## 3. Sign and install (3uTools or Sideloadly)

1. Install 3uTools on Windows and connect the iPad by USB.
2. On the iPad, tap **Trust This Computer** if asked.
3. In 3uTools, open **Toolbox → IPA Signature**.
4. Click **Add IPA File** and select `MemoryTab-unsigned.ipa`.
5. Sign the app:
   - **Free Apple ID:** use 3uTools’ Apple ID signing option. The app will expire after about **7 days** and must be re-signed/reinstalled.
   - **Better for a booth:** use a paid Apple Developer certificate (`.p12` + provisioning profile). This avoids the 7-day expiry.
6. Click **Apply Signature / Start Signing**.
7. When finished, open the signed IPA location and install it through 3uTools.
8. On the iPad, go to **Settings → General → VPN & Device Management**, tap your developer profile, and choose **Trust**.
9. If the app still will not open, go back and tap **Trust** once more, then reopen it.

**Sideloadly alternative:** install Sideloadly on Windows (plus iTunes and iCloud from Apple’s website, not the Microsoft Store), connect the iPad, drag `MemoryTab-unsigned.ipa` into Sideloadly, enter your Apple ID, and click **Start**. Then trust the profile under **Settings → General → VPN & Device Management**.

---

## 4. Printer setup

### Canon SELPHY CP1500 — colour photos

- Put the iPad and SELPHY on the **same 2.4 GHz Wi‑Fi network**.
- The first time you print, iOS will show the AirPrint dialog.
- Select the **Canon SELPHY CP1500**.
- Choose **4 × 6 inch / 10 × 15 cm** paper.
- The app remembers the printer for later jobs.

### Vozy G80 — receipt strips

- Turn the thermal printer on.
- In the app admin area, connect the Bluetooth printer once.
- The native Bluetooth bridge replaces Bluefy, so no browser extension is needed in this iOS build.

Both printers can stay connected at the same time: thermal over Bluetooth, SELPHY over Wi‑Fi/AirPrint.

---

## 5. Notes

- This is a hybrid app: your existing `index.html`, CSS, and JavaScript are bundled inside the native wrapper.
- The cloud build produces an **unsigned** IPA because signing needs your Apple identity.
- Camera: opening the camera screen should trigger the iOS camera permission prompt. `project.yml` now uses `INFOPLIST_FILE: Encantar/Info.plist` (instead of XcodeGen's `info:` generation) so the camera/photo/Bluetooth usage descriptions are actually included in the built app.
- iPadOS 26+ standalone/WKWebView builds can paint the camera sideways. The app now auto-corrects this, and **Admin → Camera → Camera rotation** lets you pick 0°, 90° clockwise, 90° counter-clockwise or 180° if your iPad needs a different angle. The preview and the saved photos use the same correction.
- Large images (custom 4R layout artwork, start-screen photo/backgrounds, print logo) are stored in IndexedDB instead of localStorage, so they survive a reload on the iPad.
- Physical iPad/printer testing has not been done yet, so test one full guest flow before an event.
- For a paid certificate, use the same bundle ID or let 3uTools change it when signing.

Bundle ID / Package ID: `com.memorytab.photobooth`

---

## 6. Android APK Maker (GitHub Actions)

This repository also includes an **Android APK wrapper** (`android/`) and cloud workflow (`.github/workflows/build-apk.yml`) that bundles the exact same `www/` app:

- **Native Bluetooth (BLE)** bridge (`BleBridge.kt` + `BlePolyfill.kt`) for the **Vozy G80** thermal receipt printer
- **Native Print Service** (`PrintHelper`) for **Canon SELPHY CP1500** 4×6 colour prints (install *Canon Print Service* or *Mopria* on the Android device)
- **Camera capture** inside a full-screen kiosk WebView (`MainActivity.kt`)
- **Save to Gallery & Backup Export** into `Pictures/MemoryTab` and `Downloads/MemoryTab`

See [`ANDROID_START_HERE.txt`](ANDROID_START_HERE.txt) for step-by-step instructions on running **Actions → Build Memory Tab Android APK** and downloading `MemoryTab-release.apk`.

