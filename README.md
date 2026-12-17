# Pay Profile

Pay Profile is a simple local web app for Nepal payment QR generation and QR reading.

## Features
- Generate QR for Fonepay (business), NepalPay (business), and personal bank accounts (supported banks)
- QR Reader / Inspector to scan, upload, or paste QR text and view merchant details
- Save account details locally on the device/browser
- View local QR generation history
- Mobile-friendly design
- Install/Add to Home Screen support (PWA)

## Pages
- Home: main app (Generate QR, Account settings, QR Reader, History)
- About: app information
- Services: service overview
- Contact: contact details

## Project Files
- `index.html`, `about.html`, `services.html`, `contact.html`
- `css/style.css`
- `js/app.js`, `js/site.js`, `js/jsqr.js`, `js/qrcode.js`
- `manifest.webmanifest`, `sw.js`, `icons/`

## Data Storage
- Saved accounts and QR history are stored in the browser local storage on the same device/browser.
- Storage key: `payProfile.manual.v1`

## Notes
- QR data does not prove legal registration or ownership.
- QR history is a local record, not payment confirmation.
- Use on a trusted device only.
