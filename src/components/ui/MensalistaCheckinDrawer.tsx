import React, { useState } from 'react';
import { Car, Bike, Send, CheckCircle2, ChevronRight, XCircle, AlertCircle, Clock } from 'lucide-react';
import { useParkingData, type Mensalista } from '../../hooks/useParkingData';
import { BottomDrawer } from './BottomDrawer';
import { HapticButton } from './HapticButton';
import { clsx } from 'clsx';
import { motion, AnimatePresence } from 'framer-motion';
import { useDynamicIsland } from './DynamicIsland';
import { SegmentedControl } from './SegmentedControl';

interface MensalistaCheckinDrawerProps {
    mensalista: Mensalista | null;
    open: boolean;
    onClose: () => void;
    onSuccess: () => void;
}

export const MensalistaCheckinDrawer: React.FC<MensalistaCheckinDrawerProps> = ({
    mensalista,
    open,
    onClose,
    onSuccess
}) => {
    const { addRegistration, usePrecoConfig, useActiveRegistrations } = useParkingData();
    const { data: precoConfig } = usePrecoConfig();
    const { data: activeRegs } = useActiveRegistrations();
    const { showIsland } = useDynamicIsland();
    
    const [selectedVehicleIdx, setSelectedVehicleIdx] = useState<number | null>(null);
    const [capaceteQty, setCapaceteQty] = useState<0 | 1 | 2>(0);
    const [selectedCapacetes, setSelectedCapacetes] = useState<number[]>([]);
    const [showError, setShowError] = useState(false);
    const [isShaking, setIsShaking] = useState(false);

    // Track pending time for UI feedback
    const [pendingTime, setPendingTime] = React.useState(0);
    React.useEffect(() => {
        let timer: number;
        if (addRegistration.isPending) {
            timer = window.setInterval(() => {
                setPendingTime(prev => prev + 1);
            }, 1000);
        } else {
            setPendingTime(0);
        }
        return () => clearInterval(timer);
    }, [addRegistration.isPending]);

    const isCriticalPending = addRegistration.isPending;
    const isSlowConnection = pendingTime >= 3;
    const isTimeout = addRegistration.error?.message === 'TIMEOUT';

    // Pre-select first vehicle when mensalista changes
    React.useEffect(() => {
        if (mensalista && mensalista.veiculos.length > 0) {
            setSelectedVehicleIdx(0);
        }
    }, [mensalista?.id]);

    const occupiedGanchos = React.useMemo(() => {
        if (!activeRegs) return [];
        return activeRegs
            .filter(r => r.veiculoTipo === 1 && r.capacete)
            .map(r => r.capacete as number);
    }, [activeRegs]);

    const suggestGanchos = React.useCallback((amount: number) => {
        if (amount === 0) return [];
        const total = precoConfig?.vagasCapacete || 0;
        const suggested: number[] = [];
        for (let i = 1; i <= total; i++) {
            if (!occupiedGanchos.includes(i)) {
                suggested.push(i);
                if (suggested.length === amount) break;
            }
        }
        return suggested;
    }, [occupiedGanchos, precoConfig]);

    // Auto-suggest hooks when motorcycle is selected
    React.useEffect(() => {
        if (mensalista && selectedVehicleIdx !== null) {
            const vehicle = mensalista.veiculos[selectedVehicleIdx];
            if (vehicle.tipo === 1) { // Moto
                if (selectedCapacetes.length === 0) {
                    setCapaceteQty(1);
                    setSelectedCapacetes(suggestGanchos(1));
                }
            } else {
                setCapaceteQty(0);
                setSelectedCapacetes([]);
            }
        }
    }, [selectedVehicleIdx, mensalista?.veiculos, suggestGanchos]);

    if (!mensalista) return null;

    const getStatusInfo = () => {
        switch (mensalista.statusPagamento) {
            case 0:
                return { 
                    label: 'Acesso Autorizado', 
                    status: 'Pagamento em Dia',
                    color: 'text-green-500', 
                    bgColor: 'bg-green-500/10',
                    icon: <CheckCircle2 size={28} />, 
                    iconBg: 'bg-green-500/20'
                };
            case 1:
                return { 
                    label: 'Acesso Restrito', 
                    status: 'Pagamento em Atraso',
                    color: 'text-orange-500', 
                    bgColor: 'bg-orange-500/10',
                    icon: <AlertCircle size={28} />, 
                    iconBg: 'bg-orange-500/20'
                };
            case 2:
            default:
                return { 
                    label: 'Acesso Negado', 
                    status: 'Pagamento não Identificado',
                    color: 'text-red-500', 
                    bgColor: 'bg-red-500/10',
                    icon: <XCircle size={28} />, 
                    iconBg: 'bg-red-500/20'
                };
        }
    };

    const statusProps = getStatusInfo();

    const handleConfirm = async () => {
        if (selectedVehicleIdx === null) {
            setShowError(true);
            setIsShaking(true);
            if (navigator.vibrate) navigator.vibrate(200);
            setTimeout(() => setIsShaking(false), 500);
            return;
        }
        
        const vehicle = mensalista.veiculos[selectedVehicleIdx];
        const now = new Date();
        const hour = now.getHours();
        let period = 1; // Manhã
        if (hour >= 12 && hour < 18) period = 2; // Tarde
        if (hour >= 18 || hour < 6) period = 3; // Noite

        try {
            await addRegistration.mutateAsync({
                placa: vehicle.placa,
                veiculoTipo: vehicle.tipo,
                entryPeriod: period,
                entradaTimestamp: Date.now(),
                isPago: false,
                mensalIstaIdRef: mensalista.id,
                capacete: vehicle.tipo === 1 && selectedCapacetes.length > 0 ? selectedCapacetes[0] : null,
                capacetes: vehicle.tipo === 1 ? selectedCapacetes : [],
                status: 0
            });
            onSuccess();
        } catch (err: any) {
            console.error("Checkin failed:", err);
            if (err.message === 'VEICULO_JA_NO_PATIO') {
                showIsland('error', 'Veículo no Pátio', 'Este veículo já possui uma entrada ativa no sistema.');
            } else {
                showIsland('error', 'Erro no Check-in', 'Não foi possível registrar a entrada.');
            }
        }
    };

    const handleSelect = (idx: number) => {
        setSelectedVehicleIdx(idx);
        setShowError(false);
    };

    return (
        <BottomDrawer
            open={open}
            onOpenChange={(isOpen) => {
                // Prevent closing during a critical transaction
                if (!isOpen && isCriticalPending) return;
                if (!isOpen) onClose();
            }}
            title="Check-in Mensalista"
        >
            <div className="space-y-6">
                {/* Profile Header */}
                <div className={clsx(
                    "flex flex-col items-center justify-center p-6 rounded-[32px] border gap-2 transition-colors",
                    mensalista.statusPagamento === 0 ? "bg-green-500/5 border-green-500/10" : 
                    mensalista.statusPagamento === 1 ? "bg-orange-500/5 border-orange-500/10" : "bg-red-500/5 border-red-500/10"
                )}>
                    <div className={clsx("w-14 h-14 rounded-full flex items-center justify-center", statusProps.color, statusProps.iconBg)}>
                        {statusProps.icon}
                    </div>
                    <div className="text-center">
                        <p className={clsx("text-[10px] font-black uppercase tracking-widest", statusProps.color)}>{statusProps.label}</p>
                        <h3 className="text-xl font-black uppercase text-zinc-800 dark:text-white mt-1">{mensalista.nome}</h3>
                        <p className={clsx(
                            "text-[8px] font-black px-2 py-0.5 rounded-full inline-block mt-1 uppercase tracking-wider",
                            statusProps.bgColor, statusProps.color
                        )}>
                            {statusProps.status}
                        </p>
                    </div>
                </div>

                {/* Vehicle Selection */}
                <div className="space-y-4">
                    <div className="flex justify-between items-center px-1">
                        <h4 className="text-[10px] font-black text-apple-gray uppercase tracking-widest">Selecione o Veículo</h4>
                        <AnimatePresence>
                            {showError && (
                                <motion.span 
                                    initial={{ opacity: 0, x: 20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    exit={{ opacity: 0, x: -20 }}
                                    className="text-[9px] font-black text-red-500 uppercase tracking-widest"
                                >
                                    Obrigatório *
                                </motion.span>
                            )}
                        </AnimatePresence>
                    </div>

                    <motion.div 
                        animate={isShaking ? { x: [-5, 5, -5, 5, 0] } : {}}
                        transition={{ duration: 0.4 }}
                        className="space-y-2"
                    >
                        {mensalista.veiculos.map((v, idx) => (
                            <button
                                key={idx}
                                onClick={() => handleSelect(idx)}
                                className={clsx(
                                    "w-full p-4 rounded-2xl flex items-center justify-between border-2 transition-all tap-feedback outline-none",
                                    selectedVehicleIdx === idx 
                                        ? "border-apple-blue bg-apple-blue/5 shadow-sm" 
                                        : showError 
                                            ? "border-red-500/30 bg-red-500/5"
                                            : "border-transparent bg-black/5 dark:bg-white/5"
                                )}
                            >
                                <div className="flex items-center gap-3">
                                    <div className={clsx(
                                        "w-10 h-10 rounded-full flex items-center justify-center",
                                        v.tipo === 2 ? "bg-apple-blue/10 text-apple-blue" : "bg-orange-500/10 text-orange-500"
                                    )}>
                                        {v.tipo === 2 ? <Car size={20} /> : <Bike size={20} />}
                                    </div>
                                    <span className="text-lg font-black tracking-widest uppercase">{v.placa}</span>
                                </div>
                                {selectedVehicleIdx === idx && (
                                    <div className="w-6 h-6 rounded-full bg-apple-blue flex items-center justify-center text-white">
                                        <ChevronRight size={16} />
                                    </div>
                                )}
                            </button>
                        ))}
                    </motion.div>

                    {selectedVehicleIdx !== null && mensalista.veiculos[selectedVehicleIdx].tipo === 1 && (precoConfig?.vagasCapacete || 0) > 0 && (
                        <motion.div 
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            className="space-y-4 pt-2 overflow-hidden"
                        >
                            <div className="space-y-2">
                                <label className="text-[10px] font-bold text-apple-gray uppercase tracking-widest ml-1">Quantidade de Capacetes</label>
                                <SegmentedControl
                                    value={capaceteQty}
                                    onChange={(val: any) => {
                                        const qty = val as 0 | 1 | 2;
                                        setCapaceteQty(qty);
                                        setSelectedCapacetes(suggestGanchos(qty));
                                    }}
                                    options={[
                                        { label: 'Nenhum', value: 0 },
                                        { label: '1 Cap.', value: 1 },
                                        { label: '2 Cap.', value: 2 }
                                    ]}
                                    className="h-12"
                                />
                            </div>

                            {capaceteQty > 0 && (
                                <div className="space-y-3">
                                    {Array.from({ length: capaceteQty }).map((_, idx) => (
                                        <div key={idx} className="space-y-2">
                                            <div className="flex justify-between items-center px-1">
                                                <label className="text-[10px] font-bold text-apple-gray uppercase tracking-widest">Gancho para Capacete {idx + 1}</label>
                                                <span className="text-[8px] font-black bg-apple-blue/10 text-apple-blue px-2 py-0.5 rounded-full uppercase">Obrigatório</span>
                                            </div>
                                            <div className="grid grid-cols-4 gap-2">
                                                {Array.from({ length: precoConfig?.vagasCapacete || 0 }, (_, i) => i + 1).map(num => {
                                                    const isOccupiedByOther = occupiedGanchos.includes(num);
                                                    const isSelectedByThis = selectedCapacetes[idx] === num;
                                                    const isSelectedByOtherInSameCheckin = selectedCapacetes.some((n, j) => j !== idx && n === num);
                                                    
                                                    const isDisabled = isOccupiedByOther || isSelectedByOtherInSameCheckin;
                                                    
                                                    return (
                                                        <button
                                                            key={num}
                                                            type="button"
                                                            disabled={isDisabled}
                                                            onClick={() => {
                                                                const newCaps = [...selectedCapacetes];
                                                                newCaps[idx] = num;
                                                                setSelectedCapacetes(newCaps);
                                                            }}
                                                            className={clsx(
                                                                "h-12 rounded-2xl flex items-center justify-center transition-all border",
                                                                isSelectedByThis 
                                                                    ? "bg-apple-blue border-apple-blue text-white shadow-lg shadow-apple-blue/20" 
                                                                    : isDisabled
                                                                        ? "bg-red-500/10 border-red-500/20 text-red-500/50 cursor-not-allowed opacity-50"
                                                                        : "bg-white dark:bg-[#1C1C1E] border-black/[0.03] dark:border-white/[0.05] text-apple-text shadow-sm"
                                                            )}
                                                        >
                                                            <span className="text-xs font-black tracking-tighter">#{num.toString().padStart(2, '0')}</span>
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </motion.div>
                    )}

                    {isTimeout && (
                        <div className="flex items-center gap-3 p-4 bg-red-500/10 border border-red-500/20 rounded-2xl mb-4 animate-in fade-in slide-in-from-top-2">
                            <Clock size={20} className="text-red-500 shrink-0" />
                            <div>
                                <p className="text-xs font-black text-red-600 dark:text-red-400 uppercase tracking-widest">Tempo Esgotado</p>
                                <p className="text-[10px] font-bold text-red-500/70">A conexão com o servidor falhou. Verifique sua internet.</p>
                            </div>
                        </div>
                    )}

                    <div className="pt-2">
                        <HapticButton
                            onClick={handleConfirm}
                            disabled={isCriticalPending}
                            className={clsx(
                                "w-full h-16 shadow-xl text-lg transition-all duration-300",
                                isSlowConnection ? "bg-orange-500 shadow-orange-500/20" : 
                                isTimeout ? "bg-zinc-800 text-white" :
                                showError && !isCriticalPending
                                    ? "bg-red-500 text-white shadow-red-500/20"
                                    : "bg-apple-blue text-white shadow-apple-blue/20"
                            )}
                        >
                            {isCriticalPending ? (
                                <>
                                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                    <span className="animate-pulse">
                                        {isSlowConnection ? 'Aguardando Servidor...' : 'Processando...'}
                                    </span>
                                </>
                            ) : isTimeout ? (
                                'Tentar Novamente'
                            ) : (
                                <><Send size={20} /> Confirmar Entrada</>
                            )}
                        </HapticButton>
                        
                        {isCriticalPending && (
                            <p className="text-center text-[10px] font-black text-apple-gray uppercase tracking-widest animate-pulse mt-4">
                                Não feche o aplicativo agora
                            </p>
                        )}
                        {showError && !isCriticalPending && (
                            <p className="text-center text-[10px] font-black text-red-500 uppercase tracking-widest mt-4">
                                Selecione um veículo para continuar
                            </p>
                        )}
                    </div>
                </div>
            </div>
        </BottomDrawer>
    );
};
