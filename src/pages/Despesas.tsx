import React, { useState, useMemo } from 'react';
import { useExpenses, type Expense } from '../hooks/useExpenses';
import { ArrowLeft, Plus, DollarSign, Calendar, CheckCircle2, Circle, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { HapticButton } from '../components/ui/HapticButton';
import { GlassCard } from '../components/ui/GlassCard';
import { BottomDrawer } from '../components/ui/BottomDrawer';
import { useDynamicIsland } from '../components/ui/DynamicIsland';
import { Skeleton } from '../components/ui/Skeleton';
import { SegmentedControl } from '../components/ui/SegmentedControl';

export const Despesas: React.FC = () => {
    const navigate = useNavigate();
    const { showIsland } = useDynamicIsland();
    
    const now = new Date();
    const [month, setMonth] = useState(now.getMonth() + 1);
    const [year, setYear] = useState(now.getFullYear());
    
    const { useExpensesQuery, addExpense, markAsPaid, deleteExpense } = useExpenses(month, year);
    const { data: expenses, isLoading } = useExpensesQuery();
    
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [formData, setFormData] = useState<Partial<Expense>>({});
    
    const totalDespesas = useMemo(() => {
        if (!expenses) return 0;
        return expenses.reduce((acc, curr) => acc + curr.value, 0);
    }, [expenses]);
    
    const handleOpenForm = () => {
        setFormData({
            description: '',
            value: 0,
            type: 2,
            category: 'Geral',
            referenceMonth: month,
            referenceYear: year,
            dueDate: new Date().toISOString().split('T')[0],
            status: 0
        });
        setIsFormOpen(true);
    };
    
    const handleSave = async () => {
        if (!formData.description || !formData.value) {
            showIsland('error', 'Campos Inválidos', 'Preencha descrição e valor');
            return;
        }
        
        try {
            await addExpense.mutateAsync(formData as Expense);
            setIsFormOpen(false);
            showIsland('success', 'Salvo', 'Despesa registrada com sucesso');
        } catch (error) {
            showIsland('error', 'Erro', 'Falha ao salvar despesa');
        }
    };
    
    const handleMarkAsPaid = async (e: React.MouseEvent, id: string) => {
        e.stopPropagation();
        try {
            await markAsPaid.mutateAsync(id);
            showIsland('success', 'Pago', 'Despesa marcada como paga');
        } catch (error) {
            showIsland('error', 'Erro', 'Falha ao atualizar despesa');
        }
    };

    const handleDelete = async (e: React.MouseEvent, id: string) => {
        e.stopPropagation();
        if (!window.confirm("Excluir esta despesa?")) return;
        try {
            await deleteExpense.mutateAsync(id);
            showIsland('success', 'Excluído', 'Despesa removida');
        } catch (error) {
            showIsland('error', 'Erro', 'Falha ao excluir despesa');
        }
    };

    return (
        <div className="flex flex-col h-full overflow-hidden bg-apple-bg">
            <header className="shrink-0 sticky top-0 z-20 flex flex-col material-vibrant pt-4 pb-2 px-4 border-b border-black/[0.08] dark:border-white/10 space-y-4">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => navigate(-1)}
                            className="p-2 rounded-full bg-apple-bg dark:bg-white/5 text-apple-blue shadow-sm active:scale-90 transition-transform"
                        >
                            <ArrowLeft size={20} />
                        </button>
                        <h1 className="text-2xl font-black tracking-tight text-apple-text">Despesas</h1>
                    </div>
                    <HapticButton
                        onClick={handleOpenForm}
                        className="w-10 h-10 rounded-full bg-apple-blue text-white flex items-center justify-center shadow-lg shadow-apple-blue/20 active:scale-90 transition-transform"
                    >
                        <Plus size={24} />
                    </HapticButton>
                </div>
                
                <div className="flex items-center justify-between px-1">
                    <div className="flex gap-2">
                        <select 
                            value={month} 
                            onChange={(e) => setMonth(Number(e.target.value))}
                            className="bg-[var(--apple-card-bg)] text-sm font-bold p-2 rounded-xl outline-none border-none text-apple-text"
                        >
                            {Array.from({length: 12}).map((_, i) => (
                                <option key={i+1} value={i+1}>{new Date(0, i).toLocaleString('pt-BR', { month: 'long' }).toUpperCase()}</option>
                            ))}
                        </select>
                        <select 
                            value={year} 
                            onChange={(e) => setYear(Number(e.target.value))}
                            className="bg-[var(--apple-card-bg)] text-sm font-bold p-2 rounded-xl outline-none border-none text-apple-text"
                        >
                            {[year-1, year, year+1].map(y => (
                                <option key={y} value={y}>{y}</option>
                            ))}
                        </select>
                    </div>
                    <div className="text-right">
                        <p className="text-[10px] font-black text-apple-gray uppercase tracking-widest">Total</p>
                        <p className="text-lg font-black text-red-500">R$ {totalDespesas.toFixed(2)}</p>
                    </div>
                </div>
            </header>

            <section className="flex-1 overflow-y-auto scrollbar-hide px-4 pt-4 pb-40 space-y-3">
                {isLoading ? (
                    [1, 2, 3].map(i => (
                        <GlassCard key={i} className="flex items-center gap-4 p-4">
                            <Skeleton className="w-10 h-10 rounded-xl" />
                            <div className="space-y-2 flex-1">
                                <Skeleton className="h-4 w-1/2" />
                                <Skeleton className="h-3 w-1/4" />
                            </div>
                        </GlassCard>
                    ))
                ) : expenses?.length === 0 ? (
                    <div className="text-center py-20 text-apple-gray">
                        <DollarSign size={48} className="mx-auto mb-4 opacity-20" />
                        <p className="font-bold text-sm">Nenhuma despesa registrada</p>
                    </div>
                ) : (
                    expenses?.map(expense => (
                        <GlassCard key={expense.id!} className="p-4 flex items-center justify-between group">
                            <div className="flex items-center gap-4">
                                <button 
                                    onClick={(e) => expense.status === 0 ? handleMarkAsPaid(e, expense.id!) : undefined}
                                    className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${
                                        expense.status === 1 
                                            ? 'bg-green-500/10 text-green-500' 
                                            : 'bg-apple-gray/10 text-apple-gray hover:bg-green-500/10 hover:text-green-500'
                                    }`}
                                >
                                    {expense.status === 1 ? <CheckCircle2 size={24} /> : <Circle size={24} />}
                                </button>
                                <div>
                                    <p className={`font-black uppercase tracking-tight text-sm ${expense.status === 1 ? 'line-through opacity-50 text-apple-text' : 'text-apple-text'}`}>
                                        {expense.description}
                                    </p>
                                    <div className="flex items-center gap-2 mt-0.5">
                                        <span className="text-[10px] font-bold text-apple-gray uppercase flex items-center gap-1">
                                            <Calendar size={10} /> {expense.dueDate.split('-').reverse().join('/')}
                                        </span>
                                        <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${expense.type === 1 ? 'bg-purple-500/10 text-purple-500' : 'bg-apple-blue/10 text-apple-blue'}`}>
                                            {expense.type === 1 ? 'Fixa' : 'Ocasional'}
                                        </span>
                                    </div>
                                </div>
                            </div>
                            <div className="flex flex-col items-end gap-2">
                                <span className={`font-black text-sm ${expense.status === 1 ? 'opacity-50 text-apple-text' : 'text-red-500'}`}>
                                    R$ {expense.value.toFixed(2)}
                                </span>
                                <button 
                                    onClick={(e) => handleDelete(e, expense.id!)}
                                    className="p-1.5 text-apple-gray/40 hover:text-red-500 transition-colors"
                                >
                                    <Trash2 size={14} />
                                </button>
                            </div>
                        </GlassCard>
                    ))
                )}
            </section>

            <BottomDrawer
                open={isFormOpen}
                onOpenChange={setIsFormOpen}
                title="Nova Despesa"
            >
                <div className="space-y-4 py-2">
                    <div className="space-y-1">
                        <label className="text-[10px] font-black text-apple-gray uppercase tracking-widest ml-1">Descrição</label>
                        <input
                            type="text"
                            value={formData.description || ''}
                            onChange={e => setFormData({...formData, description: e.target.value})}
                            className="w-full h-12 bg-black/5 dark:bg-white/5 rounded-2xl px-4 font-bold text-sm outline-none focus:ring-2 focus:ring-apple-blue/50 text-apple-text"
                            placeholder="Ex: Conta de Luz"
                        />
                    </div>
                    
                    <div className="space-y-1">
                        <label className="text-[10px] font-black text-apple-gray uppercase tracking-widest ml-1">Valor (R$)</label>
                        <input
                            type="number"
                            inputMode="decimal"
                            step="0.01"
                            value={formData.value || ''}
                            onChange={e => setFormData({...formData, value: parseFloat(e.target.value) || 0})}
                            className="w-full h-12 bg-black/5 dark:bg-white/5 rounded-2xl px-4 font-black text-lg outline-none focus:ring-2 focus:ring-apple-blue/50 text-apple-text"
                            placeholder="0.00"
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-apple-gray uppercase tracking-widest ml-1">Vencimento</label>
                            <input
                                type="date"
                                value={formData.dueDate || ''}
                                onChange={e => setFormData({...formData, dueDate: e.target.value})}
                                className="w-full h-12 bg-black/5 dark:bg-white/5 rounded-2xl px-4 font-bold text-sm outline-none focus:ring-2 focus:ring-apple-blue/50 text-apple-text [color-scheme:light] dark:[color-scheme:dark]"
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-apple-gray uppercase tracking-widest ml-1">Tipo</label>
                            <SegmentedControl
                                value={formData.type || 2}
                                onChange={v => setFormData({...formData, type: v as 1|2})}
                                options={[{label: 'Fixa', value: 1}, {label: 'Ocasional', value: 2}]}
                                className="h-12"
                            />
                        </div>
                    </div>

                    <HapticButton
                        onClick={handleSave}
                        className="w-full h-14 mt-4 bg-apple-blue text-white font-black text-sm uppercase tracking-wider rounded-2xl shadow-xl shadow-apple-blue/20"
                    >
                        Salvar Despesa
                    </HapticButton>
                </div>
            </BottomDrawer>
        </div>
    );
};
export default Despesas;
