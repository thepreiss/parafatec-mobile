import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Loader2, Eye } from 'lucide-react';
import { HapticButton } from './ui/HapticButton';

interface ReportCardProps {
    title: string;
    description: string;
    onLoad: () => Promise<any>;
    renderContent: (data: any) => React.ReactNode;
    icon: React.ReactNode;
}

export const ReportCard: React.FC<ReportCardProps> = ({ 
    title, 
    description, 
    onLoad, 
    renderContent,
    icon 
}) => {
    const [loading, setLoading] = useState(false);
    const [data, setData] = useState<any>(null);

    const handleLoad = async () => {
        setLoading(true);
        try {
            const result = await onLoad();
            setData(result);
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="bg-[var(--apple-card-bg)] rounded-[32px] p-5 shadow-sm border border-black/5 dark:border-white/5 overflow-hidden">
            <div className="flex items-center gap-4 mb-4">
                <div className="w-12 h-12 rounded-2xl bg-apple-blue/10 flex items-center justify-center text-apple-blue">
                    {icon}
                </div>
                <div className="flex-1">
                    <h4 className="font-black tracking-tight text-lg leading-tight">{title}</h4>
                    <p className="text-[10px] font-bold text-apple-gray uppercase tracking-wider">{description}</p>
                </div>
                {!data && !loading && (
                    <HapticButton 
                        onClick={handleLoad}
                        className="h-10 px-4 rounded-full bg-apple-blue/10 text-apple-blue border-0 hover:bg-apple-blue/20"
                    >
                        <Eye size={16} className="mr-2" />
                        <span className="text-[10px] font-black uppercase">Visualizar</span>
                    </HapticButton>
                )}
            </div>

            <AnimatePresence mode="wait">
                {loading && (
                    <motion.div 
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        className="py-10 flex flex-col items-center justify-center gap-3"
                    >
                        <Loader2 className="animate-spin text-apple-blue" size={24} />
                        <span className="text-[10px] font-black text-apple-gray uppercase tracking-[0.2em]">Carregando dados...</span>
                    </motion.div>
                )}

                {data && (
                    <motion.div 
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        className="pt-2 border-t border-black/5 dark:border-white/5 mt-4"
                    >
                        {renderContent(data)}
                        
                        <div className="mt-6 flex justify-end">
                            <button 
                                onClick={() => setData(null)}
                                className="text-[10px] font-black text-apple-gray uppercase tracking-widest hover:text-apple-blue transition-colors"
                            >
                                Recolher Relatório
                            </button>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};
