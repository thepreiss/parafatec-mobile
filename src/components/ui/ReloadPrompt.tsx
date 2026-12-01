import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { HapticButton } from './HapticButton';
import { RefreshCw, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export const ReloadPrompt: React.FC = () => {
    const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null);

    const {
        offlineReady: [offlineReady, setOfflineReady],
        needRefresh: [needRefresh, setNeedRefresh],
        updateServiceWorker,
    } = useRegisterSW({
        onRegistered(r: ServiceWorkerRegistration | undefined) {
            console.log('SW Registered: ', r);
            if (r) {
                setRegistration(r);
                // Check for updates every minute
                setInterval(() => {
                    r.update();
                    console.log('Checking for SW updates...');
                }, 60 * 1000);
            }
        },
        onRegisterError(error: any) {
            console.error('SW registration error', error);
        },
    });

    const close = () => {
        setOfflineReady(false);
        setNeedRefresh(false);
    };

    const handleUpdate = () => {
        console.log('Attempting SW skipWaiting...');
        
        const onControllerChange = () => {
            console.log('SW Controller change detected, reloading...');
            window.location.reload();
        };
        
        navigator.serviceWorker.addEventListener('controllerchange', onControllerChange, { once: true });

        if (registration?.waiting) {
            console.log('Sending SKIP_WAITING to waiting SW');
            registration.waiting.postMessage({ type: 'SKIP_WAITING' });
        } else {
            console.log('No waiting SW found, using updateServiceWorker(true)');
            updateServiceWorker(true);
            setTimeout(() => window.location.reload(), 2000);
        }
    };

    const content = (
        <AnimatePresence>
            {(offlineReady || needRefresh) && (
                <motion.div
                    initial={{ y: 100, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: 100, opacity: 0 }}
                    className="fixed bottom-28 left-4 right-4 z-[10000] pointer-events-auto"
                >
                    <div className="glass-effect !bg-white/95 dark:!bg-zinc-900/90 p-5 rounded-[32px] shadow-2xl flex items-center justify-between gap-4 border border-black/5 dark:border-white/10">
                        <div className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-2xl bg-apple-blue/10 flex items-center justify-center text-apple-blue shadow-inner">
                                <RefreshCw size={24} className={needRefresh ? 'animate-spin' : ''} />
                            </div>
                            <div className="flex-1">
                                <p className="text-sm font-black text-apple-text tracking-tight">
                                    {offlineReady ? 'App Pronto p/ Uso Offline' : 'Nova Versão Disponível'}
                                </p>
                                <p className="text-[10px] text-apple-gray font-black uppercase tracking-widest mt-0.5">
                                    {offlineReady ? 'Funciona sem internet' : 'Atualize para ver as novidades'}
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            {needRefresh && (
                                <HapticButton
                                    onClick={handleUpdate}
                                    className="px-5 py-2.5 bg-apple-blue !text-white text-[10px] font-black uppercase rounded-full shadow-lg shadow-apple-blue/30"
                                >
                                    Atualizar
                                </HapticButton>
                            )}
                            <button
                                onClick={() => close()}
                                className="p-2 text-apple-gray hover:text-red-500 active:scale-90 transition-all"
                            >
                                <X size={20} />
                            </button>
                        </div>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );

    return createPortal(content, document.body);
};
