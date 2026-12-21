# Deploying crib.gg

crib.gg runs as one Docker container with a SQLite file on a persistent disk. These steps use **Fly.io** (about
$3–5/month for one small machine plus a 1 GB volume). The same container also runs on Railway, Render or a VPS; only
the setup commands differ.

## 1. One-time setup

```bash
# Install the CLI: https://fly.io/docs/flyctl/install/
fly auth login

# From the repo root. Creates the app from fly.toml without deploying yet.
fly launch --no-deploy --copy-config --name cribgg

# Persistent disk for the database (same region as fly.toml).
fly volumes create cribgg_data --region fra --size 1

# Secret used to sign login cookies.
fly secrets set SESSION_SECRET=$(openssl rand -hex 32)

# Optional: nicer Steam profile names/avatars. Get a key at https://steamcommunity.com/dev/apikey
# fly secrets set STEAM_API_KEY=...
```

If the name `cribgg` is taken on Fly, pick another and change `app` in `fly.toml`.

## 2. Deploy

```bash
fly deploy
```

Check it at `https://cribgg.fly.dev/healthz`. Steam login will only work once the site is on crib.gg, because
`BASE_URL` is set to `https://crib.gg` and Steam sends users back there.

## 3. Point crib.gg at Fly

```bash
fly ips list                 # note the shared IPv4 and the IPv6 address
fly ips allocate-v6          # only if no IPv6 is listed
fly certs add crib.gg
fly certs add www.crib.gg
```

At your domain registrar's DNS settings:

| Type | Name | Value |
| --- | --- | --- |
| A | `@` | the IPv4 from `fly ips list` |
| AAAA | `@` | the IPv6 from `fly ips list` |
| CNAME | `www` | `cribgg.fly.dev` |

Then run `fly certs show crib.gg` until it says the certificate is issued (usually a few minutes after DNS updates).
If your DNS is on Cloudflare, set these records to **DNS only** (grey cloud) until the certificate is issued.

## 4. Updating

Merge to `main`, then run `fly deploy`. Data on the volume is kept.

## Backups

```bash
fly ssh console -C "node -e \"require('better-sqlite3')('/data/cribgg.db').backup('/data/backup.db')\""
fly ssh sftp get /data/backup.db ./cribgg-backup.db
```
