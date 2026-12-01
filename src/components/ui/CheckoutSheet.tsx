import React, { useState } from 'react';
import { Car, Bike, Clock, DollarSign, LogOut, Printer } from 'lucide-react';
import { useParkingData, type RegistroDiaria, type PrecoConfig } from '../../hooks/useParkingData';
import { SegmentedControl } from './SegmentedControl';
import { HapticButton } from './HapticButton';
import { formatEntryTime } from '../../utils/time';
import { BottomDrawer } from './BottomDrawer';
import { clsx } from 'clsx';
import { printerService } from '../../services/PrinterService';
import { useDynamicIsland } from './DynamicIsland';

interface CheckoutSheetProps {
    registro: RegistroDiaria | null;
    onClose: () => void;
}

const calculatePrice = (reg: RegistroDiaria, cfg: PrecoConfig | undefined | null): number => {
    const isCar = reg.veiculoTipo === 2;
    const isBike = reg.veiculoTipo === 3;
    const period = reg.entryPeriod; // 1=Manhã, 2=Tarde, 3=Noite

    if (!cfg) return 0;

    if (isCar) return period === 3 ? cfg.carroNoturno : cfg.carroDiurno;
    if (isBike) return period === 3 ? (cfg.bicicletaNoturno || cfg.bicicletaDiurno || 0) : (cfg.bicicletaDiurno || 0);
    return period === 3 ? cfg.motoNoturno : cfg.motoDiurno;
};

