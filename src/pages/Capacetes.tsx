import { useState, useMemo } from 'react';
import { useParkingData, type RegistroDiaria } from '../hooks/useParkingData';
import { GlassCard } from '../components/ui/GlassCard';
import { HapticButton } from '../components/ui/HapticButton';
import { ArrowLeft, HardHat, Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { BottomDrawer } from '../components/ui/BottomDrawer';
import { useDynamicIsland } from '../components/ui/DynamicIsland';
import { clsx } from 'clsx';
import { updateDoc, doc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../store/AuthContext';
import { formatEntryTime } from '../utils/time';

export default function Capacetes() {
    const navigate = useNavigate();
    const { useActiveRegistrations, usePrecoConfig } = useParkingData();
    const { data: activeRegs } = useActiveRegistrations();
    const { data: precoConfig } = usePrecoConfig();
    const { showIsland } = useDynamicIsland();
    const { isDemo } = useAuth();

    const [selectedHook, setSelectedHook] = useState<number | null>(null);
    const [isAssignDrawerOpen, setIsAssignDrawerOpen] = useState(false);

    const numHooks = precoConfig?.vagasCapacete || 50;
    const hooksArray = Array.from({ length: numHooks }, (_, i) => i + 1);

    // Get all active motorcycles
    const motos = useMemo(() => {
        return activeRegs?.filter(r => r.veiculoTipo === 1 && r.status === 0) || [];
    }, [activeRegs]);

    // Map hooks to their occupying registration
    const occupiedHooks = useMemo(() => {
        const map = new Map<number, RegistroDiaria>();
        motos.forEach(moto => {
            const caps = moto.capacetes?.length ? moto.capacetes : (moto.capacete ? [moto.capacete] : []);
            caps.forEach(c => {
                map.set(c, moto);
            });
        });
        return map;
    }, [motos]);

    const handleHookClick = (hookId: number) => {
        setSelectedHook(hookId);
        setIsAssignDrawerOpen(true);
    };

    const getCollectionName = (base: string) => isDemo ? `${base}_demo` : base;

    const handleAssignHook = async (moto: RegistroDiaria) => {
        if (!selectedHook) return;
        
        try {
            const currentCaps = moto.capacetes?.length ? [...moto.capacetes] : (moto.capacete ? [moto.capacete] : []);
            if (!currentCaps.includes(selectedHook)) {
                currentCaps.push(selectedHook);
            }
            
            const regRef = doc(db, getCollectionName('patio_diarias'), moto.id);
            await updateDoc(regRef, {
                capacetes: currentCaps,
                capacete: currentCaps.length > 0 ? currentCaps[0] : null
            });
            
            showIsland('success', 'Gancho Vinculado', `Placa ${moto.placa} vinculada ao gancho #${selectedHook}`);
            setIsAssignDrawerOpen(false);
        } catch (err) {
            console.error(err);
            showIsland('error', 'Erro', 'Não foi possível vincular o gancho.');
        }
    };

    const handleUnassignHook = async (moto: RegistroDiaria) => {
        if (!selectedHook) return;
        
        try {
            const currentCaps = moto.capacetes?.length ? [...moto.capacetes] : (moto.capacete ? [moto.capacete] : []);
            const newCaps = currentCaps.filter(c => c !== selectedHook);
            
            const regRef = doc(db, getCollectionName('patio_diarias'), moto.id);
            await updateDoc(regRef, {
                capacetes: newCaps,
                capacete: newCaps.length > 0 ? newCaps[0] : null
            });
            
            showIsland('success', 'Gancho Liberado', `Gancho #${selectedHook} foi liberado.`);
            setIsAssignDrawerOpen(false);
        } catch (err) {
            console.error(err);
            showIsland('error', 'Erro', 'Não foi possível liberar o gancho.');
        }
    };

    return (
        <div className="flex flex-col h-[100dvh] overflow-hidden">
            <header className="shrink-0 material-vibrant py-4 px-4 border-b border-black/5 dark:border-white/5 space-y-4">
                <div className="flex items-center gap-4">
                    <button
                        onClick={() => navigate(-1)}
                        className="p-2 rounded-full bg-[var(--apple-card-bg)] text-apple-blue shadow-sm active:scale-90 transition-transform"
                    >
                        <ArrowLeft size={20} />
                    </button>
                    <div>
                        <h1 className="text-2xl font-black tracking-tight">Capacetes</h1>
                        <p className="text-[10px] font-bold text-apple-gray uppercase tracking-widest">
                            {occupiedHooks.size} em uso de {numHooks}
                        </p>
                    </div>
                </div>
            </header>

            <section className="flex-1 overflow-y-auto scrollbar-hide px-4 py-6">
                <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 gap-3 pb-40">
                    {hooksArray.map(hookId => {
                        const occupiedBy = occupiedHooks.get(hookId);
                        const isOccupied = !!occupiedBy;
                        
                        return (
                            <button
                                key={hookId}
                                onClick={() => handleHookClick(hookId)}
                                className={clsx(
                                    "relative flex flex-col items-center justify-center p-3 rounded-[20px] aspect-square transition-all active:scale-95 shadow-sm border",
                                    isOccupied 
                                        ? "bg-orange-500/10 border-orange-500/20 text-orange-600 dark:text-orange-400" 
                                        : "bg-[var(--apple-card-bg)] border-transparent text-apple-gray/50 hover:bg-apple-gray/5"
                                )}
                            >
                                <span className="absolute top-2 left-2 text-[10px] font-black opacity-50">#{hookId}</span>
                                {isOccupied ? (
                                    <>
                                        <HardHat size={28} className="mb-1 text-orange-500" />
                                        <span className="text-[10px] font-black uppercase tracking-tight">{occupiedBy.placa}</span>
                                    </>
                                ) : (
                                    <div className="w-8 h-8 rounded-full bg-apple-gray/5 flex items-center justify-center mb-1">
                                        <Plus size={16} />
                                    </div>
                                )}
                            </button>
                        );
                    })}
                </div>
            </section>

            <BottomDrawer
                open={isAssignDrawerOpen}
                onOpenChange={setIsAssignDrawerOpen}
                title={`Gancho #${selectedHook}`}
            >
                <div className="space-y-4 py-2 pr-1">
                    {(() => {
                        const occupiedBy = selectedHook ? occupiedHooks.get(selectedHook) : null;
                        
                        if (occupiedBy) {
                            return (
                                <div className="space-y-6">
                                    <div className="flex flex-col items-center justify-center p-6 bg-orange-500/10 rounded-[2rem] border border-orange-500/20">
                                        <HardHat size={48} className="text-orange-500 mb-2" />
                                        <p className="text-[10px] font-black uppercase text-orange-600 tracking-widest mb-1">
                                            Ocupado por
                                        </p>
                                        <p className="text-3xl font-black text-orange-600 tracking-tighter">
                                            {occupiedBy.placa}
                                        </p>
                                    </div>
                                    
                                    <HapticButton
                                        onClick={() => handleUnassignHook(occupiedBy)}
                                        className="w-full h-14 bg-apple-bg rounded-2xl flex items-center justify-center text-red-500 border border-red-500/20 shadow-sm font-black uppercase tracking-wider"
                                    >
                                        Liberar Gancho
                                    </HapticButton>
                                </div>
                            );
                        }

                        const availableMotos = motos.filter(m => {
                            const caps = m.capacetes?.length ? m.capacetes : (m.capacete ? [m.capacete] : []);
                            return !caps.includes(selectedHook!);
                        });

                        return (
                            <div className="space-y-3">
                                <p className="text-[10px] font-bold text-apple-gray uppercase tracking-widest ml-1">
                                    Motos no Pátio ({availableMotos.length})
                                </p>
                                
                                {availableMotos.length === 0 ? (
                                    <div className="p-8 text-center text-apple-gray opacity-50">
                                        <HardHat size={32} className="mx-auto mb-2" />
                                        <p className="text-[10px] font-black uppercase tracking-wider">Nenhuma moto sem gancho</p>
                                    </div>
                                ) : (
                                    <div className="max-h-[60vh] overflow-y-auto space-y-2 pb-8 scrollbar-hide">
                                        {availableMotos.map(moto => {
                                            const caps = moto.capacetes?.length ? moto.capacetes : (moto.capacete ? [moto.capacete] : []);
                                            return (
                                                <GlassCard 
                                                    key={moto.id}
                                                    onClick={() => handleAssignHook(moto)}
                                                    className="flex items-center justify-between p-4 tap-feedback cursor-pointer"
                                                >
                                                    <div className="flex items-center gap-4">
                                                        <div className="w-10 h-10 rounded-xl bg-orange-500/10 flex items-center justify-center text-orange-500">
                                                            <HardHat size={20} />
                                                        </div>
                                                        <div>
                                                            <p className="font-black text-apple-text text-base tracking-tight">{moto.placa}</p>
                                                            <p className="text-[10px] text-apple-gray font-bold uppercase">
                                                                Entrou às {formatEntryTime(moto.entradaTimestamp)}
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <div className="flex flex-col items-end">
                                                        {caps.length > 0 && (
                                                            <span className="text-[9px] font-black uppercase tracking-tighter px-2 py-0.5 rounded-full bg-apple-gray/10 text-apple-gray mb-1">
                                                                Tem {caps.length} {caps.length === 1 ? 'gancho' : 'ganchos'}
                                                            </span>
                                                        )}
                                                        <div className="w-8 h-8 rounded-full bg-apple-blue/10 flex items-center justify-center text-apple-blue">
                                                            <Plus size={16} />
                                                        </div>
                                                    </div>
                                                </GlassCard>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        );
                    })()}
                </div>
            </BottomDrawer>
        </div>
    );
}
