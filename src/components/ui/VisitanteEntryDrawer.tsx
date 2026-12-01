import React, { useState } from 'react';
import { BottomDrawer } from './BottomDrawer';
import { HapticButton } from './HapticButton';
import { Car, Bike, Send } from 'lucide-react';
import { useParkingData } from '../../hooks/useParkingData';
import { PremiumInput } from './PremiumInput';
import { SegmentedControl } from './SegmentedControl';
import { validatePlate } from '../../utils/validation';
import { useDynamicIsland } from './DynamicIsland';
import { motion } from 'framer-motion';
import { clsx } from 'clsx';

interface VisitanteEntryDrawerProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export const VisitanteEntryDrawer: React.FC<VisitanteEntryDrawerProps> = ({ open, onOpenChange }) => {
    const [placa, setPlaca] = useState('');
    const [veiculoTipo, setVeiculoTipo] = useState<1 | 2 | 3>(2); // 2=Carro default
    const [capaceteQty, setCapaceteQty] = useState<0 | 1 | 2>(0);
    const [selectedCapacetes, setSelectedCapacetes] = useState<number[]>([]);
    const { addRegistration, useMensalistas, usePrecoConfig, useActiveRegistrations } = useParkingData();
    const { data: precoConfig } = usePrecoConfig();
    const { data: activeRegs } = useActiveRegistrations();
    const { data: mensalistas } = useMensalistas();
    const { showIsland } = useDynamicIsland();
    
    // Plate Recognition Logic
    const identifiedMensalista = React.useMemo(() => {
        if (!placa || placa.length < 7 || !mensalistas) return null;
        const normalized = placa.toUpperCase().trim();
        return mensalistas.find((m: any) => 
            (m.veiculos || []).some((v: any) => v.placa.toUpperCase() === normalized)
        );
    }, [placa, mensalistas]);
    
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

    // Auto-update vehicle type when recognized
    React.useEffect(() => {
        if (identifiedMensalista && placa.length >= 7) {
            const normalized = placa.toUpperCase().trim();
            const vehicle = identifiedMensalista.veiculos.find((v: any) => v.placa.toUpperCase() === normalized);
            if (vehicle) {
                const tipo = vehicle.tipo as 1 | 2 | 3;
                setVeiculoTipo(tipo);
                if (tipo === 1 && selectedCapacetes.length === 0) {
                    setCapaceteQty(1);
                    setSelectedCapacetes(suggestGanchos(1));
                }
            }
        }
    }, [identifiedMensalista, placa, suggestGanchos]);

    // Helper to determine entry period
    const getEntryPeriod = () => {
        const hour = new Date().getHours();
        if (hour >= 6 && hour < 12) return 1; // Manhã
        if (hour >= 12 && hour < 18) return 2; // Tarde
        return 3; // Noite
    };

    const handleSubmit = async () => {
        try {
            await addRegistration.mutateAsync({
                placa: placa.toUpperCase(),
                veiculoTipo,
                entradaTimestamp: Date.now(),
                entryPeriod: getEntryPeriod(),
                status: 0,
                isPago: false,
                mensalIstaIdRef: identifiedMensalista ? identifiedMensalista.id : null,
                capacete: veiculoTipo === 1 && selectedCapacetes.length > 0 ? selectedCapacetes[0] : null,
                capacetes: veiculoTipo === 1 ? selectedCapacetes : []
            });

            showIsland('success', 'Entrada Registrada', `O veículo ${placa.toUpperCase()} entrou no pátio.`);
            setPlaca('');
            onOpenChange(false);
        } catch (err: any) {
            console.error(err);
            if (err.message === 'VEICULO_JA_NO_PATIO') {
                showIsland('error', 'Veículo no Pátio', 'Este veículo já possui uma entrada ativa no sistema.');
            } else {
                showIsland('error', 'Erro no Check-in', 'Não foi possível registrar a entrada. Tente novamente.');
            }
        }
    };

    const isPlateValid = validatePlate(placa);
    const [showError, setShowError] = useState(false);

