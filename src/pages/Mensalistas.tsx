import React, { useState, useMemo, useEffect } from 'react';
import { useParkingData, type Mensalista } from '../hooks/useParkingData';
import { clsx } from 'clsx';
import { useAuth } from '../store/AuthContext';
import { GlassCard } from '../components/ui/GlassCard';
import { Skeleton } from '../components/ui/Skeleton';
import { HapticButton } from '../components/ui/HapticButton';
import {
    Search,
    ArrowLeft,
    Car,
    Bike,
    Share2,
    ChevronRight,
    CheckCircle2,
    AlertCircle,
    XCircle,
    Copy,
    Users,
    Plus,
    Edit2,
    Trash2,
    History,
    CreditCard,
    Hash,
    MapPin,
    MoreHorizontal,
    Calendar,
    MessageCircle,
    Smartphone
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { BottomDrawer } from '../components/ui/BottomDrawer';
import { PremiumInput } from '../components/ui/PremiumInput';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { validatePlate, validatePhone } from '../utils/validation';
import { CidadeIbgeInput } from '../components/ui/CidadeIbgeInput';
import { useDynamicIsland } from '../components/ui/DynamicIsland';
import { ActionSheet } from '../components/ui/ActionSheet';
import { useAudit } from '../hooks/useAudit';
import type { PagamentoMensalista } from '../hooks/useParkingData';

const CURSOS = [
    { id: 1, nome: "ADS" },
    { id: 2, nome: "Gestão Empresarial" },
    { id: 3, nome: "Jogos Digitais" },
    { id: 4, nome: "Logística" },
    { id: 5, nome: "Produção Têxtil" },
    { id: 6, nome: "Segurança da Informação" },
    { id: 7, nome: "Têxtil e Moda" },
    { id: 8, nome: "Outros" }
];

const brToIso = (br: string) => {
    if (!br || !br.includes('/')) return br;
    const [d, m, y] = br.split('/');
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
};

const isoToBr = (iso: string) => {
    if (!iso || !iso.includes('-')) return iso;
    const [y, m, d] = iso.split('-');
    return `${d}/${m}/${y}`;
};

const getPeriodFromTime = (date: Date): number => {
    const hour = date.getHours();
    return (hour >= 18 || hour < 6) ? 3 : 1; // 3 = Noturno, 1 = Diurno
};

const StatusBadge: React.FC<{ status: number }> = ({ status }) => {
    switch (status) {
        case 0:
            return (
                <div className="flex items-center gap-1 text-green-500 bg-green-500/10 px-2 py-0.5 rounded-full">
                    <CheckCircle2 size={12} />
                    <span className="text-[10px] font-black uppercase">Em Dia</span>
                </div>
            );
        case 1:
            return (
                <div className="flex items-center gap-1 text-orange-500 bg-orange-500/10 px-2 py-0.5 rounded-full">
                    <AlertCircle size={12} />
                    <span className="text-[10px] font-black uppercase">Atrasado</span>
                </div>
            );
        default:
            return (
                <div className="flex items-center gap-1 text-red-500 bg-red-500/10 px-2 py-0.5 rounded-full">
                    <XCircle size={12} />
                    <span className="text-[10px] font-black uppercase">Não Pago</span>
                </div>
            );
    }
};

export const Mensalistas: React.FC = () => {
    const navigate = useNavigate();
    const {
        useMensalistas,
        useMensalistaHistory,
        addMensalista,
        updateMensalista,
        deleteMensalista,
        registerMensalistaPayment,
        updateMensalistaPayment,
        deleteMensalistaPayment,
        usePrecoConfig,
        useMensalistaContracts
    } = useParkingData();

    const { user } = useAuth();
    const { logAction } = useAudit();
    const { data: precoConfig } = usePrecoConfig();

    const { data: mensalistas, isLoading } = useMensalistas();

    const [search, setSearch] = useState('');
    const [selectedMensalista, setSelectedMensalista] = useState<Mensalista | null>(null);
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [isPaymentOpen, setIsPaymentOpen] = useState(false);
    const [paymentObs, setPaymentObs] = useState('');
    const [paymentValue, setPaymentValue] = useState<number>(0);
    const [isEditingValue, setIsEditingValue] = useState(false);
    const [selectedForma, setSelectedForma] = useState<number | null>(null);

    // Payment History Actions
    const [isActionSheetOpen, setIsActionSheetOpen] = useState(false);
    const [selectedPayment, setSelectedPayment] = useState<PagamentoMensalista | null>(null);
    const [isEditPaymentOpen, setIsEditPaymentOpen] = useState(false);
    const [editPaymentData, setEditPaymentData] = useState<Partial<PagamentoMensalista>>({});
    const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
    const [dueDate, setDueDate] = useState<string>(''); // dd/MM/yyyy

    // Form state
    const [formData, setFormData] = useState<Partial<Mensalista>>({
        nome: '',
        celular: '',
        telefone: '',
        endereco: '',
        numero: '',
        bairro: '',
        cidadeIbge: undefined,
        dataInicio: new Date().toISOString().split('T')[0],
        proximoVencimento: new Date().toISOString().split('T')[0], // Começa no dia de início (vencido se não pagar na hora)
        curso: 1,
        periodo: 3,
        semestre: 1,
        veiculos: [],
        diasPermitidos: [0, 1, 2, 3, 4, 5, 6]
    });

    const { data: history } = useMensalistaHistory(selectedMensalista?.id);
    const { data: contracts } = useMensalistaContracts(selectedMensalista?.id);
    const hasSignedContract = useMemo(() => contracts && contracts.length > 0, [contracts]);
    
    const { showIsland } = useDynamicIsland();
    const [plateErrors, setPlateErrors] = useState<Record<number, boolean>>({});
    const [fieldErrors, setFieldErrors] = useState<Record<string, boolean>>({});

    // Initialize paymentValue from config when payment drawer opens
    React.useEffect(() => {
        if (isPaymentOpen && selectedMensalista && precoConfig) {
            const hasCar = (selectedMensalista.veiculos || []).some(v => v.tipo === 2);
            const hasBike = (selectedMensalista.veiculos || []).some(v => v.tipo === 3);
            const isNoturno = selectedMensalista.periodo === 3;
            const suggested = hasCar
                ? (isNoturno ? precoConfig.mensalidadeCarroNoturno : precoConfig.mensalidadeCarroDiurno)
                : hasBike
                    ? (isNoturno ? (precoConfig.mensalidadeBicicletaNoturno || precoConfig.mensalidadeBicicletaDiurno) : precoConfig.mensalidadeBicicletaDiurno)
                    : (isNoturno ? precoConfig.mensalidadeMotoNoturno : precoConfig.mensalidadeMotoDiurno);
            setPaymentValue(suggested || 0);
            setIsEditingValue(false);
        }
    }, [isPaymentOpen, selectedMensalista?.id]);

    // Update dueDate when selectedMensalista changes
    useEffect(() => {
        if (isPaymentOpen && selectedMensalista) {
            // Default: Dia do pagamento + 30 dias (como solicitado pelo usuário)
            const today = new Date();
            const nextDue = new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000);
            
            const day = String(nextDue.getDate()).padStart(2, '0');
            const month = String(nextDue.getMonth() + 1).padStart(2, '0');
            const year = nextDue.getFullYear();
            setDueDate(`${day}/${month}/${year}`);
            setSelectedForma(null);
            setPaymentObs('');
        }
    }, [isPaymentOpen, selectedMensalista?.id]);

    const handleRestoreAnchor = () => {
        if (!selectedMensalista) return;
        const anchorDay = selectedMensalista.dataInicio ? parseInt(selectedMensalista.dataInicio.split('/')[0]) : 
                         (selectedMensalista.proximoVencimento ? parseInt(selectedMensalista.proximoVencimento.split('/')[0]) : new Date().getDate());
        
        const today = new Date();
        const nextDue = new Date(today.getFullYear(), today.getMonth() + 1, anchorDay);
        if (nextDue.getDate() !== anchorDay) nextDue.setDate(0);

        const day = String(nextDue.getDate()).padStart(2, '0');
        const month = String(nextDue.getMonth() + 1).padStart(2, '0');
        const year = nextDue.getFullYear();
        setDueDate(`${day}/${month}/${year}`);
    };

    const handleAddPayment = async () => {
        if (!selectedMensalista || selectedForma === null) return;

        const now = new Date();
        const pagamento = {
            mensalistaId: selectedMensalista.id,
            valorPago: paymentValue,
            dataPagamento: now.toLocaleDateString('pt-BR'),
            dataVencimento: dueDate, // Use the (possibly edited) due date
            formaPagamento: selectedForma,
            mesReferencia: now.getMonth() + 1,
            anoReferencia: now.getFullYear(),
            periodoPaid: getPeriodFromTime(now),
            observacoes: paymentObs,
            registradoPor: user?.email || 'admin',
            timestamp: now.getTime()
        };

        try {
            await registerMensalistaPayment.mutateAsync({ 
                mensalistaId: selectedMensalista.id, 
                pagamento 
            });
            await logAction(
                'CREATE',
                'pagamento',
                selectedMensalista.id,
                `Pagamento registrado para ${selectedMensalista.nome}: R$ ${paymentValue.toFixed(2)}`,
                pagamento
            );
            showIsland("success", "Pagamento Registrado", `R$ ${paymentValue.toFixed(2)} recebido.`);
            setIsPaymentOpen(false);
            setPaymentObs('');
            setSelectedForma(null);
        } catch (error) {
            console.error(error);
            showIsland("error", "Erro", "Não foi possível registrar o pagamento.");
        }
    };


    const filtered = useMemo(() => {
        if (!mensalistas) return [];
        const s = search.toLowerCase();
        const filteredList = mensalistas.filter(m => {
            if (m.status === 'removido') return false;
            return m.nome.toLowerCase().includes(s) ||
                   (m.veiculos || []).some(v => (v.placa || '').toLowerCase().includes(s));
        });
        return [...filteredList].sort((a, b) => a.nome.localeCompare(b.nome));
    }, [mensalistas, search]);

    // Update selectedMensalista data when the list updates (for real-time sync)
    useEffect(() => {
        if (selectedMensalista && mensalistas) {
            const updated = mensalistas.find(m => m.id === selectedMensalista.id);
            if (updated) {
                setSelectedMensalista(updated);
            }
        }
    }, [mensalistas, selectedMensalista?.id]); // Only run if ID or list changes

    const handleOpenForm = (m?: Mensalista) => {
        if (m) {
            setFormData({ ...m, diasPermitidos: m.diasPermitidos || [0, 1, 2, 3, 4, 5, 6] });
            setSelectedMensalista(null); // Close details drawer to free GPU resources
        } else {
            setFormData({
                nome: '',
                celular: '',
                telefone: '',
                endereco: '',
                numero: '',
                bairro: '',
                cidadeIbge: undefined,
                dataInicio: new Date().toISOString().split('T')[0],
                curso: 1,
                periodo: 3,
                semestre: 1,
                veiculos: [],
                diasPermitidos: [0, 1, 2, 3, 4, 5, 6],
                statusPagamento: 2, // 2=Não pago (default for new)
                ultimaDataPagamento: '',
                qrToken: Math.random().toString(36).substring(2, 12).toUpperCase()
            });
        }
        setIsFormOpen(true);
    };

    const handleSave = async (data: Partial<Mensalista>) => {
        if (!data.nome || data.nome.length < 3) {
            setFieldErrors({ nome: true });
            showIsland('error', 'Nome Inválido', 'Digite o nome completo do mensalista');
            return;
        }

        if (!data.celular || !validatePhone(data.celular)) {
            setFieldErrors({ celular: true });
            showIsland('error', 'Celular Inválido', 'Digite um número válido com DDD');
            return;
        }

        if (data.telefone && !validatePhone(data.telefone)) {
            setFieldErrors({ telefone: true });
            showIsland('error', 'Telefone Inválido', 'Digite um número fixo válido');
            return;
        }

        const pErrors: Record<number, boolean> = {};
        let hasPlateError = false;
        data.veiculos?.forEach((v, i) => {
            if (!validatePlate(v.placa)) {
                pErrors[i] = true;
                hasPlateError = true;
            }
        });

        if (hasPlateError) {
            setPlateErrors(pErrors);
            showIsland('error', 'Placa Inválida', 'Verifique o formato das placas cadastradas');
            return;
        }

        try {
            if (data.id) {
                await updateMensalista.mutateAsync(data as Mensalista & { id: string });
                await logAction(
                    'UPDATE',
                    'mensalista',
                    data.id!,
                    `Mensalista atualizado via Mobile: ${data.nome}`,
                    data
                );
            } else {
                const newDoc = await addMensalista.mutateAsync(data as Omit<Mensalista, 'id'>);
                await logAction(
                    'CREATE',
                    'mensalista',
                    (newDoc as any).id || 'new',
                    `Mensalista cadastrado via Mobile: ${data.nome}`,
                    data
                );
            }
            setIsFormOpen(false);
            setSelectedMensalista(null);
            showIsland('success', 'Salvo', 'Mensalista atualizado com sucesso');
        } catch (err) {
            console.error(err);
            showIsland('error', 'Erro', 'Não foi possível salvar os dados');
        }
    };

    const handleDelete = async (id: string | undefined) => {
        if (!id || !window.confirm("Deseja realmente encerrar o contrato deste mensalista? Os dados pessoais serão apagados, mas o histórico financeiro será mantido.")) return;
        try {
            await deleteMensalista.mutateAsync(id);
            await logAction(
                'UPDATE',
                'mensalista',
                id,
                `Mensalista removido via Mobile`
            );
            setSelectedMensalista(null);
            showIsland('success', 'Removido', 'Mensalista removido com sucesso');
        } catch (err) {
            console.error(err);
            showIsland('error', 'Erro', 'Erro ao excluir');
        }
    };

    const handleUpdatePayment = async () => {
        if (!selectedMensalista || !selectedPayment) return;
        try {
            await updateMensalistaPayment.mutateAsync({
                mensalistaId: selectedMensalista.id,
                paymentId: selectedPayment.id,
                data: editPaymentData
            });
            await logAction(
                'UPDATE',
                'pagamento',
                selectedMensalista.id,
                `Pagamento editado para ${selectedMensalista.nome}`,
                editPaymentData
            );
            setIsEditPaymentOpen(false);
            setSelectedPayment(null);
            showIsland('success', 'Atualizado', 'Pagamento editado com sucesso');
        } catch (err) {
            console.error(err);
            showIsland('error', 'Erro', 'Erro ao atualizar pagamento');
        }
    };

    const confirmDeletePayment = async () => {
        if (!selectedMensalista || !selectedPayment) return;
        
        try {
            await deleteMensalistaPayment.mutateAsync({
                mensalistaId: selectedMensalista.id,
                paymentId: selectedPayment.id
            });
            await logAction(
                'DELETE',
                'pagamento',
                selectedMensalista.id,
                `Pagamento excluído do histórico de ${selectedMensalista.nome}`
            );
            setIsDeleteConfirmOpen(false);
            setSelectedPayment(null);
            showIsland('success', 'Excluído', 'Pagamento removido do histórico');
        } catch (err) {
            console.error(err);
            showIsland('error', 'Erro', 'Erro ao excluir pagamento');
        }
    };

    const handleShare = async (mensalista: Mensalista) => {
        const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=600x600&data=${mensalista.qrToken}&margin=20`;
        const clientUrl = `https://api.empresa-cliente.com/status/${mensalista.qrToken}`;
        const firstName = mensalista.nome.split(' ')[0];
        const shareText = `Olá, ${firstName}! Para fazer seu check-in no estacionamento use o QRCode acima ou acesse ${clientUrl}\n\nVocê também pode ver seus veículos, situação e histórico de pagamentos pelo link. Para ter acesso fácil, instale no seu dispositivo: no Android toque em "Adicionar à tela inicial" e no iPhone toque em "Compartilhar > Ao Iniciar".`;

        try {
            const response = await fetch(qrUrl);
            const blob = await response.blob();
            const file = new File([blob], `qrcode-${mensalista.nome.replace(/\s+/g, '-')}.png`, { type: 'image/png' });

            if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
                await navigator.share({
                    title: `QR Code ParaFatec — ${mensalista.nome}`,
                    text: shareText,
                    files: [file]
                });
            } else if (navigator.share) {
                await navigator.share({
                    title: `QR Code ParaFatec — ${mensalista.nome}`,
                    text: shareText,
                    url: clientUrl
                });
            } else {
                await navigator.clipboard.writeText(`${shareText}`);
                showIsland('info', 'Copiado', 'Link e instruções copiados');
            }
        } catch (err: any) {
            if (err?.name !== 'AbortError') {
                console.error(err);
                await navigator.clipboard.writeText(clientUrl).catch(() => {});
                showIsland('error', 'Erro', 'Não foi possível compartilhar. Link copiado.');
            }
        }
    };

    const handleWhatsAppBilling = (mensalista: Mensalista) => {
        if (!mensalista.celular) {
            showIsland('error', 'Sem Celular', 'O mensalista não possui celular cadastrado.');
            return;
        }
        const firstName = mensalista.nome.split(' ')[0];
        const vnc = mensalista.proximoVencimento || mensalista.dataInicio || '';
        const msg = `Olá, ${firstName}!\n\nNotamos que há uma pendência na sua mensalidade do Estacionamento ParaFatec com vencimento em ${vnc}. Caso já tenha efetuado o pagamento, por favor desconsidere esta mensagem. Senão, pedimos a gentileza de regularizar o mais breve possível.\n\nQualquer dúvida, estamos à disposição!`;
        const phone = mensalista.celular.replace(/\D/g, '');
        window.open(`https://wa.me/55${phone}?text=${encodeURIComponent(msg)}`, '_blank');
    };

    return (
        <div className="flex flex-col h-full overflow-hidden">
            <header className="shrink-0 sticky top-0 z-20 material-vibrant py-4 px-4 border-b border-black/5 dark:border-white/5 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => navigate(-1)}
                            className="p-2 rounded-full bg-[var(--apple-card-bg)] text-apple-blue shadow-sm active:scale-90 transition-transform"
                        >
                            <ArrowLeft size={20} />
                        </button>
                        <h1 className="text-2xl font-black tracking-tight">Mensalistas</h1>
                    </div>
                    <HapticButton
                        onClick={() => handleOpenForm()}
                        className="w-10 h-10 rounded-full bg-[var(--apple-card-bg)] text-apple-blue flex items-center justify-center shadow-sm active:scale-90 transition-transform"
                    >
                        <Plus size={24} />
                    </HapticButton>
                </div>
                
                <div className="relative group px-1">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-apple-gray group-focus-within:text-apple-blue transition-colors" size={18} />
                    <input
                        type="search"
                        placeholder="Buscar por nome ou placa..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full bg-[var(--apple-card-bg)] border border-transparent rounded-2xl py-3 pl-12 pr-4 text-sm font-medium outline-none focus:ring-2 focus:ring-apple-blue/50 transition-all placeholder:text-apple-gray/50"
                    />
                </div>
            </header>

            <section className="flex-1 overflow-y-auto scrollbar-hide px-4 pt-4 pb-40 space-y-4">
                {isLoading ? (
                    [1, 2, 3].map(i => (
                        <GlassCard key={i} className="flex items-center gap-4 p-4">
                            <Skeleton className="w-12 h-12 rounded-full" />
                            <div className="space-y-2 flex-1">
                                <Skeleton className="h-4 w-1/2" />
                                <Skeleton className="h-3 w-1/4" />
                            </div>
                        </GlassCard>
                    ))
                ) : filtered.length === 0 ? (
                    <div className="text-center py-20 text-apple-gray">
                        <Users size={48} className="mx-auto mb-4 opacity-20" />
                        <p>Nenhum mensalista encontrado</p>
                    </div>
                ) : (
                    filtered.map(m => (
                        <GlassCard
                            key={m.id}
                            onClick={() => setSelectedMensalista(m)}
                            className="p-4 flex items-center justify-between tap-feedback cursor-pointer group"
                        >
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 rounded-full bg-apple-blue/10 flex items-center justify-center text-apple-blue font-black text-xl">
                                    {m.nome.charAt(0)}
                                </div>
                                <div>
                                    <p className="font-bold text-sm uppercase">{m.nome}</p>
                                    <div className="flex items-center gap-2 mt-0.5">
                                        <StatusBadge status={m.statusPagamento ?? 2} />
                                        {m.autoCadastro && (
                                            <span className="text-[10px] text-purple-500 font-bold bg-purple-500/10 px-1.5 py-0.5 rounded-md flex items-center gap-1">
                                                <Smartphone size={10} /> WEB
                                            </span>
                                        )}
                                        <span className="text-[10px] text-apple-gray font-medium">
                                            {(m.veiculos || []).length} {(m.veiculos || []).length === 1 ? 'veículo' : 'veículos'}
                                        </span>
                                    </div>
                                </div>
                            </div>
                            <ChevronRight size={18} className="text-apple-lightGray group-hover:text-apple-blue transition-colors" />
                        </GlassCard>
                    ))
                )}
            </section>

            <BottomDrawer
                open={!!selectedMensalista}
                onOpenChange={(open) => !open && setSelectedMensalista(null)}
                title="Detalhes do Mensalista"
            >
                {selectedMensalista && (
                    <div className="space-y-6 py-2 pr-1">
                        <div className="flex justify-end gap-2 mb-[-32px]">
                            <button
                                onClick={() => handleOpenForm(selectedMensalista)}
                                className="p-2 text-apple-blue bg-apple-blue/10 rounded-full active:scale-90 transition-transform"
                            >
                                <Edit2 size={18} />
                            </button>
                            <button
                                onClick={() => handleDelete(selectedMensalista?.id)}
                                className="p-2 text-red-500 bg-red-500/10 rounded-full active:scale-90 transition-transform"
                            >
                                <Trash2 size={18} />
                            </button>
                        </div>

                        <div className="flex flex-col items-center text-center">
                            <div className="w-20 h-20 rounded-full bg-apple-blue/10 flex items-center justify-center text-apple-blue font-black text-3xl mb-3">
                                {selectedMensalista.nome.charAt(0)}
                            </div>
                            <h2 className="text-xl font-black uppercase text-apple-text tracking-tight">{selectedMensalista.nome}</h2>
                            <div className="mt-1 flex flex-wrap justify-center gap-1.5">
                                <span className="text-[10px] font-black px-2 py-0.5 bg-apple-blue/10 text-apple-blue rounded-full uppercase">
                                    {CURSOS.find(c => c.id === selectedMensalista.curso)?.nome || 'Outros'}
                                </span>
                                <span className="text-[10px] font-black px-2 py-0.5 bg-purple-500/10 text-purple-500 rounded-full uppercase">
                                    {['', 'MANHÃ', 'TARDE', 'NOITE'][selectedMensalista.periodo] || '---'}
                                </span>
                                <span className="text-[10px] font-black px-2 py-0.5 bg-orange-500/10 text-orange-500 rounded-full uppercase">
                                    {selectedMensalista.semestre || '1'}º SEMESTRE
                                </span>
                            </div>
                            {(selectedMensalista.endereco || selectedMensalista.bairro) && (
                                <div className="mt-2 flex items-center justify-center gap-1 text-[10px] text-apple-gray font-medium uppercase max-w-[280px]">
                                    <MapPin size={10} className="shrink-0" />
                                    <span className="truncate">{selectedMensalista.endereco}{selectedMensalista.numero ? `, ${selectedMensalista.numero}` : ''} - {selectedMensalista.bairro}</span>
                                </div>
                            )}
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="glass-effect p-4 rounded-3xl space-y-1">
                                <p className="text-[10px] font-bold text-apple-gray uppercase tracking-widest">Situação</p>
                                <StatusBadge status={selectedMensalista.statusPagamento} />
                            </div>
                            <div className="glass-effect p-4 rounded-3xl space-y-1">
                                <p className="text-[10px] font-bold text-apple-gray uppercase tracking-widest">Último Pago</p>
                                <p className="font-bold text-sm tracking-tight text-apple-text">{selectedMensalista.ultimaDataPagamento || '---'}</p>
                            </div>
                        </div>

                        <div className="space-y-3">
                            <p className="text-[10px] font-bold text-apple-gray uppercase tracking-widest ml-1">Veículos Cadastrados</p>
                            <div className="space-y-2">
                                {(selectedMensalista.veiculos || []).map((v, i) => (
                                    <div key={i} className="flex items-center justify-between p-4 glass-effect rounded-3xl border-transparent">
                                        <div className="flex items-center gap-3">
                                            <div className="text-apple-blue">
                                                {v.tipo === 1 ? <Bike size={20} /> : (v.tipo === 3 ? <Bike size={20} className="text-green-500" /> : <Car size={20} />)}
                                            </div>
                                            <span className="font-black text-sm tracking-widest text-apple-text">{v.placa || 'Sem Identificador'}</span>
                                        </div>
                                        <span className="text-[10px] font-bold text-apple-gray uppercase">
                                            {v.tipo === 1 ? 'Moto' : (v.tipo === 3 ? 'Bike' : 'Carro')}
                                        </span>
                                    </div>
                                ))}
                                {(selectedMensalista.veiculos || []).length === 0 && (
                                    <div className="p-4 glass-effect rounded-3xl border-dashed border-2 border-apple-gray/20 flex items-center justify-center text-[10px] font-bold text-apple-gray uppercase">
                                        Nenhum veículo cadastrado
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Contratos Info */}
                        <div className="space-y-3">
                            <p className="text-[10px] font-bold text-apple-gray uppercase tracking-widest ml-1">Documentos</p>
                            <div className={clsx(
                                "p-4 rounded-3xl flex items-center justify-between border-transparent",
                                hasSignedContract 
                                    ? "bg-green-500/10 text-green-600 dark:text-green-400" 
                                    : "bg-red-500/10 text-red-600 dark:text-red-400"
                            )}>
                                <div className="flex items-center gap-3">
                                    {hasSignedContract ? <CheckCircle2 size={24} /> : <AlertCircle size={24} />}
                                    <div>
                                        <p className="font-black text-sm uppercase tracking-tight">
                                            {hasSignedContract ? "Contrato Assinado" : "Pendente de Assinatura"}
                                        </p>
                                        <p className="text-[10px] font-bold uppercase opacity-80">
                                            {hasSignedContract && contracts ? `Versão ${contracts[0]?.versaoContrato || 1} • ${contracts[0]?.aceitoEm.substring(0,10)}` : "Termo de aceite não encontrado"}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="space-y-3">
                            <div className="flex items-center justify-between ml-1">
                                <p className="text-[10px] font-bold text-apple-gray uppercase tracking-widest">Histórico Financeiro</p>
                                <HapticButton
                                    onClick={() => setIsPaymentOpen(true)}
                                    className="px-3 py-1 bg-apple-blue/10 text-apple-blue text-[10px] font-black uppercase rounded-full"
                                >
                                    <CreditCard size={12} className="mr-1" /> Pagar
                                </HapticButton>
                            </div>
                            <div className="glass-effect rounded-3xl overflow-hidden divide-y divide-black/5 dark:divide-white/10">
                                {history && history.length > 0 ? (
                                    history.map((h, i) => (
                                        <div key={i} className="p-3 flex items-center justify-between text-xs group/item">
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 rounded-full bg-green-500/10 flex items-center justify-center text-green-500">
                                                    <History size={14} />
                                                </div>
                                                <div>
                                                    <p className="font-bold text-apple-text">{h.dataPagamento}</p>
                                                    <p className="text-[10px] text-apple-gray font-medium uppercase tracking-tight">
                                                        {h.formaPagamento === 1 ? 'Dinheiro' : h.formaPagamento === 2 ? 'Pix' : h.formaPagamento === 3 ? 'CC' : h.formaPagamento === 4 ? 'CD' : 'Isento'}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-3">
                                                <p className="font-black text-apple-text whitespace-nowrap">R$ {h.valorPago.toFixed(2)}</p>
                                                <button
                                                    onClick={() => {
                                                        setSelectedPayment(h);
                                                        setIsActionSheetOpen(true);
                                                    }}
                                                    className="p-1.5 text-apple-gray/40 hover:text-apple-blue active:scale-90 transition-all"
                                                >
                                                    <MoreHorizontal size={14} />
                                                </button>
                                            </div>
                                        </div>
                                    ))
                                ) : (
                                    <div className="p-6 text-center text-apple-gray opacity-50 space-y-1">
                                        <History size={24} className="mx-auto" />
                                        <p className="text-[10px] font-black uppercase">Sem registros</p>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="space-y-4 pt-4 border-t border-gray-100 dark:border-white/5">
                            <div className="flex flex-col items-center justify-center p-6 bg-white rounded-[2.5rem] shadow-sm">
                                <div className="p-4 bg-white rounded-3xl border border-gray-100">
                                    <img
                                        src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${selectedMensalista.qrToken}`}
                                        alt="QR"
                                        className="w-40 h-40"
                                    />
                                </div>
                                <div className="mt-4 flex items-center gap-2 text-zinc-400">
                                    <Hash size={12} />
                                    <p className="text-[10px] font-black tracking-[0.2em] uppercase">{selectedMensalista.qrToken.substring(0, 10)}</p>
                                </div>
                            </div>
                            
                            {(selectedMensalista.statusPagamento === 1 || selectedMensalista.statusPagamento === 2) && (
                                <HapticButton
                                    onClick={() => handleWhatsAppBilling(selectedMensalista)}
                                    className="w-full h-14 bg-green-500 !text-white shadow-lg shadow-green-500/30 rounded-2xl flex items-center justify-center gap-2 font-black text-sm uppercase tracking-[0.1em] active:scale-[0.98] transition-all"
                                >
                                    <MessageCircle size={20} className="text-white" /> Cobrar via WhatsApp
                                </HapticButton>
                            )}

                            <div className="flex gap-3 pb-4">
                                <HapticButton
                                    onClick={() => handleShare(selectedMensalista)}
                                    className="flex-1 h-14 bg-[#007AFF] !text-white shadow-lg shadow-blue-500/30 rounded-2xl font-black text-sm uppercase tracking-[0.1em] active:scale-[0.98] transition-all"
                                >
                                    <Share2 size={20} className="mr-2 text-white" /> Compartilhar QR
                                </HapticButton>
                                <button
                                    onClick={() => {
                                        navigator.clipboard.writeText(selectedMensalista.qrToken);
                                        showIsland('info', 'Copiado', 'Token copiado com sucesso');
                                    }}
                                    className="w-14 h-14 bg-[var(--apple-card-bg)] rounded-2xl flex items-center justify-center text-apple-blue border border-black/5 dark:border-white/10 shadow-sm active:scale-95 transition-all"
                                >
                                    <Copy size={20} />
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </BottomDrawer>

            {/* Form Drawer */}
            <BottomDrawer
                open={isFormOpen}
                onOpenChange={setIsFormOpen}
                title={formData.id ? "Editar Mensalista" : "Novo Mensalista"}
            >
                <div className="space-y-6 py-2 pr-1">
                    <MensalistaForm 
                        initialData={formData} 
                        onSave={handleSave} 
                        isSaving={updateMensalista.isPending || addMensalista.isPending}
                        plateErrors={plateErrors}
                        setPlateErrors={setPlateErrors}
                        fieldErrors={fieldErrors}
                        setFieldErrors={setFieldErrors}
                    />
                </div>
            </BottomDrawer>

            {/* Payment Register Drawer */}
            <BottomDrawer
                open={isPaymentOpen}
                onOpenChange={(open) => { setIsPaymentOpen(open); if (!open) { setPaymentObs(''); setIsEditingValue(false); } }}
                title="Registrar Pagamento"
            >
                <div className="space-y-5 py-2">
                    {/* Value Display / Editor */}
                    <div className="flex flex-col items-center justify-center p-3 h-[180px] rounded-[2rem] bg-green-500/5 border border-green-500/10">
                        <div className="w-12 h-12 rounded-full bg-green-500/10 flex items-center justify-center text-green-500 mb-2">
                            <CreditCard size={24} />
                        </div>
                        <p className="text-[10px] font-black uppercase text-apple-gray tracking-widest mb-3">
                            {selectedMensalista && (selectedMensalista?.veiculos || []).some(v => v.tipo === 2) 
                                ? `Mensalidade Carro — ${selectedMensalista.periodo === 3 ? 'Noturno' : 'Diurno'}` 
                                : selectedMensalista && (selectedMensalista?.veiculos || []).some(v => v.tipo === 3)
                                    ? `Mensalidade Bike — ${selectedMensalista.periodo === 3 ? 'Noturno' : 'Diurno'}`
                                    : `Mensalidade Moto — ${selectedMensalista?.periodo === 3 ? 'Noturno' : 'Diurno'}`}
                        </p>

                        {!precoConfig ? (
                            <div className="flex flex-col items-center">
                                <p className="text-sm font-black text-apple-gray">Preços não configurados</p>
                                <HapticButton 
                                    onClick={() => navigate('/financeiro')}
                                    className="mt-4 px-4 py-2 bg-apple-blue/10 text-apple-blue text-[10px] font-black uppercase rounded-full"
                                >
                                    Configurar Agora
                                </HapticButton>
                            </div>
                        ) : isEditingValue ? (
                            <div className="flex flex-col items-center justify-center animate-in zoom-in-95 duration-200">
                                <div className="flex items-center gap-2">
                                    <span className="text-2xl font-black text-apple-blue">R$</span>
                                    <input
                                        type="number"
                                        inputMode="decimal"
                                        step="0.50"
                                        autoFocus
                                        value={paymentValue || ''}
                                        onChange={e => setPaymentValue(parseFloat(e.target.value) || 0)}
                                        onBlur={() => setIsEditingValue(false)}
                                        onFocus={(e) => e.target.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') setIsEditingValue(false);
                                        }}
                                        className="text-4xl font-black text-apple-text tracking-tighter bg-transparent border-0 border-b-2 border-apple-blue outline-none text-center w-36 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                    />
                                </div>
                                <p className="text-[10px] font-bold text-apple-blue mt-4 uppercase">Toque fora para confirmar</p>
                            </div>
                        ) : (
                            <button
                                onClick={() => setIsEditingValue(true)}
                                className="group flex flex-col items-center gap-1 active:scale-95 transition-transform"
                            >
                                <span className="text-5xl font-black text-apple-text tracking-tighter">
                                    R$ {paymentValue.toFixed(2)}
                                </span>
                                <span className="text-[10px] font-black text-apple-blue/70 bg-apple-blue/10 px-3 py-1 rounded-full uppercase group-active:bg-apple-blue/20">
                                    Editar Valor
                                </span>
                            </button>
                        )}
                    </div>

                    <div className="space-y-2">
                        <p className="text-[10px] font-black text-apple-gray uppercase tracking-widest px-1">Forma de Pagamento</p>
                        <div className="grid grid-cols-2 gap-3">
                            {[
                                { label: 'Dinheiro', icon: '💵', value: 1 },
                                { label: 'Pix', icon: '⚡', value: 2 },
                                { label: 'Cartão C.', icon: '💳', value: 3 },
                                { label: 'Cartão D.', icon: '🏧', value: 4 },
                                { label: 'Isento', icon: '🎓', value: 5 },
                            ].map(({ label, icon, value }) => (
                                <HapticButton
                                    key={value}
                                    onClick={() => setSelectedForma(value)}
                                    disabled={registerMensalistaPayment.isPending || !precoConfig}
                                    className={clsx(
                                        "h-20 flex flex-col items-center justify-center gap-1.5 rounded-3xl text-apple-text text-sm font-black active:scale-95 transition-all disabled:opacity-50",
                                        selectedForma === value 
                                            ? "bg-apple-blue !text-white border-2 border-apple-blue shadow-lg shadow-apple-blue/20" 
                                            : "bg-[var(--apple-card-bg)] border border-black/5 dark:border-white/10"
                                    )}
                                >
                                    <span className={clsx("text-2xl", selectedForma === value && "scale-110 transition-transform")}>{icon}</span>
                                    <span className="text-[10px] uppercase tracking-wider">{label}</span>
                                </HapticButton>
                            ))}
                        </div>
                    </div>

                    <div className="pt-2">
                        <HapticButton
                            onClick={handleAddPayment}
                            disabled={selectedForma === null || registerMensalistaPayment.isPending}
                            className={clsx(
                                "w-full h-14 rounded-2xl font-black text-sm uppercase tracking-[0.1em] transition-all",
                                selectedForma !== null 
                                    ? "bg-green-500 text-white shadow-lg shadow-green-500/20" 
                                    : "bg-gray-100 text-gray-400 dark:bg-white/5 dark:text-gray-600"
                            )}
                        >
                            {registerMensalistaPayment.isPending ? 'Registrando...' : 'Confirmar Pagamento'}
                        </HapticButton>
                    </div>

                    <div className="space-y-4 py-2 border-t border-black/5 dark:border-white/5">
                        <div className="flex items-center justify-between px-1">
                            <p className="text-[10px] font-black text-apple-gray uppercase tracking-widest">Próximo Vencimento</p>
                            <button 
                                onClick={handleRestoreAnchor}
                                className="text-[10px] font-bold text-apple-blue bg-apple-blue/10 px-2 py-0.5 rounded-full active:scale-95 transition-transform"
                            >
                                Sugestão Fixa
                            </button>
                        </div>
                        <div className="bg-[var(--apple-card-bg)] border border-black/5 dark:border-white/10 rounded-2xl p-4 flex items-center justify-between shadow-sm">
                            <div className="flex flex-col flex-1">
                                <span className="text-[8px] font-bold text-apple-gray uppercase mb-0.5">Data Vencimento</span>
                                <PremiumInput
                                    mask="date"
                                    value={dueDate}
                                    onChange={(e) => setDueDate(e.target.value)}
                                    placeholder="DD/MM/AAAA"
                                    className="!p-0 !border-0 !bg-transparent font-bold text-sm"
                                />
                            </div>
                            <Calendar size={18} className="text-apple-blue ml-2" />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <p className="text-[10px] font-black text-apple-gray uppercase tracking-widest px-1">Observações</p>
                        <textarea
                            value={paymentObs}
                            onChange={e => setPaymentObs(e.target.value)}
                            onFocus={(e) => e.target.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                            placeholder="Opcional — ex: Pagamento referente ao mês de março"
                            rows={3}
                            className="w-full bg-[var(--apple-card-bg)] border border-black/5 dark:border-white/10 rounded-2xl p-3 text-sm font-medium outline-none focus:ring-2 focus:ring-apple-blue/50 transition-all placeholder:text-apple-gray/40 resize-none"
                        />
                    </div>
                </div>
            </BottomDrawer>

            {/* Action Sheet for Payment Options */}
            <ActionSheet
                open={isActionSheetOpen}
                onOpenChange={setIsActionSheetOpen}
                title="Opções do Pagamento"
                description={selectedPayment ? `Recebido em ${selectedPayment.dataPagamento}` : undefined}
                options={[
                    {
                        label: 'Editar Detalhes',
                        icon: <Edit2 size={18} />,
                        onClick: () => {
                            if (selectedPayment) {
                                setEditPaymentData({ ...selectedPayment });
                                setIsEditPaymentOpen(true);
                            }
                        }
                    },
                    {
                        label: 'Excluir Registro',
                        destructive: true,
                        icon: <Trash2 size={18} />,
                        onClick: () => setIsDeleteConfirmOpen(true)
                    }
                ]}
            />

            {/* Confirmation Action Sheet for Deletion */}
            <ActionSheet
                open={isDeleteConfirmOpen}
                onOpenChange={setIsDeleteConfirmOpen}
                title="Excluir Pagamento?"
                description="Esta ação não pode ser desfeita e o status do mensalista será recalculado."
                options={[
                    {
                        label: 'Excluir Pagamento',
                        destructive: true,
                        onClick: confirmDeletePayment
                    }
                ]}
            />

            {/* Payment Edit Drawer */}
            <BottomDrawer
                open={isEditPaymentOpen}
                onOpenChange={setIsEditPaymentOpen}
                title="Editar Pagamento"
            >
                <div className="space-y-6 py-2">
                    <div className="space-y-4">
                        <PremiumInput
                            label="Valor Pago (R$)"
                            type="number"
                            inputMode="decimal"
                            value={editPaymentData.valorPago || 0}
                            onChange={e => setEditPaymentData({ ...editPaymentData, valorPago: parseFloat(e.target.value) || 0 })}
                        />
                        <PremiumInput
                            label="Data do Pagamento"
                            mask="date"
                            value={editPaymentData.dataPagamento || ''}
                            onChange={e => setEditPaymentData({ ...editPaymentData, dataPagamento: e.target.value })}
                            placeholder="DD/MM/AAAA"
                        />
                        <PremiumInput
                            label="Próximo Vencimento"
                            mask="date"
                            value={editPaymentData.dataVencimento || ''}
                            onChange={e => setEditPaymentData({ ...editPaymentData, dataVencimento: e.target.value })}
                            placeholder="DD/MM/AAAA"
                        />
                        <div className="space-y-2">
                            <label className="text-[10px] font-black text-apple-gray uppercase tracking-widest ml-1 pl-1">Forma de Pagamento</label>
                            <SegmentedControl
                                value={editPaymentData.formaPagamento || 1}
                                onChange={val => setEditPaymentData({ ...editPaymentData, formaPagamento: val })}
                                options={[
                                    { label: '💴 Dinheiro', value: 1 },
                                    { label: '⚡ Pix', value: 2 },
                                    { label: '💳 CC', value: 3 },
                                    { label: '🏧 CD', value: 4 },
                                    { label: '🎓 Isento', value: 5 },
                                ]}
                                className="h-12"
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-[10px] font-black text-apple-gray uppercase tracking-widest ml-1 pl-1">Observações</label>
                            <textarea
                                value={editPaymentData.observacoes || ''}
                                onChange={e => setEditPaymentData({ ...editPaymentData, observacoes: e.target.value })}
                                rows={3}
                                className="w-full bg-[var(--apple-card-bg)] border border-black/5 dark:border-white/10 rounded-2xl p-4 text-sm font-medium outline-none focus:ring-2 focus:ring-apple-blue transition-all placeholder:text-apple-gray/40 resize-none"
                            />
                        </div>
                    </div>

                    <HapticButton
                        onClick={handleUpdatePayment}
                        disabled={updateMensalistaPayment.isPending}
                        className="w-full h-14 bg-apple-blue text-white rounded-2xl font-black uppercase tracking-widest shadow-lg shadow-apple-blue/20"
                    >
                        {updateMensalistaPayment.isPending ? 'Salvando...' : 'Salvar Alterações'}
                    </HapticButton>
                </div>
            </BottomDrawer>
        </div>
    );
};

export default Mensalistas;

// Optimized Form Component to prevent parent re-renders
interface MensalistaFormProps {
    initialData: Partial<Mensalista>;
    onSave: (data: Partial<Mensalista>) => void;
    isSaving: boolean;
    plateErrors: Record<number, boolean>;
    setPlateErrors: React.Dispatch<React.SetStateAction<Record<number, boolean>>>;
    fieldErrors: Record<string, boolean>;
    setFieldErrors: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
}

const MensalistaForm: React.FC<MensalistaFormProps> = ({ 
    initialData, 
    onSave, 
    isSaving,
    plateErrors,
    setPlateErrors,
    fieldErrors,
    setFieldErrors
}) => {
    const [localFormData, setLocalFormData] = useState(initialData);

    useEffect(() => {
        setLocalFormData(initialData);
    }, [initialData]);

    return (
        <div className="space-y-6">
            <div className="space-y-4">
                <PremiumInput
                    label="Nome Completo"
                    value={localFormData.nome}
                    onChange={e => {
                        setLocalFormData({ ...localFormData, nome: e.target.value.slice(0, 100) });
                        setFieldErrors({ ...fieldErrors, nome: false });
                    }}
                    placeholder="João da Silva"
                    className="text-sm font-bold"
                    error={fieldErrors.nome}
                    onShakeEnd={() => setFieldErrors({ ...fieldErrors, nome: false })}
                />
                <div className="grid grid-cols-2 gap-4">
                    <PremiumInput
                        label="Celular (Whats)"
                        value={localFormData.celular}
                        onChange={e => {
                            setLocalFormData({ ...localFormData, celular: e.target.value });
                            setFieldErrors({ ...fieldErrors, celular: false });
                        }}
                        mask="phone"
                        className="text-xs font-bold"
                        placeholder="(11) 9..."
                        error={fieldErrors.celular}
                        onShakeEnd={() => setFieldErrors({ ...fieldErrors, celular: false })}
                    />
                    <PremiumInput
                        label="Telefone (Fixo)"
                        value={localFormData.telefone}
                        onChange={e => {
                            setLocalFormData({ ...localFormData, telefone: e.target.value });
                            setFieldErrors({ ...fieldErrors, telefone: false });
                        }}
                        mask="phone"
                        className="text-xs font-bold"
                        placeholder="(11) 4002..."
                        error={fieldErrors.telefone}
                        onShakeEnd={() => setFieldErrors({ ...fieldErrors, telefone: false })}
                    />
                </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-gray-100 dark:border-white/5">
                <p className="text-[10px] font-black text-apple-gray uppercase tracking-[0.2em] ml-1">Endereço</p>
                <div className="grid grid-cols-3 gap-2">
                    <div className="col-span-2">
                        <PremiumInput
                            label="Logradouro"
                            value={localFormData.endereco}
                            onChange={e => setLocalFormData({ ...localFormData, endereco: e.target.value.slice(0, 150) })}
                            className="text-xs font-bold"
                            placeholder="Rua..."
                        />
                    </div>
                    <div className="col-span-1">
                        <PremiumInput
                            label="Nº"
                            value={localFormData.numero}
                            onChange={e => setLocalFormData({ ...localFormData, numero: e.target.value.slice(0, 10) })}
                            className="text-xs font-bold"
                            placeholder="123"
                        />
                    </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                    <div>
                        <PremiumInput
                            label="Bairro"
                            value={localFormData.bairro}
                            onChange={e => setLocalFormData({ ...localFormData, bairro: e.target.value.slice(0, 50) })}
                            className="text-xs font-bold"
                            placeholder="Centro"
                        />
                    </div>
                    <div className="mt-[-1px]">
                        <CidadeIbgeInput
                            value={localFormData.cidadeIbge}
                            onChange={(code) => setLocalFormData({ ...localFormData, cidadeIbge: code })}
                        />
                    </div>
                </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-gray-100 dark:border-white/5">
                <p className="text-[10px] font-black text-apple-gray uppercase tracking-[0.2em] ml-1">Dados Acadêmicos</p>
                    <PremiumInput
                        label="Data de Início"
                        mask="date"
                        value={isoToBr(localFormData.dataInicio || '')}
                        onChange={e => setLocalFormData({ ...localFormData, dataInicio: brToIso(e.target.value) })}
                        placeholder="DD/MM/AAAA"
                        className="text-xs font-bold"
                    />
                <div className="space-y-2">
                    <label className="text-[8px] font-bold text-apple-gray uppercase tracking-widest ml-1 pl-1">Curso</label>
                    <SegmentedControl
                        value={localFormData.curso}
                        onChange={val => setLocalFormData({ ...localFormData, curso: val })}
                        options={CURSOS.map(c => ({ label: c.nome, value: c.id }))}
                        className="h-12"
                    />
                </div>
                <div className="grid grid-cols-1 gap-4">
                    <div className="space-y-2">
                        <label className="text-[8px] font-bold text-apple-gray uppercase tracking-widest ml-1 pl-1">Período</label>
                        <SegmentedControl
                            value={(localFormData.periodo === 2) ? 1 : (localFormData.periodo || 1)}
                            onChange={val => setLocalFormData({ ...localFormData, periodo: val })}
                            options={[
                                { label: "Diurno", value: 1 },
                                { label: "Noturno", value: 3 }
                            ]}
                            className="h-12"
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-[8px] font-bold text-apple-gray uppercase tracking-widest ml-1 pl-1">Semestre</label>
                        <SegmentedControl
                            value={localFormData.semestre}
                            onChange={val => setLocalFormData({ ...localFormData, semestre: val })}
                            options={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(s => ({ label: `${s}º`, value: s }))}
                            className="overflow-x-auto"
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-[8px] font-bold text-apple-gray uppercase tracking-widest ml-1 pl-1">Dias Permitidos</label>
                        <div className="flex flex-wrap gap-2 px-1">
                            {[
                                { id: 1, label: 'Seg' },
                                { id: 2, label: 'Ter' },
                                { id: 3, label: 'Qua' },
                                { id: 4, label: 'Qui' },
                                { id: 5, label: 'Sex' },
                                { id: 6, label: 'Sáb' },
                                { id: 0, label: 'Dom' },
                            ].map(day => (
                                <button
                                    key={day.id}
                                    type="button"
                                    onClick={() => {
                                        const current = localFormData.diasPermitidos || [0,1,2,3,4,5,6];
                                        if (current.includes(day.id)) {
                                            setLocalFormData({ ...localFormData, diasPermitidos: current.filter(d => d !== day.id) });
                                        } else {
                                            setLocalFormData({ ...localFormData, diasPermitidos: [...current, day.id].sort() });
                                        }
                                    }}
                                    className={`px-3 py-2 rounded-xl text-xs font-bold transition-colors ${
                                        (localFormData.diasPermitidos || [0,1,2,3,4,5,6]).includes(day.id)
                                            ? 'bg-[#007AFF] text-white shadow-md shadow-blue-500/20'
                                            : 'bg-black/5 text-apple-gray'
                                    }`}
                                >
                                    {day.label}
                                </button>
                            ))}
                        </div>
                    </div>
                    <PremiumInput
                        label="Próximo Vencimento"
                        mask="date"
                        value={isoToBr(localFormData.proximoVencimento || '')}
                        onChange={e => setLocalFormData({ ...localFormData, proximoVencimento: brToIso(e.target.value) })}
                        placeholder="DD/MM/AAAA"
                        className="text-xs font-bold"
                    />
                </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-gray-100 dark:border-white/5">
                <div className="flex items-center justify-between ml-1 pl-1">
                    <p className="text-[10px] font-black text-apple-gray uppercase tracking-[0.2em]">Veículos</p>
                    <button
                        onClick={() => setLocalFormData({
                            ...localFormData,
                            veiculos: [...(localFormData.veiculos || []), { placa: '', tipo: 2 }]
                        })}
                        className="text-apple-blue text-[10px] font-black uppercase flex items-center gap-1"
                    >
                        <Plus size={12} /> Novo
                    </button>
                </div>
                <div className="space-y-2">
                    {localFormData.veiculos?.map((v, i) => (
                        <div key={i} className="flex flex-col gap-3 p-4 bg-[var(--apple-card-bg)] rounded-3xl border border-black/5">
                            <div className="flex items-center gap-3">
                                    <PremiumInput
                                        value={v.placa}
                                        onChange={e => {
                                            if (v.tipo === 3) return;
                                            const newVeiculos = [...(localFormData.veiculos || [])];
                                            newVeiculos[i].placa = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
                                            setLocalFormData({ ...localFormData, veiculos: newVeiculos });
                                            setPlateErrors({ ...plateErrors, [i]: false });
                                        }}
                                        mask={v.tipo === 3 ? undefined : "plate"}
                                        className={clsx("text-sm font-black tracking-widest text-center", v.tipo === 3 && "opacity-50")}
                                        placeholder={v.tipo === 3 ? "PLACA GERADA" : "PLACA"}
                                        error={plateErrors[i]}
                                        valid={v.tipo === 3 || validatePlate(v.placa)}
                                        readOnly={v.tipo === 3}
                                        onShakeEnd={() => setPlateErrors({ ...plateErrors, [i]: false })}
                                        required
                                    />
                                <button
                                    onClick={() => {
                                        const newVeiculos = localFormData.veiculos?.filter((_, idx) => idx !== i);
                                        setLocalFormData({ ...localFormData, veiculos: newVeiculos });
                                    }}
                                    className="p-3 text-red-500 bg-red-500/10 rounded-2xl active:scale-90 transition-transform"
                                >
                                    <Trash2 size={18} />
                                </button>
                            </div>
                            <SegmentedControl
                                value={v.tipo}
                                onChange={val => {
                                    const newVeiculos = [...(localFormData.veiculos || [])];
                                    newVeiculos[i].tipo = val;
                                    
                                    // Se mudar para bicicleta e não tiver placa no padrão BIK, gera uma
                                    if (val === 3 && !v.placa.startsWith('BIK')) {
                                        const randomDigits = Math.floor(1000 + Math.random() * 9000);
                                        newVeiculos[i].placa = `BIK${randomDigits}`;
                                    }
                                    
                                    setLocalFormData({ ...localFormData, veiculos: newVeiculos });
                                }}
                                options={[
                                    { label: <div className="flex items-center justify-center gap-1"><Car size={14}/><span>Carros</span></div>, value: 2 },
                                    { label: <div className="flex items-center justify-center gap-1"><Bike size={14}/><span>Moto</span></div>, value: 1 },
                                    { label: <div className="flex items-center justify-center gap-1"><Bike size={14}/><span>Bike</span></div>, value: 3 }
                                ]}
                            />
                        </div>
                    ))}
                    {(!localFormData.veiculos || localFormData.veiculos.length === 0) && (
                        <p className="text-[10px] text-center py-4 text-apple-lightGray font-medium italic">Nenhum veículo</p>
                    )}
                </div>
            </div>

            <div className="pt-6 pb-4">
                <HapticButton
                    onClick={() => onSave(localFormData)}
                    disabled={isSaving}
                    className="w-full h-14 bg-[#007AFF] !text-white shadow-lg shadow-blue-500/30 rounded-2xl font-black text-sm uppercase tracking-[0.1em] active:scale-[0.98] transition-all"
                >
                    {isSaving ? 'Salvando...' : (localFormData.id ? 'Salvar Alterações' : 'Finalizar Cadastro')}
                </HapticButton>
            </div>
        </div>
    );
};
