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

Profiles and up to 100 history entries use the existing payProfile.manual.v1 localStorage key. They stay in plain text in the browser. Use a trusted device. Changing protocol, hostname, port, browser or device gives a separate store. No account sync is included.

- Fonepay allows verified manual details or a static QR. NepalPay requires the original static QR. Select the network before importing.
- Dynamic merchant QRs can be inspected but cannot be saved as templates.
- Personal Global IME QR auto-fill depends on the receiving app. Sanima shares account details only.
- Generation and history do not confirm payment. Check the payee, amount and remarks in the payment app.