    const handleConfirm = (e: React.FormEvent) => {
        e.preventDefault();
        if (veiculoTipo !== 3 && !isPlateValid) {
            setShowError(true);
            showIsland('error', 'Placa Inválida', 'Digite uma placa no padrão tradicional ou Mercosul');
            return;
        }
        handleSubmit();
    };

    return (
        <BottomDrawer open={open} onOpenChange={onOpenChange} title="Nova Entrada">
            <form onSubmit={handleConfirm} className="space-y-6 py-2">
                <div className="space-y-6">
                    <div className="space-y-2">
                        <label className="text-[10px] font-bold text-apple-gray uppercase tracking-widest ml-1">Tipo de Veículo</label>
                        <SegmentedControl
                            value={veiculoTipo}
                            onChange={(val) => {
                                setVeiculoTipo(val as 1 | 2);
                                if (val === 1 && selectedCapacetes.length === 0) {
                                    setCapaceteQty(1);
                                    setSelectedCapacetes(suggestGanchos(1));
                                }
                            }}
                            options={[
                                { label: <div className="flex items-center justify-center gap-2"><Car size={16}/><span>Carro</span></div>, value: 2 },
                                { label: <div className="flex items-center justify-center gap-2"><Bike size={16}/><span>Moto</span></div>, value: 1 },
                                { label: <div className="flex items-center justify-center gap-2"><Bike size={16}/><span>Bike</span></div>, value: 3 }
                            ]}
                            className="h-14"
                        />
                    </div>

                    <PremiumInput
                        label={veiculoTipo === 3 ? "Identificador (Opcional)" : "Placa do Veículo"}
                        value={placa}
                        onChange={(e) => {
                            setShowError(false);
                            setPlaca(e.target.value);
                        }}
                        mask={veiculoTipo === 3 ? undefined : "plate"}
                        placeholder={veiculoTipo === 3 ? "Ex: Bicicleta Azul" : "ABC1234"}
                        error={showError}
                        valid={veiculoTipo === 3 || isPlateValid}
                        onShakeEnd={() => setShowError(false)}
                        className="text-xl font-black tracking-widest text-center py-5"
                        required={veiculoTipo !== 3}
                    />

                    {identifiedMensalista && (
                        <motion.div 
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="bg-purple-500/10 border border-purple-500/20 rounded-2xl p-4 flex flex-col items-center gap-1"
                        >
                            <span className="text-[10px] font-black text-purple-500 uppercase tracking-widest">Mensalista Identificado</span>
                            <p className="font-bold text-sm uppercase text-purple-700 dark:text-purple-300">{identifiedMensalista.nome}</p>
                            <span className={clsx(
                                "text-[9px] font-black px-2 py-0.5 rounded-full uppercase",
                                identifiedMensalista.statusPagamento === 0 ? "bg-green-500/20 text-green-600" : "bg-red-500/20 text-red-600"
                            )}>
                                {identifiedMensalista.statusPagamento === 0 ? "Em Dia" : "Pendência Financeira"}
                            </span>
                        </motion.div>
                    )}

                    {veiculoTipo === 1 && (precoConfig?.vagasCapacete || 0) > 0 && (
                        <motion.div 
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            className="space-y-4 pt-2 overflow-hidden"
                        >
                            <div className="space-y-2">
                                <label className="text-[10px] font-bold text-apple-gray uppercase tracking-widest ml-1">Quantidade de Capacetes</label>
                                <SegmentedControl
                                    value={capaceteQty}
                                    onChange={(val) => {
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
                </div>

                <HapticButton
                    type="submit"
                    disabled={addRegistration.isPending || !placa}
                    className="w-full h-16 shadow-xl shadow-apple-blue/20 flex gap-2 text-lg"
                >
                    {addRegistration.isPending ? 'Registrando...' : (
                        <><Send size={20} /> Confirmar Entrada</>
                    )}
                </HapticButton>
            </form>
        </BottomDrawer>
    );
};
