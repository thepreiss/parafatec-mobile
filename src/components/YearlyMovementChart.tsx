import React from 'react';
import { motion } from 'framer-motion';
import type { MonthlyStats } from '../hooks/useReports';
import { RefreshCw } from 'lucide-react';

interface YearlyMovementChartProps {
    data: MonthlyStats[];
    loading?: boolean;
    onRefresh?: () => void;
}

const months = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];

export const YearlyMovementChart: React.FC<YearlyMovementChartProps> = ({ data, loading, onRefresh }) => {
    // Fill missing months with zero
    const chartData = Array.from({ length: 12 }, (_, i) => {
        const found = data.find(d => d.mes === i);
        return found || { mes: i, total_valor: 0, count_diaristas: 0, diaristas_diurno: 0, diaristas_noturno: 0 };
    });

    const actualMax = Math.max(...chartData.map(d => d.total_valor));
    const maxVal = actualMax > 0 ? actualMax : 100;

    // Diagnostic log to identify if data is arriving but not rendering
    React.useEffect(() => {
        if (data.length > 0) {
            console.log("[Chart Debug] Data received:", data);
            console.log("[Chart Debug] Aggregated Chart Data:", chartData);
            console.log("[Chart Debug] Max Value:", actualMax);
        }
    }, [data, chartData, actualMax]);

    return (
        <div className="bg-[var(--apple-card-bg)] rounded-[32px] p-6 shadow-sm border border-black/5 dark:border-white/5 relative overflow-hidden">
            {loading && (
                <div className="absolute inset-0 bg-white/40 dark:bg-black/40 backdrop-blur-[2px] z-20 flex items-center justify-center">
                    <motion.div
                        animate={{ rotate: 360 }}
                        transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                    >
                        <RefreshCw className="text-apple-blue" size={24} />
                    </motion.div>
                </div>
            )}

            <div className="flex justify-between items-start mb-6">
                <div>
                    <h3 className="text-[10px] font-black tracking-widest text-apple-gray uppercase opacity-60">Movimento Anual</h3>
                    <p className="text-2xl font-black tracking-tighter">
                        R$ {chartData.reduce((acc, curr) => acc + curr.total_valor, 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    {onRefresh && (
                        <button 
                            onClick={onRefresh}
                            disabled={loading}
                            className="p-2 rounded-full bg-apple-gray/5 hover:bg-apple-gray/10 active:scale-90 transition-all text-apple-gray"
                        >
                            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
                        </button>
                    )}
                    <div className="px-3 py-1 bg-apple-blue/10 rounded-full">
                        <span className="text-[10px] font-black text-apple-blue">{new Date().getFullYear()}</span>
                    </div>
                </div>
            </div>

            <div className="flex justify-between items-end min-h-32 h-[20vh] max-h-48 gap-1.5 px-1">
                {chartData.map((d, i) => {
                    const hasData = d.total_valor > 0;
                    // Improved visibility for low volumes: guarantee min 8% if there's any data
                    const heightPercent = hasData 
                        ? (Math.max(d.total_valor / maxVal, 0.08) * 100) 
                        : 2; // Keep 2% for empty months as a subtle guide

                    const isCurrentMonth = new Date().getMonth() === i;
                    
                    return (
                        <div key={i} className="flex-1 h-full flex flex-col items-center justify-end gap-2 group">
                            <div className="relative w-full flex-1 flex items-end">
                                <motion.div
                                    initial={{ height: 0 }}
                                    animate={{ height: `${heightPercent}%` }}
                                    transition={{ duration: 0.8, delay: i * 0.04, ease: [0.165, 0.84, 0.44, 1] }}
                                    className={`w-full rounded-full shadow-sm transition-all duration-300 ${
                                        isCurrentMonth 
                                            ? 'bg-gradient-to-t from-apple-blue to-blue-400 shadow-lg shadow-apple-blue/30 scale-x-110 z-10' 
                                            : hasData
                                                ? 'bg-apple-blue/40 dark:bg-apple-blue/30 group-hover:bg-apple-blue/60 transition-colors'
                                                : 'bg-apple-gray/20 dark:bg-apple-gray/10 group-hover:bg-apple-gray/30 transition-colors'
                                    }`}
                                />
                                {hasData && (
                                    <div className="absolute -top-8 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity bg-white dark:bg-zinc-800 p-1 px-1.5 rounded-lg border border-black/10 shadow-xl pointer-events-none z-10 whitespace-nowrap">
                                        <p className="text-[9px] font-black text-apple-text">R$ {d.total_valor.toFixed(0)}</p>
                                    </div>
                                )}
                            </div>
                            <span className={`text-[9px] font-black tracking-tighter transition-colors ${
                                isCurrentMonth 
                                    ? 'text-apple-blue underline underline-offset-4' 
                                    : hasData 
                                        ? 'text-apple-text opacity-90' 
                                        : 'text-apple-gray opacity-60'
                            }`}>
                                {months[i][0]}
                            </span>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};
