import React from 'react';
import { BottomDrawer } from './BottomDrawer';
import { HapticButton } from './HapticButton';
import { Car, Bike, Clock, DollarSign, LogOut } from 'lucide-react';
import { useParkingData, type RegistroDiaria, type PrecoConfig } from '../../hooks/useParkingData';
import { SegmentedControl } from './SegmentedControl';

interface CheckoutDrawerProps {
    registro: RegistroDiaria | null;
    onOpenChange: (open: boolean) => void;
}

export const CheckoutDrawer: React.FC<CheckoutDrawerProps> = ({ registro, onOpenChange }) => {
    const { checkoutRegistration, usePrecoConfig } = useParkingData();
    const { data: config } = usePrecoConfig();

    if (!registro) return null;

    const entrada = new Date(registro.entradaTimestamp);

    // Dynamic Pricing Logic
    const calculatePrice = (reg: RegistroDiaria, cfg: PrecoConfig | undefined | null) => {
        const isCar = reg.veiculoTipo === 2;
        const period = reg.entryPeriod; // 1=Manhã, 2=Tarde, 3=Noite

        if (!cfg) {
            // Fallbacks if config is missing (Match POS/Migration)
            if (isCar) return period === 3 ? 12.0 : 10.0;
            return period === 3 ? 6.0 : 5.0;
        }

        if (isCar) {
            return period === 3 ? cfg.carroNoturno : cfg.carroDiurno;
        } else {
            return period === 3 ? cfg.motoNoturno : cfg.motoDiurno;
        }
    };

    const [metodoPagamento, setMetodoPagamento] = React.useState<string>('Dinheiro');
    const isCar = registro.veiculoTipo === 2;
    // For mensalistas, the charged value is always 0 as they pay monthly.
    const valorCobrado = registro.mensalIstaIdRef ? 0 : calculatePrice(registro, config);

    const handleCheckout = async () => {
        if (!registro.id) return;

        await checkoutRegistration.mutateAsync({
            id: registro.id,
            saidaTimestamp: Date.now(),
            valorCobrado: valorCobrado,
            metodoPagamento: registro.mensalIstaIdRef ? 'Isento' : metodoPagamento
        });

        onOpenChange(false);
    };

    const paymentMethods = [
        { id: 'Dinheiro', label: 'Dinheiro' },
        { id: 'Débito', label: 'Débito' },
        { id: 'Crédito', label: 'Crédito' },
        { id: 'PIX', label: 'PIX' },
    ];

    return (
        <BottomDrawer
            open={!!registro}
            onOpenChange={(open) => !open && onOpenChange(false)}
            title="Finalizar Estadia"
        >
            <div className="space-y-6">
                <div className="flex flex-col items-center gap-2 py-6 glass-effect rounded-[2.5rem] border border-black/5 dark:border-white/10 shadow-sm relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-4 opacity-5">
                       {isCar ? <Car size={80} /> : <Bike size={80} />}
                    </div>
                    <p className="text-4xl font-black tracking-widest text-apple-text z-10">{registro?.placa}</p>
                    <div className="flex items-center gap-2 text-apple-gray z-10">
                        {isCar ? <Car size={18} /> : <Bike size={18} />}
                        <span className="font-bold text-xs uppercase text-apple-blue">{isCar ? 'Carro' : 'Moto'}</span>
                        {registro?.mensalIstaIdRef && (
                            <span className="text-[10px] font-black bg-purple-500/10 text-purple-500 px-2 py-0.5 rounded-full ml-2">MENSALISTA</span>
                        )}
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 rounded-2xl bg-[var(--apple-card-bg)] space-y-1">
                        <div className="flex items-center gap-2 text-apple-gray mb-1">
                            <Clock size={14} />
                            <span className="text-[10px] font-bold uppercase tracking-wider">Entrada</span>
                        </div>
                        <p className="font-bold text-lg">{entrada.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                    </div>
                    <div className="p-4 rounded-2xl bg-[var(--apple-card-bg)] space-y-1">
                        <div className="flex items-center gap-2 text-apple-gray mb-1">
                            <DollarSign size={14} />
                            <span className="text-[10px] font-bold uppercase tracking-wider">Valor</span>
                        </div>
                        <p className="font-bold text-lg text-apple-blue">
                            {registro.mensalIstaIdRef ? 'ISENTO' : `R$ ${valorCobrado.toFixed(2)}`}
                        </p>
                    </div>
                </div>

                {!registro.mensalIstaIdRef && (
                    <div className="space-y-3">
                        <h4 className="text-[10px] font-black text-apple-gray uppercase tracking-widest px-1">Método de Pagamento</h4>
                        <SegmentedControl
                            value={metodoPagamento}
                            onChange={setMetodoPagamento}
                            options={paymentMethods.map(m => ({ label: m.label, value: m.id }))}
                            className="h-14"
                        />
                    </div>
                )}

                <div className="p-4 bg-apple-blue/5 border border-apple-blue/10 rounded-2xl">
                    <p className="text-xs text-apple-gray text-center leading-relaxed">
                        {registro.mensalIstaIdRef
                            ? "Veículo mensalista identificado. O registro será finalizado sem cobrança adicional."
                            : `Período: ${registro.entryPeriod === 3 ? 'NOTURNO' : 'DIURNO'}. O valor é baseado na tabela de horários vigente.`
                        }
                    </p>
                </div>

                <HapticButton
                    onClick={handleCheckout}
                    disabled={checkoutRegistration.isPending}
                    className="w-full h-16 shadow-xl shadow-apple-blue/20 flex gap-2 text-lg"
                >
                    {checkoutRegistration.isPending ? 'Finalizando...' : (
                        <><LogOut size={20} /> Finalizar Registro</>
                    )}
                </HapticButton>
            </div>
        </BottomDrawer>
    );
};
