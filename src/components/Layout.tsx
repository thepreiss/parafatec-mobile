import React from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { Home, Settings, QrCode, DollarSign } from 'lucide-react';
import { clsx } from 'clsx';

import { AnimatedPage } from './ui/AnimatedPage';

export const Layout: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();

    const navItems = [
        { icon: Home, label: 'Início', path: '/' },
        { icon: QrCode, label: 'Escanear', path: '/scan' },
        { icon: DollarSign, label: 'Financeiro', path: '/financeiro' },
        { icon: Settings, label: 'Ajustes', path: '/settings' },
    ];

    return (
        <div className="flex flex-col h-full bg-transparent transition-colors duration-500 ios-safe-top">
            {/* Main Content Area */}
            <main className="flex-1 overflow-hidden relative">
                <AnimatedPage className="h-full overflow-hidden pt-0">
                    <Outlet />
                </AnimatedPage>
            </main>

            {/* iOS Style Floating Tab Bar (Dynamic Pill) */}
            <div className="fixed bottom-8 left-0 right-0 z-50 px-6 flex justify-center pointer-events-none">
                <nav className="material-vibrant premium-card px-8 py-3 flex items-center gap-10 shrink-0 pointer-events-auto shadow-2xl">
                    {navItems.map((item) => {
                        const isActive = location.pathname === item.path;
                        return (
                            <button
                                key={item.path}
                                onClick={() => {
                                    if (navigator.vibrate) navigator.vibrate(10);
                                    navigate(item.path);
                                }}
                                className={clsx(
                                    "flex flex-col items-center gap-1 transition-all duration-300 active:scale-90",
                                    isActive ? "text-apple-blue" : "text-apple-gray"
                                )}
                            >
                                <item.icon 
                                    size={24} 
                                    strokeWidth={isActive ? 2.5 : 2} 
                                    className={clsx(
                                        "transition-all duration-500",
                                        isActive && "drop-shadow-[0_0_8px_rgba(0,122,255,0.4)]"
                                    )}
                                />
                                {isActive && (
                                    <div className="w-1 h-1 rounded-full bg-apple-blue mt-0.5" />
                                )}
                            </button>
                        );
                    })}
                </nav>
            </div>
        </div>
    );
};
