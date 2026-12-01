import React, { useState, useEffect } from 'react';
import { useParkingData, type PrecoConfig } from '../hooks/useParkingData';
import { useReports, type ReportStats } from '../hooks/useReports';
import { HapticButton } from '../components/ui/HapticButton';
import { BottomDrawer } from '../components/ui/BottomDrawer';
import { YearlyMovementChart } from '../components/YearlyMovementChart';
import { ReportCard } from '../components/ReportCard';
import { collection, query, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../store/AuthContext';
import { type PagamentoMensalista } from '../hooks/useParkingData';
import {
    DollarSign,
    ArrowLeft,
    Car,
    Bike,
    Clock,
    Save,
    AlertTriangle,
    CreditCard,
    TrendingUp,
    Calendar,
    Users,
    Loader2,
    Stethoscope,
    Activity,
    Wrench,
    Receipt
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useDynamicIsland } from '../components/ui/DynamicIsland';

const PriceInput: React.FC<{
    label: string,
    value: number,
    onChange: (val: number) => void,
    icon: React.ReactNode
}> = ({ label, value, onChange, icon }) => (
    <div 
        className="group relative bg-[var(--apple-card-bg)] p-4 rounded-3xl flex items-center justify-between border border-black/[0.03] dark:border-white/[0.03] shadow-sm transition-all overflow-hidden"
    >
        <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-2xl bg-apple-blue/10 flex items-center justify-center text-apple-blue transition-all">
                {icon}
            </div>
            <div className="flex flex-col">
                <span className="text-[10px] font-black text-apple-gray uppercase tracking-[0.15em] leading-none mb-1">{label}</span>
                <span className="text-[8px] font-bold text-apple-blue/60 uppercase tracking-wider">Valor Unitário</span>
            </div>
        </div>
        <div className="flex items-center gap-1.5 bg-black/5 dark:bg-white/5 px-4 py-2.5 rounded-2xl border-2 border-transparent focus-within:border-apple-blue transition-all">
            <span className="text-xs font-black text-apple-blue/50">R$</span>
            <input
                type="number"
                inputMode="decimal"
                step="0.50"
                value={value || ''}
                onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
                onFocus={(e) => e.target.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                className="w-20 bg-transparent border-0 font-black text-right focus:ring-0 outline-none text-lg text-apple-text placeholder:text-apple-gray/30"
                placeholder="0,00"
            />
        </div>
    </div>
);

export const Financeiro: React.FC = () => {
    const navigate = useNavigate();
    const { usePrecoConfig, updatePrecoConfig } = useParkingData();
    const { useAnnualStats, getMovementStats, getMensalistaStats } = useReports();
    const { showIsland } = useDynamicIsland();
    
    const { data: config, isLoading: isConfigLoading } = usePrecoConfig();
    const { data: annualData, isLoading: isAnnualLoading, refetch: refetchAnnual } = useAnnualStats();
    
    const [isPriceDrawerOpen, setIsPriceDrawerOpen] = useState(false);
    const [localConfig, setLocalConfig] = useState<Partial<PrecoConfig>>({});
    const [isFirstAidOpen, setIsFirstAidOpen] = useState(false);
    const [isScanning, setIsScanning] = useState(false);
    const [isFixing, setIsFixing] = useState(false);
    const [inconsistencies, setInconsistencies] = useState<{ mensalistaId: string, paymentId: string, currentTimestamp: number, correctPeriod: number, mensalistaNome: string }[]>([]);

    const { useMensalistas, updateMensalistaPayment } = useParkingData();
    const { data: mensalistas } = useMensalistas();
    const { isDemo } = useAuth();

    useEffect(() => {
        if (config) {
            setLocalConfig(config);
        }
    }, [config]);

    const handleSavePrices = async () => {
        try {
            await updatePrecoConfig.mutateAsync(localConfig);
            showIsland("success", "Preços Atualizados", "As novas tarifas já estão em vigor.");
            if (navigator.vibrate) navigator.vibrate([10, 30, 10]);
            setIsPriceDrawerOpen(false);
        } catch (error) {
            console.error("Failed to save prices:", error);
            showIsland("error", "Falha ao Salvar", "Não foi possível atualizar os valores.");
        }
    };

    const handleScanInconsistencies = async () => {
        if (!mensalistas) return;
        setIsScanning(true);
        setInconsistencies([]);
        
        try {
            const results: typeof inconsistencies = [];
            
            for (const m of mensalistas) {
                // We need to fetch payments for each mensalista
                const q = query(
                    collection(db, isDemo ? 'mensalistas_demo' : 'mensalistas', m.id, 'pagamentos')
                );
                const snap = await getDocs(q);
                const payments = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as PagamentoMensalista));
                
                for (const p of payments) {
                    const ts = p.timestamp || 0;
                    if (!ts) continue;
                    
                    const hour = new Date(ts).getHours();
                    const paymentIsNight = hour < 6 || hour >= 18;
                    const mensalistaIsNight = m.periodo === 3;
                    
                    if (mensalistaIsNight && !paymentIsNight) {
                        results.push({
                            mensalistaId: m.id,
                            paymentId: p.id,
                            currentTimestamp: ts,
                            correctPeriod: 3,
                            mensalistaNome: m.nome
                        });
                    } else if (!mensalistaIsNight && paymentIsNight) {
                        results.push({
                            mensalistaId: m.id,
                            paymentId: p.id,
                            currentTimestamp: ts,
                            correctPeriod: 1, // Generic Day
                            mensalistaNome: m.nome
                        });
                    }
                }
            }
            
            setInconsistencies(results);
            if (results.length === 0) {
                showIsland("success", "Saúde em Dia", "Nenhuma inconsistência de turno encontrada.");
            } else {
                showIsland("info", "Atenção", `${results.length} inconsistências encontradas.`);
            }
        } catch (error) {
            console.error("Scan error:", error);
            showIsland("error", "Erro no Scan", "Falha ao verificar banco de dados.");
        } finally {
            setIsScanning(false);
        }
    };

    const handleFixInconsistencies = async () => {
        if (inconsistencies.length === 0) return;
        setIsFixing(true);
        
        try {
            let fixedCount = 0;
            for (const item of inconsistencies) {
                const date = new Date(item.currentTimestamp);
                // Set generic time for the period
                // Night: 20:00, Day: 10:00
                const targetHour = item.correctPeriod === 3 ? 20 : 10;
                date.setHours(targetHour, 0, 0, 0);
                
                await updateMensalistaPayment.mutateAsync({
                    mensalistaId: item.mensalistaId,
                    paymentId: item.paymentId,
                    data: { 
                        timestamp: date.getTime(),
                        periodoPaid: item.correctPeriod
                    }
                });
                fixedCount++;
            }
            
            showIsland("success", "Correção Finalizada", `${fixedCount} pagamentos ajustados.`);
            setIsFirstAidOpen(false);
            setInconsistencies([]);
        } catch (error) {
            console.error("Fix error:", error);
            showIsland("error", "Erro na Correção", "Não foi possível ajustar todos os registros.");
        } finally {
            setIsFixing(false);
        }
    };

    const renderMovementStats = (stats: ReportStats) => (
        <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-apple-blue/5 rounded-2xl border border-apple-blue/10">
                    <p className="text-[8px] font-black text-apple-blue uppercase tracking-widest mb-1">Diaristas (Vagas)</p>
                    <p className="text-xl font-black">{stats.total_diaristas}</p>
                </div>
                <div className="p-3 bg-purple-500/5 rounded-2xl border border-purple-500/10">
                    <p className="text-[8px] font-black text-purple-500 uppercase tracking-widest mb-1">Pagos (Mensalidades)</p>
                    <p className="text-xl font-black">{stats.count_pagamentos_mensalistas}</p>
                </div>
            </div>

            <div className="p-4 bg-apple-blue/5 rounded-2xl border border-apple-blue/10">
                <p className="text-[10px] font-black text-apple-blue uppercase tracking-widest mb-3 flex items-center gap-2">
                    <TrendingUp size={12} /> Faturamento por Origem
                </p>
                <div className="space-y-2.5">
                    <div className="flex justify-between items-center">
                        <div className="flex flex-col">
                            <span className="text-xs font-bold text-apple-text">Diárias / Avulsos</span>
                            <span className="text-[9px] font-medium text-apple-gray uppercase">{stats.total_diaristas} atendimentos</span>
                        </div>
                        <span className="font-black text-sm">R$ {stats.valor_diaristas.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between items-center">
                        <div className="flex flex-col">
                            <span className="text-xs font-bold text-apple-text">Mensalidades</span>
                            <span className="text-[9px] font-medium text-apple-gray uppercase">{stats.count_pagamentos_mensalistas} recebidos</span>
                        </div>
                        <span className="font-black text-sm">R$ {stats.valor_mensalistas.toFixed(2)}</span>
                    </div>
                </div>
            </div>

            <div className="p-4 bg-green-500/5 rounded-2xl border border-green-500/10">
                <p className="text-[10px] font-black text-green-600 dark:text-green-400 uppercase tracking-widest mb-3 flex items-center gap-2">
                    <Clock size={12} /> Faturamento por Turno
                </p>
                <div className="space-y-2.5">
                    <div className="flex justify-between items-center">
                        <span className="text-xs font-bold text-apple-gray">Turno Diurno</span>
                        <span className="font-black text-sm">R$ {stats.valor_diurno.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between items-center">
                        <span className="text-xs font-bold text-apple-gray">Turno Noturno</span>
                        <span className="font-black text-sm">R$ {stats.valor_noturno.toFixed(2)}</span>
                    </div>
                    <div className="pt-3 mt-1 border-t border-green-500/10 flex justify-between items-baseline">
                        <span className="text-xs font-black uppercase text-green-600 dark:text-green-400">Total Geral</span>
                        <span className="text-2xl font-black text-green-600 dark:text-green-400">R$ {stats.total_valor.toFixed(2)}</span>
                    </div>
                </div>
            </div>
        </div>
    );

    const renderMensalistaStats = (stats: { emDia: number, emAtraso: number, naoPago: number, total: number }) => (
        <div className="space-y-4">
            <div className="flex items-center gap-1 h-3 rounded-full overflow-hidden bg-apple-gray/10">
                <div className="h-full bg-green-500" style={{ width: `${(stats.emDia / stats.total) * 100}%` }} />
                <div className="h-full bg-orange-500" style={{ width: `${(stats.emAtraso / stats.total) * 100}%` }} />
                <div className="h-full bg-red-500" style={{ width: `${(stats.naoPago / stats.total) * 100}%` }} />
            </div>
            <div className="grid grid-cols-3 gap-2">
                <div className="text-center">
                    <p className="text-[14px] font-black text-green-500">{stats.emDia}</p>
                    <p className="text-[8px] font-bold text-apple-gray uppercase">Em Dia</p>
                </div>
                <div className="text-center">
                    <p className="text-[14px] font-black text-orange-500">{stats.emAtraso}</p>
                    <p className="text-[8px] font-bold text-apple-gray uppercase">Atraso</p>
                </div>
                <div className="text-center">
                    <p className="text-[14px] font-black text-red-500">{stats.naoPago}</p>
                    <p className="text-[8px] font-bold text-apple-gray uppercase">N/Pago</p>
                </div>
            </div>
        </div>
    );

    if (isConfigLoading) return <div className="p-8 text-center text-apple-gray font-bold uppercase tracking-widest">Carregando...</div>;

    return (
        <div className="flex flex-col h-full overflow-hidden bg-apple-bg">
            <header className="shrink-0 sticky top-0 z-20 flex items-center justify-between material-vibrant py-4 px-4 border-b border-black/[0.08] dark:border-white/10">
                <div className="flex items-center gap-4">
                    <button
                        onClick={() => navigate(-1)}
                        className="p-2 rounded-full bg-apple-bg dark:bg-white/5 text-apple-blue shadow-sm active:scale-90 transition-transform border border-black/[0.05] dark:border-white/10"
                    >
                        <ArrowLeft size={20} />
                    </button>
                    <h1 className="text-2xl font-black tracking-tight text-apple-text">Financeiro</h1>
                </div>
                
                <button 
                    onClick={() => setIsFirstAidOpen(true)}
                    className="p-2.5 rounded-2xl bg-apple-blue/10 text-apple-blue shadow-sm active:scale-95 transition-all border border-apple-blue/10"
                >
                    <Stethoscope size={20} />
                </button>
            </header>

            <section className="flex-1 overflow-y-auto scrollbar-hide px-4 pt-6 pb-40 space-y-8">
                {/* Yearly Stats Chart */}
                <YearlyMovementChart 
                    data={annualData || []} 
                    loading={isAnnualLoading} 
                    onRefresh={refetchAnnual}
                />

                <div className="space-y-4">
                    <h2 className="text-[10px] font-black tracking-[0.2em] text-apple-gray uppercase ml-1">Relatórios Detalhados</h2>
                    
                    <ReportCard 
                        title="Movimento do Dia"
                        description="Entradas e faturamento hoje"
                        icon={<TrendingUp size={24} />}
                        onLoad={() => getMovementStats(false)}
                        renderContent={renderMovementStats}
                    />

                    <ReportCard 
                        title="Movimento do Mês"
                        description="Entradas e faturamento mensal"
                        icon={<Calendar size={24} />}
                        onLoad={() => getMovementStats(true)}
                        renderContent={renderMovementStats}
                    />

                    <ReportCard 
                        title="Situação de Mensalistas"
                        description="Status de pagamentos geral"
                        icon={<Users size={24} />}
                        onLoad={() => getMensalistaStats()}
                        renderContent={renderMensalistaStats}
                    />
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                    <HapticButton 
                        onClick={() => navigate('/despesas')}
                        className="p-6 bg-gradient-to-br from-red-500/10 to-red-600/5 rounded-[32px] border border-red-500/15 flex flex-col items-center text-center gap-3 shadow-sm active:scale-95 transition-all"
                    >
                        <div className="w-12 h-12 rounded-2xl bg-red-500/20 flex items-center justify-center text-red-500 shadow-inner">
                            <Receipt size={24} />
                        </div>
                        <div>
                            <p className="text-sm font-black tracking-tight text-apple-text">Despesas</p>
                            <p className="text-[9px] font-bold text-apple-gray uppercase mt-0.5">Gerenciar saídas</p>
                        </div>
                    </HapticButton>
                    
                    <div 
                        onClick={() => setIsPriceDrawerOpen(true)}
                        className="p-6 bg-gradient-to-br from-apple-blue/10 to-blue-500/5 rounded-[32px] border border-apple-blue/15 flex flex-col items-center text-center gap-3 shadow-sm active:scale-95 transition-all cursor-pointer tap-feedback"
                    >
                        <div className="w-12 h-12 rounded-2xl bg-apple-blue/20 flex items-center justify-center text-apple-blue shadow-inner">
                            <DollarSign size={24} />
                        </div>
                        <div>
                            <p className="text-sm font-black tracking-tight text-apple-text">Preços</p>
                            <p className="text-[9px] font-bold text-apple-gray uppercase mt-0.5">Configurar tarifas</p>
                        </div>
                    </div>
                </div>

                {/* Extra space at bottom to ensure scroll depth */}
                <div className="h-10" />
            </section>

            {/* Price Settings Drawer */}
            <BottomDrawer 
                open={isPriceDrawerOpen} 
                onOpenChange={setIsPriceDrawerOpen}
                title="Configurações de Preços"
            >
                <div className="space-y-6 p-1">
                    <div className="p-4 bg-orange-500/10 border border-orange-500/20 rounded-2xl flex gap-3">
                        <AlertTriangle className="text-orange-500 shrink-0" size={20} />
                        <p className="text-[9px] text-orange-700 dark:text-orange-400 font-bold leading-relaxed uppercase tracking-widest">
                            Impacta o cálculo em todos os terminais e POS instantaneamente.
                        </p>
                    </div>

                    <div className="space-y-3">
                        <h2 className="text-[10px] font-black tracking-[0.2em] text-apple-gray uppercase ml-1 flex items-center gap-2">
                            <Car size={14} /> Tarifas Diárias - Carro
                        </h2>
                        <div className="grid grid-cols-1 gap-3">
                            <PriceInput
                                label="Diurno"
                                value={localConfig.carroDiurno || 0}
                                onChange={(v) => setLocalConfig({ ...localConfig, carroDiurno: v })}
                                icon={<DollarSign size={18} />}
                            />
                            <PriceInput
                                label="Noturno"
                                value={localConfig.carroNoturno || 0}
                                onChange={(v) => setLocalConfig({ ...localConfig, carroNoturno: v })}
                                icon={<Clock size={18} />}
                            />
                        </div>
                    </div>

                    <div className="space-y-3">
                        <h2 className="text-[10px] font-black tracking-[0.2em] text-apple-gray uppercase ml-1 flex items-center gap-2">
                            <Bike size={14} /> Tarifas Diárias - Moto
                        </h2>
                        <div className="grid grid-cols-1 gap-3">
                            <PriceInput
                                label="Diurno"
                                value={localConfig.motoDiurno || 0}
                                onChange={(v) => setLocalConfig({ ...localConfig, motoDiurno: v })}
                                icon={<DollarSign size={18} />}
                            />
                            <PriceInput
                                label="Noturno"
                                value={localConfig.motoNoturno || 0}
                                onChange={(v) => setLocalConfig({ ...localConfig, motoNoturno: v })}
                                icon={<Clock size={18} />}
                            />
                        </div>
                    </div>

                    <div className="space-y-3">
                        <h2 className="text-[10px] font-black tracking-[0.2em] text-apple-gray uppercase ml-1 flex items-center gap-2">
                            <Bike size={14} /> Tarifas Diárias - Bicicleta
                        </h2>
                        <div className="grid grid-cols-1 gap-3">
                            <PriceInput
                                label="Diurno"
                                value={localConfig.bicicletaDiurno || 0}
                                onChange={(v) => setLocalConfig({ ...localConfig, bicicletaDiurno: v })}
                                icon={<DollarSign size={18} />}
                            />
                        </div>
                    </div>

                    <div className="space-y-4">
                        <h2 className="text-[10px] font-black tracking-[0.2em] text-apple-gray uppercase ml-1 flex items-center gap-2">
                            <CreditCard size={14} /> Mensalidades - Carro
                        </h2>
                        <div className="grid grid-cols-1 gap-3">
                            <PriceInput
                                label="Diurno"
                                value={localConfig.mensalidadeCarroDiurno || 0}
                                onChange={(v) => setLocalConfig({ ...localConfig, mensalidadeCarroDiurno: v })}
                                icon={<Car size={16} />}
                            />
                            <PriceInput
                                label="Noturno"
                                value={localConfig.mensalidadeCarroNoturno || 0}
                                onChange={(v) => setLocalConfig({ ...localConfig, mensalidadeCarroNoturno: v })}
                                icon={<Clock size={16} />}
                            />
                        </div>
                    </div>

                    <div className="space-y-4">
                        <h2 className="text-[10px] font-black tracking-[0.2em] text-apple-gray uppercase ml-1 flex items-center gap-2">
                            <CreditCard size={14} /> Mensalidades - Moto
                        </h2>
                        <div className="grid grid-cols-1 gap-3">
                            <PriceInput
                                label="Diurno"
                                value={localConfig.mensalidadeMotoDiurno || 0}
                                onChange={(v) => setLocalConfig({ ...localConfig, mensalidadeMotoDiurno: v })}
                                icon={<Bike size={16} />}
                            />
                            <PriceInput
                                label="Noturno"
                                value={localConfig.mensalidadeMotoNoturno || 0}
                                onChange={(v) => setLocalConfig({ ...localConfig, mensalidadeMotoNoturno: v })}
                                icon={<Clock size={16} />}
                            />
                        </div>
                    </div>

                    <div className="space-y-4">
                        <h2 className="text-[10px] font-black tracking-[0.2em] text-apple-gray uppercase ml-1 flex items-center gap-2">
                            <CreditCard size={14} /> Mensalidades - Bicicleta
                        </h2>
                        <div className="grid grid-cols-1 gap-3">
                            <PriceInput
                                label="Diurno"
                                value={localConfig.mensalidadeBicicletaDiurno || 0}
                                onChange={(v) => setLocalConfig({ ...localConfig, mensalidadeBicicletaDiurno: v })}
                                icon={<Bike size={16} />}
                            />
                            <PriceInput
                                label="Noturno"
                                value={localConfig.mensalidadeBicicletaNoturno || 0}
                                onChange={(v) => setLocalConfig({ ...localConfig, mensalidadeBicicletaNoturno: v })}
                                icon={<Clock size={16} />}
                            />
                        </div>
                    </div>

                    <HapticButton
                        onClick={handleSavePrices}
                        disabled={updatePrecoConfig.isPending}
                        className="w-full h-14 mt-4 shadow-xl shadow-green-500/30 bg-green-500 text-white border-0 rounded-2xl"
                    >
                        {updatePrecoConfig.isPending ? (
                            <Loader2 className="animate-spin mr-2" size={20} />
                        ) : (
                            <Save size={20} className="mr-2" />
                        )}
                        <span className="text-lg font-black uppercase tracking-wider">Salvar Alterações</span>
                    </HapticButton>
                </div>
            </BottomDrawer>

            {/* First Aid Drawer */}
            <BottomDrawer
                open={isFirstAidOpen}
                onOpenChange={setIsFirstAidOpen}
                title="Primeiros Socorros"
            >
                <div className="space-y-6 p-1">
                    <div className="p-4 bg-apple-blue/5 border border-apple-blue/10 rounded-2xl flex gap-3">
                        <Activity className="text-apple-blue shrink-0" size={20} />
                        <div>
                            <p className="text-xs font-black text-apple-text uppercase tracking-widest mb-1">Verificação de Integridade</p>
                            <p className="text-[10px] text-apple-gray font-bold leading-relaxed uppercase tracking-wider">
                                Esta ferramenta verifica se mensalistas noturnos possuem pagamentos em horários diurnos e vice-versa.
                            </p>
                        </div>
                    </div>

                    {inconsistencies.length > 0 && (
                        <div className="p-4 bg-orange-500/10 border border-orange-500/20 rounded-2xl">
                            <div className="flex items-center gap-2 mb-2 text-orange-600 dark:text-orange-400">
                                <AlertTriangle size={16} />
                                <span className="text-xs font-black uppercase tracking-widest">Inconsistências Encontradas</span>
                            </div>
                            <p className="text-2xl font-black text-orange-600 dark:text-orange-400">{inconsistencies.length}</p>
                            <p className="text-[10px] font-bold text-orange-700/60 dark:text-orange-400/60 uppercase mt-1">
                                Registros que não correspondem ao turno do mensalista.
                            </p>
                        </div>
                    )}

                    <div className="space-y-3">
                        <HapticButton
                            onClick={handleScanInconsistencies}
                            disabled={isScanning || isFixing}
                            className="w-full h-14 bg-[var(--apple-card-bg)] text-apple-text border border-black/5 dark:border-white/10 rounded-2xl shadow-sm"
                        >
                            {isScanning ? (
                                <Loader2 className="animate-spin mr-2" size={20} />
                            ) : (
                                <Activity size={20} className="mr-2" />
                            )}
                            <span className="text-sm font-black uppercase tracking-wider">
                                {isScanning ? 'Escaneando...' : 'Escanear Banco de Dados'}
                            </span>
                        </HapticButton>

                        {inconsistencies.length > 0 && (
                            <HapticButton
                                onClick={handleFixInconsistencies}
                                disabled={isFixing}
                                className="w-full h-14 bg-apple-blue text-white rounded-2xl shadow-xl shadow-apple-blue/20"
                            >
                                {isFixing ? (
                                    <Loader2 className="animate-spin mr-2" size={20} />
                                ) : (
                                    <Wrench size={20} className="mr-2" />
                                )}
                                <span className="text-sm font-black uppercase tracking-wider">
                                    Corrigir Automaticamente
                                </span>
                            </HapticButton>
                        )}
                    </div>
                </div>
            </BottomDrawer>
        </div>
    );
};

export default Financeiro;
