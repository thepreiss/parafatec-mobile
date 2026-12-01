import React, { useState } from 'react';
import { useParkingData, type Notice } from '../hooks/useParkingData';
import { ArrowLeft, Plus, Megaphone, Trash2, Edit2, Calendar, CheckCircle2, Circle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { HapticButton } from '../components/ui/HapticButton';
import { GlassCard } from '../components/ui/GlassCard';
import { BottomDrawer } from '../components/ui/BottomDrawer';
import { useDynamicIsland } from '../components/ui/DynamicIsland';
import { Skeleton } from '../components/ui/Skeleton';
import { useAuth } from '../store/AuthContext';

export const Avisos: React.FC = () => {
    const navigate = useNavigate();
    const { showIsland } = useDynamicIsland();
    const { useNotices, addNotice, updateNotice, deleteNotice } = useParkingData();
    const { data: notices, isLoading } = useNotices();
    const { user } = useAuth();
    
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [formData, setFormData] = useState<Partial<Notice>>({});
    
    const handleOpenForm = (n?: Notice) => {
        if (document.activeElement instanceof HTMLElement) {
            document.activeElement.blur();
        }
        if (n) {
            setFormData({ ...n });
        } else {
            const now = new Date();
            const day = String(now.getDate()).padStart(2, '0');
            const month = String(now.getMonth() + 1).padStart(2, '0');
            setFormData({
                titulo: '',
                mensagem: '',
                data: `${day}/${month}`,
                ativo: true,
                timestamp: now.getTime()
            });
        }
        setIsFormOpen(true);
    };
    
    const handleSave = async () => {
        if (!formData.titulo || !formData.mensagem) {
            showIsland('error', 'Campos Inválidos', 'Preencha título e mensagem');
            return;
        }
        
        try {
            if (formData.id) {
                await updateNotice.mutateAsync({ ...formData, id: formData.id } as Notice & { id: string });
                showIsland('success', 'Atualizado', 'Aviso atualizado com sucesso');
            } else {
                await addNotice.mutateAsync(formData as Omit<Notice, 'id'>);
                showIsland('success', 'Criado', 'Novo aviso publicado');
            }
            setIsFormOpen(false);
        } catch (error) {
            showIsland('error', 'Erro', 'Falha ao salvar o aviso');
        }
    };
    
    const handleDelete = async (e: React.MouseEvent, id: string) => {
        e.stopPropagation();
        if (!window.confirm("Excluir este aviso definitivamente?")) return;
        try {
            await deleteNotice.mutateAsync(id);
            showIsland('success', 'Excluído', 'Aviso removido');
        } catch (error) {
            showIsland('error', 'Erro', 'Falha ao excluir o aviso');
        }
    };

    const toggleStatus = async (e: React.MouseEvent, notice: Notice) => {
        e.stopPropagation();
        try {
            await updateNotice.mutateAsync({ ...notice, ativo: !notice.ativo } as Notice & { id: string });
            showIsland('success', notice.ativo ? 'Inativado' : 'Ativado', 'Status atualizado');
        } catch (error) {
            showIsland('error', 'Erro', 'Falha ao atualizar status');
        }
    };

    return (
        <div className="flex flex-col h-full overflow-hidden bg-apple-bg">
            <header className="shrink-0 sticky top-0 z-20 flex flex-col material-vibrant pt-4 pb-4 px-4 border-b border-black/[0.08] dark:border-white/10 space-y-4">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => navigate(-1)}
                            className="p-2 rounded-full bg-apple-bg dark:bg-white/5 text-apple-blue shadow-sm active:scale-90 transition-transform"
                        >
                            <ArrowLeft size={20} />
                        </button>
                        <h1 className="text-2xl font-black tracking-tight text-apple-text">Mural de Avisos</h1>
                    </div>
                    {user?.email === 'admin@example.com' && (
                        <HapticButton
                            onClick={() => handleOpenForm()}
                            className="w-10 h-10 rounded-full bg-apple-blue text-white flex items-center justify-center shadow-lg shadow-apple-blue/20 active:scale-90 transition-transform"
                        >
                            <Plus size={24} />
                        </HapticButton>
                    )}
                </div>
            </header>

            <section className="flex-1 overflow-y-auto scrollbar-hide px-4 pt-4 pb-40 space-y-4">
                {isLoading ? (
                    [1, 2, 3].map(i => (
                        <GlassCard key={i} className="flex flex-col gap-2 p-4">
                            <Skeleton className="h-5 w-1/2" />
                            <Skeleton className="h-4 w-full" />
                            <Skeleton className="h-4 w-3/4" />
                        </GlassCard>
                    ))
                ) : notices?.length === 0 ? (
                    <div className="text-center py-20 text-apple-gray">
                        <Megaphone size={48} className="mx-auto mb-4 opacity-20" />
                        <p className="font-bold text-sm">Nenhum aviso publicado</p>
                    </div>
                ) : (
                    notices?.map(notice => (
                        <GlassCard 
                            key={notice.id!} 
                            className={`p-5 flex flex-col relative overflow-hidden tap-feedback transition-all ${
                                notice.ativo ? 'border-apple-blue/30' : 'opacity-60 border-transparent grayscale-[30%]'
                            }`}
                            onClick={() => user?.email === 'admin@example.com' ? handleOpenForm(notice) : null}
                        >
                            {/* Decorative Background */}
                            <div className="absolute top-0 right-0 p-4 opacity-[0.03] dark:opacity-[0.05] pointer-events-none">
                                <Megaphone size={80} />
                            </div>

                            <div className="flex items-start justify-between z-10">
                                <h3 className="text-lg font-black tracking-tight text-apple-text pr-8">{notice.titulo}</h3>
                                {user?.email === 'admin@example.com' && (
                                    <button 
                                        onClick={(e) => toggleStatus(e, notice)}
                                        className={`absolute top-4 right-4 p-1.5 rounded-full backdrop-blur-md active:scale-90 transition-all ${
                                            notice.ativo 
                                                ? 'bg-apple-blue/10 text-apple-blue' 
                                                : 'bg-apple-gray/10 text-apple-gray'
                                        }`}
                                    >
                                        {notice.ativo ? <CheckCircle2 size={16} /> : <Circle size={16} />}
                                    </button>
                                )}
                            </div>

                            <div className="flex items-center gap-2 mt-1 mb-3 z-10 text-[10px] font-bold text-apple-gray uppercase tracking-widest">
                                <span className="flex items-center gap-1">
                                    <Calendar size={12} /> {notice.data}
                                </span>
                                <span>•</span>
                                <span className={notice.ativo ? 'text-apple-blue' : 'text-apple-gray'}>
                                    {notice.ativo ? 'Em Exibição' : 'Oculto'}
                                </span>
                            </div>

                            <p className="text-sm font-medium text-apple-gray leading-relaxed z-10 whitespace-pre-wrap">
                                {notice.mensagem}
                            </p>

                            {user?.email === 'admin@example.com' && (
                                <div className="flex justify-end gap-2 mt-4 pt-4 border-t border-black/5 dark:border-white/5 z-10">
                                    <button 
                                        onClick={(e) => { e.stopPropagation(); handleOpenForm(notice); }}
                                        className="p-2 text-apple-blue/70 hover:text-apple-blue active:scale-90 transition-all"
                                    >
                                        <Edit2 size={18} />
                                    </button>
                                    <button 
                                        onClick={(e) => handleDelete(e, notice.id!)}
                                        className="p-2 text-red-500/70 hover:text-red-500 active:scale-90 transition-all"
                                    >
                                        <Trash2 size={18} />
                                    </button>
                                </div>
                            )}
                        </GlassCard>
                    ))
                )}
            </section>

            {user?.email === 'admin@example.com' && (
                <BottomDrawer
                    open={isFormOpen}
                    onOpenChange={setIsFormOpen}
                    title={formData.id ? "Editar Aviso" : "Novo Aviso"}
                >
                    <div className="space-y-4 py-2">
                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-apple-gray uppercase tracking-widest ml-1">Título do Aviso</label>
                            <input
                                type="text"
                                value={formData.titulo || ''}
                                onChange={e => setFormData({...formData, titulo: e.target.value})}
                                className="w-full h-12 bg-black/5 dark:bg-white/5 rounded-2xl px-4 font-bold text-sm outline-none focus:ring-2 focus:ring-apple-blue/50 text-apple-text"
                                placeholder="Ex: Manutenção no pátio amanhã"
                            />
                        </div>
                        
                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-apple-gray uppercase tracking-widest ml-1">Mensagem</label>
                            <textarea
                                value={formData.mensagem || ''}
                                onChange={e => setFormData({...formData, mensagem: e.target.value})}
                                className="w-full h-32 bg-black/5 dark:bg-white/5 rounded-2xl p-4 font-medium text-sm outline-none focus:ring-2 focus:ring-apple-blue/50 text-apple-text resize-none"
                                placeholder="Digite a mensagem completa..."
                            />
                        </div>

                        <div className="flex items-center justify-between p-4 bg-black/5 dark:bg-white/5 rounded-2xl">
                            <div>
                                <p className="font-bold text-sm text-apple-text">Publicar Imediatamente</p>
                                <p className="text-[10px] font-medium text-apple-gray uppercase mt-0.5">Visível para usuários nos totens</p>
                            </div>
                            <button
                                onClick={() => setFormData({...formData, ativo: !formData.ativo})}
                                className={`w-12 h-6 rounded-full transition-colors relative ${formData.ativo ? 'bg-apple-blue' : 'bg-black/20 dark:bg-white/20'}`}
                            >
                                <div className={`w-5 h-5 rounded-full bg-white absolute top-0.5 transition-transform ${formData.ativo ? 'translate-x-6' : 'translate-x-0.5'}`} />
                            </button>
                        </div>

                        <HapticButton
                            onClick={handleSave}
                            className="w-full h-14 mt-4 bg-apple-blue text-white font-black text-sm uppercase tracking-wider rounded-2xl shadow-xl shadow-apple-blue/20"
                        >
                            {formData.id ? "Salvar Alterações" : "Publicar Aviso"}
                        </HapticButton>
                    </div>
                </BottomDrawer>
            )}
        </div>
    );
};
export default Avisos;
