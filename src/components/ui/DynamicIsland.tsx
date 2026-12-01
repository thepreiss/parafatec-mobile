import React, { useState, createContext, useContext } from 'react';
import { createPortal } from 'react-dom';
import { clsx } from 'clsx';
import { CheckCircle2, AlertCircle, Info, Loader2 } from 'lucide-react';

type IslandType = 'success' | 'error' | 'info' | 'loading';

interface IslandState {
    show: boolean;
    type: IslandType;
    message: string;
    subMessage?: string;
}

interface DynamicIslandContextType {
    showIsland: (type: IslandType, message: string, subMessage?: string) => void;
    hideIsland: () => void;
}

const DynamicIslandContext = createContext<DynamicIslandContextType | undefined>(undefined);

export const useDynamicIsland = () => {
    const context = useContext(DynamicIslandContext);
    if (!context) throw new Error('useDynamicIsland must be used within DynamicIslandProvider');
    return context;
};

export const DynamicIslandProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [state, setState] = useState<IslandState>({
        show: false,
        type: 'info',
        message: '',
    });

    const showIsland = (type: IslandType, message: string, subMessage?: string) => {
        setState({ show: true, type, message, subMessage });
        if (type !== 'loading') {
            setTimeout(() => {
                setState(prev => ({ ...prev, show: false }));
            }, 4000);
        }
    };

    const hideIsland = () => setState(prev => ({ ...prev, show: false }));

    const getIcon = () => {
        switch (state.type) {
            case 'success': return <CheckCircle2 className="text-green-500" size={20} />;
            case 'error': return <AlertCircle className="text-red-500" size={20} />;
            case 'loading': return <Loader2 className="text-apple-blue animate-spin" size={20} />;
            default: return <Info className="text-apple-blue" size={20} />;
        }
    };

    const islandMarkup = (
        <div className="fixed top-4 left-0 right-0 z-[10001] flex justify-center pointer-events-none px-6">
            <div 
                className={clsx(
                    "bg-black text-white p-4 rounded-[32px] flex items-center gap-4 transition-all duration-700 ease-[var(--spring-easing)] pointer-events-auto shadow-2xl overflow-hidden",
                    state.show ? "translate-y-0 opacity-100 scale-100 max-w-full" : "-translate-y-16 opacity-0 scale-90 max-w-[120px]"
                )}
                style={{ minHeight: '56px' }}
            >
                <div className="shrink-0">
                    {getIcon()}
                </div>
                
                {state.show && (
                    <div className="flex flex-col min-w-[200px] animate-in fade-in slide-in-from-right-4 duration-500">
                        <p className="text-sm font-black tracking-tight leading-none text-white">{state.message}</p>
                        {state.subMessage && (
                            <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mt-1">
                                {state.subMessage}
                            </p>
                        )}
                    </div>
                )}
            </div>
        </div>
    );

    return (
        <DynamicIslandContext.Provider value={{ showIsland, hideIsland }}>
            {children}
            {createPortal(islandMarkup, document.body)}
        </DynamicIslandContext.Provider>
    );
};
