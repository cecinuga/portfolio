/**
 * Firebase Analytics wiring (frontend-only: no backend, no auth).
 *
 * Config values come from `VITE_FIREBASE_*` env vars (see `.env.example`),
 * so the project identifiers stay out of the repo. They are still inlined
 * into the bundle at build time — Vite has no runtime env — but that is
 * fine: these are public web app identifiers (they identify the project,
 * they do not authorize anything). `measurementId` is what links this app
 * to its GA4 property; without it `getAnalytics` silently collects nothing.
 *
 * The SDK is a chunk of its own that downloads once the page has settled, and
 * never in a build without the env vars. Events logged before that wait for it.
 */
import type { Analytics } from 'firebase/analytics'

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
}

/** A build without the env vars (fresh clone, no `.env`) simply runs untracked. */
const configured = Boolean(firebaseConfig.apiKey && firebaseConfig.measurementId)

type FirebaseAnalytics = typeof import('firebase/analytics')
type Tracker = { sdk: FirebaseAnalytics; analytics: Analytics }

/** Resolves when the page has loaded and the browser has nothing better to do. */
const pageSettled = () =>
  new Promise<void>((resolve) => {
    const whenIdle = () =>
      'requestIdleCallback' in window
        ? requestIdleCallback(() => resolve(), { timeout: 3000 })
        : setTimeout(resolve, 800)
    if (document.readyState === 'complete') whenIdle()
    else window.addEventListener('load', whenIdle, { once: true })
  })

/**
 * Analytics needs browser APIs (cookies, IndexedDB) that aren't always
 * available (privacy modes, older browsers, SSR). Resolves to `null` when
 * unsupported so callers can no-op instead of throwing.
 */
async function startTracker(): Promise<Tracker | null> {
  await pageSettled()
  const [{ initializeApp }, sdk] = await Promise.all([
    import('firebase/app'),
    import('firebase/analytics'),
  ])
  if (!(await sdk.isSupported())) return null
  return { sdk, analytics: sdk.getAnalytics(initializeApp(firebaseConfig)) }
}

const tracker: Promise<Tracker | null> = configured
  ? startTracker().catch(() => null)
  : Promise.resolve(null)

/** Logs a GA4 event. Fire-and-forget; safe to call before analytics resolves. */
export function trackEvent(name: string, params?: Record<string, unknown>): void {
  tracker.then((ready) => ready?.sdk.logEvent(ready.analytics, name, params))
}

/**
 * Records a virtual page view for a client-side route change. Firebase
 * only auto-logs the very first load, so SPA navigation needs this on
 * every route change (see `usePageTracking`).
 */
export function trackPageView(path: string, title?: string): void {
  // Read now: by the time the SDK is there, the visitor may be elsewhere.
  const view = {
    page_path: path,
    page_title: title ?? document.title,
    page_location: window.location.href,
  }
  tracker.then((ready) => {
    if (!ready) return
    ready.sdk.setCurrentScreen(ready.analytics, path)
    ready.sdk.logEvent(ready.analytics, 'page_view', view)
  })
}