export const CheckoutSheet: React.FC<CheckoutSheetProps> = ({ registro, onClose }) => {
    const { checkoutRegistration, usePrecoConfig } = useParkingData();
    const { data: config } = usePrecoConfig();
    const [metodoPagamento, setMetodoPagamento] = React.useState<number | string>(1);
    const { showIsland } = useDynamicIsland();
    const [isPrinting, setIsPrinting] = useState(false);
    
    // Maintain a local copy of the registration to allow animation to finish
    // when the parent clears the "registro" prop
    const [displayRegistro, setDisplayRegistro] = React.useState<RegistroDiaria | null>(registro);

    React.useEffect(() => {
        if (registro) {
            setDisplayRegistro(registro);
        }
    }, [registro]);

    // Track pending time for UI feedback
    const [pendingTime, setPendingTime] = React.useState(0);
    React.useEffect(() => {
        let timer: number;
        if (checkoutRegistration.isPending) {
            timer = window.setInterval(() => {
                setPendingTime(prev => prev + 1);
            }, 1000);
        } else {
            setPendingTime(0);
        }
        return () => clearInterval(timer);
    }, [checkoutRegistration.isPending]);

    const isCriticalPending = checkoutRegistration.isPending;
    const isSlowConnection = pendingTime >= 3;
    const isTimeout = checkoutRegistration.error?.message === 'TIMEOUT';

    const isOpen = !!registro;
    const currentReg = registro || displayRegistro;

    if (!currentReg) return null;

    const isCar = currentReg.veiculoTipo === 2;
    const isMensalista = !!currentReg.mensalIstaIdRef;
    // For mensalistas, the charged value is always 0 as they pay monthly.
    const valorCobrado = isMensalista ? 0 : calculatePrice(currentReg, config);

    const paymentMethods = [
        { id: 1, label: 'Dinheiro' },
        { id: 2, label: 'Pix' },
        { id: 3, label: 'C. Crédito' },
        { id: 4, label: 'C. Débito' },
    ];

    const handleCheckout = async () => {
        if (!currentReg.id) return;
        const selectedLabel = paymentMethods.find(m => m.id === (metodoPagamento as unknown as number))?.label || 'Outro';
        
        try {
            await checkoutRegistration.mutateAsync({
                id: currentReg.id,
                saidaTimestamp: Date.now(),
                valorCobrado,
                formaPagamento: currentReg.mensalIstaIdRef ? 5 : (metodoPagamento as unknown as number),
                metodoPagamento: currentReg.mensalIstaIdRef ? 'Isento' : selectedLabel
            });
            onClose();
        } catch (err: any) {
            console.error("Manual Checkout failed:", err);
            // Error UI is handled by checkoutRegistration.error
        }
    };

    const handleReprint = async () => {
        setIsPrinting(true);
        try {
            if (!printerService.isConnected) {
                await printerService.connect();
            }
            const typeStr = currentReg.veiculoTipo === 2 ? 'CARRO' : (currentReg.veiculoTipo === 3 ? 'BIKE' : 'MOTO');
            const caps = currentReg.capacetes?.length ? currentReg.capacetes : (currentReg.capacete ? [currentReg.capacete] : []);
            let extra = isMensalista ? "MENSALISTA" : "DIARISTA";
            if (caps.length > 0) {
                extra += ` - GANCHO(S): ${caps.join(', ')}`;
            }
            
            await printerService.printTicket(currentReg.placa, typeStr, 'ENTRADA', extra);
            showIsland('success', 'Impresso', 'Ticket reimpresso com sucesso');
        } catch (err: any) {
            console.error(err);
            showIsland('error', 'Erro de Impressão', err.message || 'Falha ao conectar ou imprimir');
        } finally {
            setIsPrinting(false);
        }
    };

    return (
        <BottomDrawer
            open={isOpen}
            onOpenChange={(open) => {
                // Prevent closing during a critical transaction
                if (!open && isCriticalPending) return;
                if (!open) onClose();
            }}
            title="Finalizar Estadia"
        >
            <div className="space-y-6">
                {/* Vehicle Banner */}
                <div className="flex flex-col items-center gap-2 py-6 rounded-[2rem] bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/10 relative overflow-hidden">
                    <div className="absolute top-2 right-3 opacity-5">
                        {isCar ? <Car size={80} /> : <Bike size={80} />}
                    </div>
                    <p className="text-4xl font-black tracking-widest z-10">{currentReg.placa}</p>
                    <div className="flex items-center gap-2 z-10">
                        {currentReg.veiculoTipo === 2 ? <Car size={16} className="text-apple-blue" /> : <Bike size={16} className="text-orange-500" />}
                        <span className="font-bold text-xs uppercase text-apple-blue">{currentReg.veiculoTipo === 2 ? 'Carro' : (currentReg.veiculoTipo === 3 ? 'Bike' : 'Moto')}</span>
                        {isMensalista && (
                            <span className="text-[10px] font-black bg-purple-500/10 text-purple-500 px-2 py-0.5 rounded-full ml-1">MENSALISTA</span>
                        )}
                    </div>
                </div>

                {/* Info Grid */}
                <div className="grid grid-cols-2 gap-3">
                    <div className="p-4 rounded-2xl bg-black/5 dark:bg-white/5 space-y-1">
                        <div className="flex items-center gap-2 text-apple-gray mb-1">
                            <Clock size={12} />
                            <span className="text-[10px] font-bold uppercase tracking-wider">Entrada</span>
                        </div>
                        <p className="font-bold text-base">{formatEntryTime(currentReg.entradaTimestamp)}</p>
                    </div>
                    <div className="p-4 rounded-2xl bg-black/5 dark:bg-white/5 space-y-1">
                        <div className="flex items-center gap-2 text-apple-gray mb-1">
                            <DollarSign size={12} />
                            <span className="text-[10px] font-bold uppercase tracking-wider">Valor</span>
                        </div>
                        <p className="font-bold text-lg text-apple-blue">
                            {isMensalista ? 'ISENTO' : `R$ ${valorCobrado.toFixed(2)}`}
                        </p>
                    </div>
                </div>

                {/* Helmet Alert */}
                {(() => {
                    const caps = currentReg.capacetes?.length ? currentReg.capacetes : (currentReg.capacete ? [currentReg.capacete] : []);
                    if (caps.length === 0) return null;

                    return (
                        <div className="relative overflow-hidden p-6 rounded-[2.5rem] bg-orange-500/10 border border-orange-500/20 shadow-lg shadow-orange-500/5 group">
                            {/* Decorative background element */}
                            <div className="absolute -top-10 -right-10 w-32 h-32 bg-orange-500/10 rounded-full blur-3xl group-hover:bg-orange-500/20 transition-colors duration-500" />
                            
                            <div className="flex items-center gap-6 relative z-10">
                                <div className="w-16 h-16 rounded-[1.25rem] bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center text-white shadow-xl shadow-orange-500/40 transform -rotate-3 group-hover:rotate-0 transition-transform duration-500">
                                    <Bike size={32} strokeWidth={2.5} />
                                </div>
                                <div className="flex-1">
                                    <div className="flex items-center gap-2 mb-1">
                                        <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse" />
                                        <h4 className="font-black text-orange-600 dark:text-orange-400 text-xs uppercase tracking-[0.2em]">Retirada Pendente</h4>
                                    </div>
                                    <h3 className="text-2xl font-black text-zinc-800 dark:text-white items-baseline flex gap-2">
                                        {caps.length > 1 ? 'Ganchos' : 'Gancho'}{' '}
                                        <span className="text-3xl text-orange-500 tabular-nums">
                                            {caps.map(c => `#${c.toString().padStart(2, '0')}`).join(', ')}
                                        </span>
                                    </h3>
                                    <p className="text-[10px] font-bold text-orange-500/60 uppercase tracking-widest mt-1">
                                        Entregar {caps.length > 1 ? 'capacetes' : 'capacete'} ao cliente
                                    </p>
                                </div>
                            </div>
                        </div>
                    );
                })()}

                {/* Payment Method */}
                {!isMensalista && (
                    <div className="space-y-2">
                        <h4 className="text-[10px] font-black text-apple-gray uppercase tracking-widest px-1">Método de Pagamento</h4>
                        <SegmentedControl
                            value={metodoPagamento}
                            onChange={setMetodoPagamento}
                            options={paymentMethods.map(m => ({ label: m.label, value: m.id }))}
                            className="h-14"
                        />
                    </div>
                )}

                {/* Info Note */}
                <div className="p-3 bg-apple-blue/10 border border-apple-blue/20 rounded-2xl">
                    <p className="text-xs text-apple-gray text-center leading-relaxed font-medium">
                        {isMensalista
                            ? 'Veículo mensalista. Registro finalizado sem cobrança adicional.'
                            : `Período ${currentReg.entryPeriod === 3 ? 'NOTURNO' : 'DIURNO'} — valor conforme tabela vigente.`}
                    </p>
                </div>

                {/* Error Logic for Checkout */}
                {isTimeout && (
                    <div className="flex items-center gap-3 p-4 bg-red-500/10 border border-red-500/20 rounded-2xl animate-in fade-in slide-in-from-top-2">
                        <div className="w-10 h-10 rounded-full bg-red-500/20 flex items-center justify-center text-red-500 shrink-0">
                            <Clock size={20} />
                        </div>
                        <div>
                            <p className="text-xs font-black text-red-600 dark:text-red-400 uppercase tracking-widest">Tempo Esgotado</p>
                            <p className="text-[10px] font-bold text-red-500/70">A conexão com o servidor falhou. Verifique sua internet.</p>
                        </div>
                    </div>
                )}

                {/* CTA */}
                <HapticButton
                    onClick={handleCheckout}
                    disabled={isCriticalPending || (valorCobrado === 0 && !isMensalista)}
                    className={clsx(
                        "w-full h-16 shadow-xl flex gap-2 text-lg transition-all duration-300",
                        isSlowConnection ? "bg-orange-500 shadow-orange-500/20" : 
                        isTimeout ? "bg-zinc-800 text-white" : "bg-apple-blue shadow-apple-blue/20"
                    )}
                >
                    {isCriticalPending ? (
                        <>
                            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            <span className="animate-pulse">
                                {isSlowConnection ? 'Aguardando Servidor...' : 'Finalizando...'}
                            </span>
                        </>
                    ) : isTimeout ? (
                        'Tentar Novamente'
                    ) : (
                        valorCobrado === 0 && !isMensalista ? 'Aguarde preços...' : <><LogOut size={20} /> Finalizar Registro</>
                    )}
                </HapticButton>
                
                {!isCriticalPending && !isTimeout && (
                    <HapticButton
                        onClick={handleReprint}
                        disabled={isPrinting}
                        className="w-full h-12 bg-[var(--apple-card-bg)] border border-black/5 dark:border-white/10 rounded-2xl flex items-center justify-center gap-2 text-apple-gray font-bold uppercase tracking-wider text-[10px] active:scale-95 transition-all"
                    >
                        {isPrinting ? (
                            <><div className="w-3 h-3 border-2 border-apple-gray/30 border-t-apple-gray rounded-full animate-spin" /> Conectando...</>
                        ) : (
                            <><Printer size={16} /> Reimprimir Ticket (Via Bluetooth)</>
                        )}
                    </HapticButton>
                )}

                {isCriticalPending && (
                    <p className="text-center text-[10px] font-black text-apple-gray uppercase tracking-widest animate-pulse">
                        Não feche o aplicativo agora
                    </p>
                )}
            </div>
        </BottomDrawer>
    );
};
