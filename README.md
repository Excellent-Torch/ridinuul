# ridinuul

Handcrafted clothing storefront (React + Vite + Tailwind + Sanity), built as an installable PWA.

## Local development

Create a `.env` file in the project root (see `.env.example`):

```env
VITE_SANITY_PROJECT_ID=rinuy25g
VITE_SANITY_DATASET=production
VITE_PAYHERE_MERCHANT_ID=1228376
```

Then run:

```bash
npm install
npm run dev
```

## PWA / Play Store (TWA) notes

### What is implemented

- `public/manifest.json` is copied to `/manifest.json` by Vite. It defines a standalone app with `id`, `start_url`, `scope`, portrait orientation, 192px and 512px icons, and a separate 512px maskable icon.
- `public/sw.js` is the custom service worker. `src/Main.tsx` registers it at `/sw.js` only in production builds, after the page `load` event, so it does not run under `npm run dev`.
- `index.html` adds matching install metadata: `theme-color`, Apple web-app tags, a 180px Apple touch icon, and an inline script that applies the saved theme before first paint so an installed dark-mode launch does not flash white.
- The app must be served over HTTPS in production (`localhost` is treated as a secure context for testing).

Chrome's install criteria require HTTPS and a manifest containing `name` or `short_name`, 192px and 512px icons, `start_url`, a valid `display` value, and `prefer_related_applications` either absent or `false`. This manifest meets those fields. The service worker provides offline behavior; it is not what makes the app installable in current Chrome.

### Caching behavior

All cache names are prefixed with `VERSION` in `public/sw.js` (currently `ridinuul-v1`). During install the worker precaches `/`, `/index.html`, the manifest, icons, logos, the WhatsApp image, and the hero poster using `cache.addAll()`.

| Request | Strategy | Cache |
| --- | --- | --- |
| Page navigations | Network first; refresh the cached shell on success, fall back to `/index.html` or `/` offline | `*-static` |
| Same-origin `/assets/*` | Cache first | `*-static` |
| Same-origin images, styles, scripts, fonts | Stale-while-revalidate | `*-static` |
| Sanity CDN images (`cdn.sanity.io`) | Cache first; oldest entries trimmed above 120 | `*-images` |
| Sanity API queries (`*.api.sanity.io`) | Network first; cached response as offline fallback | `*-api` |
| Video (`.mp4`, `.webm`, or video requests) | Not intercepted; left to the browser for range requests and streaming | None |

### Updating and testing

- Bump `VERSION` in `public/sw.js` when you change a precached public asset (manifest, icons, logos, hero poster, etc.) or need to invalidate cached responses. The new worker populates fresh caches, and activation deletes caches that do not start with the new `VERSION`. `skipWaiting()` and `clients.claim()` let it take control without a reload prompt.
- Hashed files under `/assets/*` change filename on each build, so normal app-code deploys do not need a version bump. Bump `VERSION` if you need the old cache storage removed immediately.
- Test with `npm run build && npm run preview` or a deployed Cloudflare Pages site. In DevTools, use **Application → Service Workers / Cache Storage / Manifest**; clear site data or use a private window when verifying an update.
- `npm run dev` serves the app without a service worker, so install and offline behavior cannot be tested there.

### Android TWA (Play Store)

No Android project or `public/.well-known/assetlinks.json` is committed yet. To package the site as a Trusted Web Activity:

1. Build the TWA with [Bubblewrap](https://github.com/GoogleChromeLabs/bubblewrap) (`bubblewrap init --manifest=https://ridinuul.com/manifest.json`) or [PWABuilder](https://www.pwabuilder.com/). Choose a permanent Android package name; it must match `package_name` below.
2. Collect SHA-256 fingerprints for every signing certificate that will install the app: the local release key used for testing and, if Play App Signing is enabled, the **app-signing key** certificate from Play Console. Do not use only the upload key; Play re-signs releases with the app-signing key.
3. Create `public/.well-known/assetlinks.json` and redeploy:

   ```json
   [
     {
       "relation": ["delegate_permission/common.handle_all_urls"],
       "target": {
         "namespace": "android_app",
         "package_name": "com.example.ridinuul",
         "sha256_cert_fingerprints": ["AA:BB:CC:..."]
       }
     }
   ]
   ```

   Replace the placeholder package name and fingerprint with your real values. Fingerprints are commonly written as uppercase colon-separated hex.
4. Confirm `https://ridinuul.com/.well-known/assetlinks.json` returns `200` with JSON directly (no redirect or authentication) and verify it with the [Statement List Generator and Tester](https://developers.google.com/digital-asset-links/tools/generator). If verification fails, the TWA opens as a Custom Tab with browser UI instead of full-screen.

References: [Chrome install criteria](https://web.dev/articles/install-criteria), [Chrome TWA quick start](https://developer.chrome.com/docs/android/trusted-web-activity/quick-start), [Digital Asset Links](https://developers.google.com/digital-asset-links/v1/getting-started), and [MDN service worker guide](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers).

## Agent skills

Project-local agent skills live in `.agents/skills/` and are pinned in `skills-lock.json`. OpenCode discovers that directory directly. The skills come from official upstream repositories:

| Skill | Source | Use |
| --- | --- | --- |
| `modern-web-guidance` | `GoogleChrome/modern-web-guidance` | Modern web platform, PWA, accessibility, and UI guidance |
| `sanity-best-practices` | `sanity-io/agent-toolkit` | Sanity schemas, GROQ, images, Studio, and content security |
| `cloudflare` | `cloudflare/skills` | Cloudflare product selection and Pages/Workers architecture |
| `wrangler` | `cloudflare/skills` | Wrangler CLI development and deployment workflows |
| `vercel-react-best-practices` | `vercel-labs/agent-skills` | React performance and refactoring guidance |
| `web-design-guidelines` | `vercel-labs/agent-skills` | Accessibility, UX, and interface review checks |

Upstream licenses: [Cloudflare skills](https://github.com/cloudflare/skills/blob/main/LICENSE) and [GoogleChrome's code](https://github.com/GoogleChrome/modern-web-guidance/blob/main/LICENSE) are Apache-2.0; GoogleChrome's guide content is CC-BY-4.0; [Sanity's toolkit](https://github.com/sanity-io/agent-toolkit/blob/main/LICENSE) and Vercel's skills are MIT.

Restore the locked copies after cloning with `npx skills install`. Update them with `npx skills update -p`, then review and commit the changed files and `skills-lock.json`.
