import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { logAppEvent } from '../lib/firebase';

/**
 * AnalyticsProvider automatically tracks page views on every route change.
 * It also sets up a global error listener to track front-end exceptions.
 */
export const AnalyticsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const location = useLocation();

    useEffect(() => {
        // Log page view when location changes with enhanced metadata
        const pagePath = location.pathname + location.search;
        
        const getDeviceMetadata = () => {
            const ua = navigator.userAgent;
            const isPWA = window.matchMedia('(display-mode: standalone)').matches;
            
            return {
                platform: ua.includes('iPhone') ? 'iOS' : ua.includes('Android') ? 'Android' : 'Desktop',
                screen_width: window.screen.width,
                screen_height: window.screen.height,
                is_pwa: isPWA,
                user_agent: ua.substring(0, 100) // Truncated for limit safe
            };
        };

        const getNetworkMetadata = () => {
            // @ts-ignore - experimental API support
            const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
            if (!conn) return { effective_type: 'unknown' };
            
            return {
                effective_type: conn.effectiveType, // '4g', '3g', etc.
                downlink: conn.downlink, // Mbps
                save_data: conn.saveData
            };
        };

        logAppEvent('page_view', {
            page_path: pagePath,
            page_title: document.title || 'ParaFatec',
            ...getDeviceMetadata(),
            ...getNetworkMetadata()
        });
    }, [location]);

    useEffect(() => {
        // Performance Monitoring: Core Web Vitals
        const logPerformanceMetrics = () => {
            if ('performance' in window && 'getEntriesByType' in performance) {
                // Paint Metrics
                const paints = performance.getEntriesByType('paint');
                paints.forEach(paint => {
                    logAppEvent('performance_metric', {
                        metric_name: paint.name, // first-paint, first-contentful-paint
                        value: Math.round(paint.startTime)
                    });
                });

                // Largest Contentful Paint (LCP) - if supported
                new PerformanceObserver((entryList) => {
                    for (const entry of entryList.getEntries()) {
                        logAppEvent('performance_metric', {
                            metric_name: 'LCP',
                            value: Math.round(entry.startTime)
                        });
                    }
                }).observe({ type: 'largest-contentful-paint', buffered: true });
            }
        };

        // Delay performance check to allow page to fully load
        const timer = setTimeout(logPerformanceMetrics, 3000);

        // Global Error Tracking (Crashlytics alternative for Web)
        const handleError = (event: ErrorEvent) => {
            logAppEvent('exception', {
                description: event.message,
                fatal: false,
                stack: event.error?.stack
            });
        };

        const handleRejection = (event: PromiseRejectionEvent) => {
            logAppEvent('exception', {
                description: `Uncaught Promise: ${event.reason}`,
                fatal: false
            });
        };

        // Intercept console.error to catch "silent" bugs
        const originalError = console.error;
        let lastErrorTime = 0;

        console.error = (...args: any[]) => {
            const now = Date.now();
            // Simple throttle: don't log more than one error every 2 seconds to avoid flooding
            if (now - lastErrorTime > 2000) {
                const message = args.map(arg => 
                    typeof arg === 'object' ? JSON.stringify(arg) : String(arg)
                ).join(' ');
                
                logAppEvent('ui_error', {
                    message: message.substring(0, 100), // Trim for safety
                    full_log: message.substring(0, 500)
                });
                lastErrorTime = now;
            }
            originalError.apply(console, args);
        };

        window.addEventListener('error', handleError);
        window.addEventListener('unhandledrejection', handleRejection);

        return () => {
            clearTimeout(timer);
            window.removeEventListener('error', handleError);
            window.removeEventListener('unhandledrejection', handleRejection);
            console.error = originalError;
        };
    }, []);

    return <>{children}</>;
};
