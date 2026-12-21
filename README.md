# Pay Profile

React payment QR generator and merchant QR reader. The app runs locally in the browser. Docker serves the built site through unprivileged Nginx. The About, Services and Contact pages remain static.

## Docker Desktop or Docker Engine with Compose

Open a terminal in the project directory containing compose.yaml.

```sh
docker compose up --build -d
docker compose ps
```

Visit http://127.0.0.1:8080 and stop with `docker compose down`. The build runs the payment tests first. The default port is local to this machine.

To test from another device on a trusted Wi-Fi network, use PowerShell on the host.

```powershell
$env:BIND_ADDRESS = "0.0.0.0"
docker compose up --build -d
ipconfig
```

Open http://HOST-LAN-IP:8080 using your computer's Wi-Fi IPv4 address. This exposes the site on all host interfaces. Use only sample data over HTTP. For camera access and offline installation on phones, serve the site over trusted HTTPS. The phone only needs a modern browser. Restore local-only binding with `Remove-Item Env:BIND_ADDRESS` and rerun Compose.

## Node.js 24

```sh
npm ci
npm test
npm start
```

The preview uses http://127.0.0.1:8080. Restart after editing. For static hosting run `npm run build` and publish the contents of dist/ including the service worker and icons. The source index.html requires the compiled bundle. Do not deploy the source folder directly.

## Data and compatibility

Guest mode keeps profiles and up to 100 QR records in plain text on this browser under payProfile.manual.v1. Use a trusted device. Guest data stays separate until you choose Import guest data and confirm the destination. Guest copies remain on the device.

Google sign-in uses a per-tab session. The production origin is https://pay-profile.vercel.app. Online changes sync automatically with the signed-in user's Firestore document at wallets/{uid}. Only Google-authenticated owners can access their own document. Up to 100 profiles and 100 QR entries sync, including bank identifiers, static QR details, amounts and remarks. Never enter PINs, passwords or OTPs. Offline cloud saves require a manual retry. The theme is per device.

For your own deployment, replace the public Firebase web configuration in src/Session.jsx, enable Google sign-in, authorize your host in Firebase Authentication and publish firestore.rules to your default Firestore database. Never include service account credentials in the client. Use guest mode for LAN previews.

- Fonepay allows verified manual details or a static QR. NepalPay requires the original static QR. Select the network before importing.
- Dynamic merchant QRs can be inspected but cannot be saved as templates.
- Personal Global IME QR auto-fill depends on the receiving app. Sanima shares account details only.
- Generation and history do not confirm payment. Check the payee, amount and remarks in the payment app.
