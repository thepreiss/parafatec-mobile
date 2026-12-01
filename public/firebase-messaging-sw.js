importScripts('https://www.gstatic.com/firebasejs/10.8.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.8.0/firebase-messaging-compat.js');

const firebaseConfig = {
    apiKey: "YOUR_API_KEY",
    authDomain: "demo-smartparking.firebaseapp.com",
    projectId: "YOUR_API_KEY",
    storageBucket: "YOUR_API_KEY",
    messagingSenderId: "YOUR_API_KEY",
    appId: "YOUR_API_KEY",
    measurementId: "YOUR_API_KEY"
};

firebase.initializeApp(firebaseConfig);
const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
    console.log('[firebase-messaging-sw.js] Background message:', payload);
    const notificationTitle = payload.notification.title;
    const notificationOptions = {
        body: payload.notification.body,
        icon: payload.webpush?.notification?.icon || '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        data: { url: payload.fcmOptions?.link || payload.webpush?.fcmOptions?.link || '/' }
    };
    self.registration.showNotification(notificationTitle, notificationOptions);
});

// Abre ou foca a aba do app ao clicar na notificação
self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const targetUrl = event.notification.data?.url || '/';
    event.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
            for (const client of clientList) {
                if (client.url.includes(self.location.origin) && 'focus' in client) {
                    return client.focus();
                }
            }
            if (clients.openWindow) return clients.openWindow(targetUrl);
        })
    );
});
