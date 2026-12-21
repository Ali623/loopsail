# Pocket Ledger

From this directory run `node checks.mjs`, then `node start.mjs`. Open http://127.0.0.1:4173 and create a disposable account. Add a purchase, sign out, then create a second account to see a separate ledger. Stop with Ctrl+C.

## Run the two parts independently

Start `node backend/server.mjs` and in a second terminal run `python3 -m http.server 4173 --bind 127.0.0.1 --directory frontend`. Visit the same URL. The client calls the API at http://127.0.0.1:4174. Adjust the API address in client.js and the FRONTEND_ORIGIN and PORT environment variables for a different local setup.

## Limits

Local learning project. Use made-up data only. Restarting clears accounts and expenses. A public deployment needs durable storage, rate limits, secure transport, proper session management and operational review. The loopback server and static UI can be staged separately.
