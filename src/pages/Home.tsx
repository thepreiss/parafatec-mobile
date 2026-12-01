import React, { useState } from 'react';
import { GlassCard } from '../components/ui/GlassCard';
import { Skeleton } from '../components/ui/Skeleton';
import { VisitanteEntryDrawer } from '../components/ui/VisitanteEntryDrawer';
import { CheckoutSheet } from '../components/ui/CheckoutSheet';
import { useParkingData, type RegistroDiaria } from '../hooks/useParkingData';
import { Car, Bike, History, Clock, ChevronRight, Users, HardHat, Megaphone } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { clsx } from 'clsx';
import { formatEntryTime } from '../utils/time';

const VehicleCard: React.FC<{ 
    registro: RegistroDiaria, 
    onClick: () => void,
    mensalistas?: any[] 
}> = ({ registro, onClick, mensalistas }) => {
    const isMensalista = !!registro.mensalIstaIdRef;
    
    const mensalistaInfo = React.useMemo(() => {
        if (!isMensalista || !mensalistas) return null;
        return mensalistas.find(m => m.id === registro.mensalIstaIdRef);
    }, [isMensalista, mensalistas, registro.mensalIstaIdRef]);

    return (
        <button 
            onClick={(e) => {
                e.stopPropagation();
                if (document.activeElement instanceof HTMLElement) {
                    document.activeElement.blur();
                }
                onClick();
            }}
            className={clsx(
                "w-full flex items-center justify-between p-4 mb-3 text-left transition-all active:scale-[0.98]",
                "bg-white dark:bg-[#1C1C1E] rounded-3xl border border-black/[0.03] dark:border-white/[0.05] shadow-sm",
                "focus:ring-2 focus:ring-apple-blue/50 outline-none"
            )}
        >
            <div className="flex items-center gap-4">
                <div className={clsx(
                    "w-12 h-12 rounded-2xl flex items-center justify-center transition-colors",
                    isMensalista
                        ? "bg-purple-500/10 text-purple-600 dark:text-purple-400"
                        : registro.veiculoTipo === 2 
                            ? "bg-apple-blue/10 text-apple-blue" 
                            : registro.veiculoTipo === 1
                                ? "bg-orange-500/10 text-orange-600 dark:text-orange-400"
                                : "bg-green-500/10 text-green-600 dark:text-green-400"
                )}>
                    {registro.veiculoTipo === 2 ? <Car size={24} /> : <Bike size={24} />}
                </div>
                <div>
                    <div className="flex flex-col">
                        <div className="flex items-center gap-2">
                            <p className="font-black text-lg tracking-tight text-apple-text">{registro.placa}</p>
                            {!mensalistaInfo && (
                                <span className={clsx(
                                    "text-[8px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-md leading-none",
                                    "bg-apple-blue/10 text-apple-blue border border-apple-blue/10"
                                )}>
                                    Diarista
                                </span>
                            )}
                        </div>
                        {mensalistaInfo && (
                            <p className="text-[10px] font-bold text-purple-600 dark:text-purple-400 uppercase tracking-widest -mt-0.5">
                                {mensalistaInfo.nome}
                            </p>
                        )}
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-apple-gray font-bold mt-1">
                        <Clock size={12} className="opacity-70" />
                        <span>Entrou às {formatEntryTime(registro.entradaTimestamp)}</span>
                        {(() => {
                            const caps = registro.capacetes?.length ? registro.capacetes : (registro.capacete ? [registro.capacete] : []);
                            if (registro.veiculoTipo !== 1 || caps.length === 0) return null;

                            return (
                                <>
                                    <span className="mx-1 opacity-20">•</span>
                                    <div className="flex items-center gap-1.5 px-2 py-1 bg-orange-500/10 dark:bg-orange-500/20 text-orange-600 dark:text-orange-400 rounded-full border border-orange-500/10">
                                        <div className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-pulse" />
                                        <span className="text-[10px] font-black tracking-tight uppercase">
                                            {caps.length > 1 ? 'Ganchos' : 'Gancho'} {caps.map(c => `#${c.toString().padStart(2, '0')}`).join(', ')}
                                        </span>
                                    </div>
                                </>
                            );
                        })()}
                    </div>
                </div>
            </div>
            <div className="w-8 h-8 rounded-full bg-apple-bg dark:bg-apple-light-gray flex items-center justify-center text-apple-gray">
                <ChevronRight size={18} />
            </div>
        </button>
    );
};

