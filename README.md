# crib.gg

A 3D showroom for your Counter-Strike inventory. Sign in with Steam, pick which skins hang on the walls and stand on the
pedestals, style the room, and share `crib.gg/r/<name>` so anyone can walk through it in their browser.

## How it works

| Piece | What it does |
| --- | --- |
| **Steam login** | Steam OpenID 2.0 ("Sign in through Steam"). No API key needed. We never see a password. |
| **Inventory** | Read from Steam's public inventory endpoint (`steamcommunity.com/inventory/<steamid>/730/2`). The user's inventory must be set to **Public**. Results are cached in SQLite for 15 minutes to stay under Steam's rate limits. |
| **Rooms** | One room per user: 9 wall frames + 3 pedestals, a theme (wall colour, accent colour, floor). Stored in SQLite with a snapshot of each displayed item, so viewers never hit Steam. Only items in the owner's last fetched inventory can be saved. |
| **Share links** | `/r/<slug>` is public. The server injects the room's title and Open Graph tags so links preview nicely in Discord, X, etc. |
| **3D** | React Three Fiber (three.js). Skin images come from Steam's CDN, proxied through `/img/<icon>` so WebGL can use them as textures. |

Stack: React 19 + Vite, React Three Fiber, Hono on Node 22, better-sqlite3. One process serves the API and the built site.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:5173. In development, **Try the editor without Steam** signs you in as a demo user with a fake
inventory, and http://localhost:5173/r/demo shows a filled example room. Steam login also works locally, because Steam
accepts `localhost` return URLs.

## Deploy

Step-by-step Fly.io setup and DNS for crib.gg: see [DEPLOY.md](DEPLOY.md). Any other Docker host with a persistent disk works too:

```bash
docker build -t cribgg .
docker run -p 8787:8787 -v cribgg-data:/data \
  -e BASE_URL=https://crib.gg -e SESSION_SECRET=$(openssl rand -hex 32) cribgg
```

See `.env.example` for every setting. `BASE_URL` must be the exact public origin, because Steam redirects back to
`$BASE_URL/auth/steam/callback`.

## Known limits (v1)

- Steam rate-limits the inventory endpoint per server IP. Fine for launch traffic; at scale, switch to a paid inventory
  API or a rotating fetch queue.
- Float values, stickers on weapons and pattern indexes are not shown. They need inspect-link lookups.
- Skins are shown as Steam's 2D artwork on frames and pedestals, not as 3D weapon models.

Not affiliated with Valve. Counter-Strike and Steam are trademarks of Valve Corporation.
