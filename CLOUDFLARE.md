# Cloudflare: from zero to live

Two independent jobs:

- **A. Cloudflare R2** — where uploaded images live (optional; without it, images stay in the database).
- **B. Cloudflare hosting** — putting the storefront online (Pages or Workers).

Credentials can be added in the **admin** (recommended for buyers) or as environment variables. Never commit `.env`.

---

## A. R2 media storage

### 1. Account

1. Create a Cloudflare account: <https://dash.cloudflare.com/sign-up>.
2. **R2 Object Storage** → **Enable R2**. The free tier covers a small store; Cloudflare may ask for a card to verify the account.
3. Copy the **Account ID** (right-hand sidebar of the dashboard, or the subdomain of the R2 endpoint `https://<account-id>.r2.cloudflarestorage.com`).

### 2. Bucket

1. **R2 → Create bucket** → name it (for example `petpals-media`).
2. Pick the location hint closest to your customers.
3. One bucket per brand is cleanest. A shared bucket is fine if every site gets its own prefix.

### 3. API token

1. **R2 → Manage R2 API Tokens → Create API token**.
2. Permissions: **Object Read & Write**.
3. Scope it to this bucket only.
4. Copy the **Access Key ID** and **Secret Access Key** — the secret is shown once.

### 4. Public URL

Pick one:

- **Quick:** bucket → **Settings → Public access → R2.dev subdomain → Allow**. Copy the `https://pub-<hash>.r2.dev` URL.
- **Recommended:** connect a **custom domain** such as `media.yourdomain.com`. Cloudflare creates the DNS record and certificate automatically. Use that domain as the public domain.

No CORS configuration is needed: images are delivered with plain `<img>` tags and uploads happen server-side.

### 5. Credentials

Use **either** the admin (recommended — no source access) **or** environment variables. Admin credentials win when present; env vars are the fallback.

Environment variables (for builders/deployers):

```env
R2_ACCOUNT_ID=<account id>
R2_BUCKET_NAME=<bucket name>
R2_ACCESS_KEY_ID=<token access key>
R2_SECRET_ACCESS_KEY=<token secret>
R2_PUBLIC_DOMAIN=https://pub-xxxx.r2.dev   # or https://media.yourdomain.com — no trailing slash
R2_PREFIX=petpals                         # folder for this site, unique per store
```

Set the same six in the host's environment (Pages/Workers/Vercel) and on your machine in `.env`, then restart/redeploy.

> Changing the prefix later does not move existing objects: they stay in the bucket under the old prefix and disappear from **Admin → Media**. Keep the prefix stable, or move the objects in the dashboard.

### 6. Turn it on — two ways

**A. In the admin (no source code or server access needed)** — recommended for buyers:

1. **Admin → Settings → Image storage**.
2. Paste **Account ID**, **Bucket**, **Access Key ID**, **Secret Access Key**, **Public domain** and **Prefix**.
3. Click **Save & test credentials**. It verifies the bucket before storing; a bad token is rejected and never replaces a working configuration.
4. Set **Storage** to **Automatic** (R2 when configured) or **Cloudflare R2 only** and save.

Notes:

- The keys are stored in the database and are **never sent to the storefront** — only a masked status (bucket, domain, whether a key exists) is returned to the admin.
- Leaving **Access Key ID** / **Secret Access Key** blank keeps the stored values, so you can change the bucket or domain without re-pasting them.
- **Remove admin credentials** falls back to the server environment variables (if any).
- Admin-stored credentials take precedence over `R2_*` environment variables.

**B. Environment variables (builder/deployer)**:

1. **Admin → Settings → Image storage** → **Automatic** (R2 when configured) or **Cloudflare R2 only**.
2. Upload an image in **Admin → Media**. The row is tagged **R2**.
3. Copy its URL, open it in a private window, and check the headers:

```sh
curl -I https://pub-xxxx.r2.dev/petpals/2026/<id>.webp
```

Expect `200` and `cache-control: public, max-age=31536000, immutable`.

### 7. Deleting images

**Admin → Media** lists database rows and the objects under this project's prefix.

- Deleting an **R2** item sends a signed `DELETE` and removes the object from the bucket.
- Deleting a **DB** item removes only the database row.
- A `404` from R2 counts as already deleted; other errors are shown instead of silently passing.
- Deleting is permanent: any product, section or page still using the URL will break.

### 8. Troubleshooting

| Symptom | Cause / fix |
| --- | --- |
| Upload returns 403/401 | Token scope wrong, or it belongs to another account/bucket. Create a token for this bucket. |
| Upload works but the public URL 404s | Public access is off, or the public domain is wrong / has a trailing slash. |
| "Cloudflare R2 is selected but not configured" | Add credentials in **Admin → Settings → Image storage**, or set the six variables on that deployment. |
| Admin → Media is empty although uploads work | The prefix differs from the prefix the objects were uploaded under. |
| Old images vanished from the library | The prefix was changed. The objects remain in the bucket; restore the old prefix or move them. |
| Image changes do not appear | The object is cached for a year (`immutable`); upload a new file instead of overwriting a key. |

---

## B. Host the storefront on Cloudflare

1. Push the project to GitHub (never commit `.env`, `.data/` or `node_modules/`).
2. **Pages:** Workers & Pages → **Create → Pages** → connect the repo.
   - Build command: `NITRO_PRESET=cloudflare_pages bun run build`
   - Output directory: `dist`
   - Functions → **Compatibility flags**: enable `nodejs_compat` (password hashing needs `node:crypto`).
3. **Workers** (alternative): `bun run build` with the default `cloudflare-module` preset, then `npx wrangler deploy`.
4. Add the environment variables in the project settings: Turso, R2 (if used), Google, WhatsApp, email.
5. **Custom domain:** project → **Custom domains** → add the domain. DNS is automatic when the domain is on Cloudflare.
6. Open `/` and `/admin/login`, sign in with the seeded owner and change the password.

Full hosting details, presets, demo deployments and the first-deploy checklist live in **`DEPLOYMENT.md`**.

---

## Development copy vs shipped copy

- **Builder's development copy (this machine):** `.env` may contain placeholder R2 credentials. It is git-ignored, never committed and never included in a buyer zip.
- **Shipped copy (the buyer's):** only `.env.example` is included, with **no keys**. Media works immediately in database mode (`/api/media/:id`); Cloudflare R2 is optional.
- **Adding R2 later** does not move existing database images: old `/api/media/:id` URLs keep working and new uploads go to R2.
- If those placeholder keys were ever pushed or shared, rotate the R2 token in **R2 → Manage R2 API Tokens** and update the credentials.