const Home: React.FC = () => {
    const navigate = useNavigate();
    const { useActiveRegistrations, useMensalistas } = useParkingData();
    const { data: activeRegs, isLoading } = useActiveRegistrations();
    const { data: mensalistas } = useMensalistas();

    const [entryOpen, setEntryOpen] = useState(false);
    const [selectedReg, setSelectedReg] = useState<RegistroDiaria | null>(null);

    return (
        <div className="flex flex-col h-[100dvh] overflow-hidden px-4 landscape:px-6">
            {/* Header & Functions - Adaptive for space */}
            <div className="shrink-0 pt-4 landscape:pt-2">
                <header className="flex justify-between items-center mb-6 landscape:mb-2">
                    <h1 className="text-3xl font-black tracking-tight landscape:text-xl">Início</h1>
                </header>

                <section className="space-y-2 mb-4 landscape:mb-1">
                    <h2 className="text-[10px] font-black text-apple-gray uppercase tracking-[0.2em] pl-1">Ações rápidas</h2>
                    <div className="flex flex-row overflow-x-auto gap-3 pb-2 scrollbar-hide snap-x">
                        <GlassCard
                            onClick={() => setEntryOpen(true)}
                            className="flex-none w-[160px] flex flex-row items-center justify-center py-4 gap-3 border-apple-blue/20 cursor-pointer tap-feedback snap-start"
                        >
                            <div className="w-10 h-10 rounded-full bg-apple-blue/10 flex items-center justify-center text-apple-blue shadow-inner shrink-0">
                                <Car size={24} />
                            </div>
                            <span className="font-bold text-[11px] uppercase tracking-wider text-left leading-tight">
                                NOVO<br />CHECK-IN
                            </span>
                        </GlassCard>
                        <GlassCard
                            onClick={() => navigate('/mensalistas')}
                            className="flex-none w-[160px] flex flex-row items-center justify-center py-4 gap-3 border-purple-500/20 cursor-pointer tap-feedback snap-start"
                        >
                            <div className="w-10 h-10 rounded-full bg-purple-500/10 flex items-center justify-center text-purple-500 shadow-inner shrink-0">
                                <Users size={24} />
                            </div>
                            <span className="font-bold text-[11px] uppercase tracking-wider text-left leading-tight">
                                LISTA<br />MENSAL
                            </span>
                        </GlassCard>
                        <GlassCard
                            onClick={() => navigate('/capacetes')}
                            className="flex-none w-[160px] flex flex-row items-center justify-center py-4 gap-3 border-orange-500/20 cursor-pointer tap-feedback snap-start"
                        >
                            <div className="w-10 h-10 rounded-full bg-orange-500/10 flex items-center justify-center text-orange-500 shadow-inner shrink-0">
                                <HardHat size={24} />
                            </div>
                            <span className="font-bold text-[11px] uppercase tracking-wider text-left leading-tight">
                                GESTÃO<br />CAPACETES
                            </span>
                        </GlassCard>
                        <GlassCard
                            onClick={() => navigate('/avisos')}
                            className="flex-none w-[160px] flex flex-row items-center justify-center py-4 gap-3 border-green-500/20 cursor-pointer tap-feedback snap-start"
                        >
                            <div className="w-10 h-10 rounded-full bg-green-500/10 flex items-center justify-center text-green-500 shadow-inner shrink-0">
                                <Megaphone size={24} />
                            </div>
                            <span className="font-bold text-[11px] uppercase tracking-wider text-left leading-tight">
                                MURAL<br />AVISOS
                            </span>
                        </GlassCard>
                    </div>
                </section>
            </div>

            {/* Vehicle List Area - Localized Scroll */}
            <section className="flex-1 flex flex-col min-h-0">
                <div className="flex items-center justify-between mb-2 shrink-0 px-1">
                    <h2 className="text-xl font-bold tracking-tight text-apple-gray uppercase text-[10px] tracking-[0.2em]">Veículos no Pátio</h2>
                    <div className="bg-apple-blue px-3 py-1 rounded-full shadow-lg shadow-apple-blue/20">
                        <span className="text-white text-[10px] font-black tracking-tighter">{activeRegs?.length || 0} ATIVOS</span>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto scrollbar-hide pb-40">
                    {isLoading ? (
                        <div className="space-y-4">
                            {[1, 2, 3].map(i => (
                                <GlassCard key={i} className="flex items-center gap-3 p-4">
                                    <Skeleton className="w-10 h-10 rounded-full" />
                                    <div className="space-y-2 flex-1">
                                        <Skeleton className="h-4 w-1/3" />
                                        <Skeleton className="h-2 w-1/4" />
                                    </div>
                                </GlassCard>
                            ))}
                        </div>
                    ) : activeRegs?.length === 0 ? (
                        <GlassCard className="py-12 text-center space-y-2">
                            <div className="w-16 h-16 bg-[var(--apple-bg)] rounded-full mx-auto flex items-center justify-center text-apple-lightGray">
                                <History size={32} />
                            </div>
                            <p className="text-sm font-medium text-apple-gray">Pátio vazio no momento</p>
                        </GlassCard>
                    ) : (
                        <div className="pb-20">
                            {activeRegs?.map((reg) => (
                                <VehicleCard
                                    key={reg.id}
                                    registro={reg}
                                    mensalistas={mensalistas}
                                    onClick={() => setSelectedReg(reg)}
                                />
                            ))}
                        </div>
                    )}
                </div>
            </section>

            {/* Drawers */}
            <VisitanteEntryDrawer
                open={entryOpen}
                onOpenChange={setEntryOpen}
            />

            <CheckoutSheet
                registro={selectedReg}
                onClose={() => setSelectedReg(null)}
            />
        </div>
    );
};

export default Home;
