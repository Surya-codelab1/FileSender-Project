# FileGram
Send files from one device to another with a QR code or 8-character code. No account.

## Run
    npm install
    npm run dev      # http://localhost:5173 (settings come from .env)

## Production
Build: `npm install --include=dev && npm run build`. Start: `npm start`. Health: `/api/health`.
Set `NODE_ENV=production` and `CLIENT_ORIGIN=https://your-domain` (no trailing slash). Run one instance.
Never commit `.env`.

## Settings
Empty values are optional: TURN_* (relay server), TURNSTILE keys (bot check), VITE_WS_URL (only if the server is on another domain).
If a direct connection is blocked, files are relayed through the server up to RELAY_MAX_MB.

## Tests
    npm test
