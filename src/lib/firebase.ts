import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth, browserLocalPersistence, setPersistence } from 'firebase/auth';
import { getAnalytics, isSupported, logEvent } from 'firebase/analytics';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import { getPerformance } from 'firebase/performance';
import { getMessaging } from 'firebase/messaging';

// The configuration should be provided in .env file
// VITE_FIREBASE_API_KEY=...
// VITE_FIREBASE_AUTH_DOMAIN=...
// VITE_FIREBASE_PROJECT_ID=...
// VITE_FIREBASE_STORAGE_BUCKET=...
// VITE_FIREBASE_MESSAGING_SENDER_ID=...
// VITE_FIREBASE_APP_ID=...
// VITE_FIREBASE_MEASUREMENT_ID=...
// VITE_RECAPTCHA_SITE_KEY=...

const firebaseConfig = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID,
    measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize App Check (ReCAPTCHA Enterprise) - MUST be done as early as possible
// Note: On iOS Safari with ITP, App Check tokens can fail silently.
// We wrap in try-catch to prevent it from blocking auth entirely.
if (import.meta.env.VITE_RECAPTCHA_SITE_KEY) {
    try {
        initializeAppCheck(app, {
            provider: new ReCaptchaEnterpriseProvider(import.meta.env.VITE_RECAPTCHA_SITE_KEY),
            isTokenAutoRefreshEnabled: true
        });
    } catch (err) {
        // App Check failure must NOT block auth — degrade gracefully
        console.warn("[Firebase] App Check initialization failed (non-blocking). iOS/Safari may be blocking ReCAPTCHA:", err);
    }
} else {
    console.warn("[Firebase] App Check NOT initialized: Missing VITE_RECAPTCHA_SITE_KEY in .env");
}

// Initialize Firestore
export const db = getFirestore(app);

// Initialize Auth
export const auth = getAuth(app);

// Set persistent auth state — fire-and-forget, but errors are caught.
// On iOS Safari this may fail due to ITP, which is acceptable (session persistence is used as fallback).
setPersistence(auth, browserLocalPersistence).catch((error) => {
    console.warn("[Firebase] Auth persistence could not be set to LOCAL (may fall back to SESSION on iOS):", error);
});

// Initialize Analytics (optional, checks if supported)
export const analytics = isSupported().then(yes => yes ? getAnalytics(app) : null);

// Initialize Performance
export const performance = typeof window !== 'undefined' ? getPerformance(app) : null;

/**
 * Log a custom application event to Firebase Analytics
 */
export const logAppEvent = async (eventName: string, eventParams?: Record<string, any>) => {
    const analyticsInstance = await analytics;
    if (analyticsInstance) {
        logEvent(analyticsInstance, eventName, eventParams);
    }
};

export const messaging = typeof window !== 'undefined' ? getMessaging(app) : null;

export default app;
