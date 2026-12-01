import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { collection, query, orderBy, getDocs, doc, setDoc, deleteDoc, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../store/AuthContext';

export interface Expense {
    id?: string;
    description: string;
    value: number;
    type: 1 | 2; // 1: Fixa, 2: Ocasional
    category: string;
    referenceMonth: number;
    referenceYear: number;
    dueDate: string; // ISO YYYY-MM-DD
    status: 0 | 1; // 0: Pendente, 1: Pago
    paymentDate?: string;
    createdAt?: string;
}

export const useExpenses = (month?: number, year?: number) => {
    const { user, isDemo } = useAuth();
    const queryClient = useQueryClient();
    
    const getCollection = () => isDemo ? 'despesas_demo' : 'despesas';

    const useExpensesQuery = () => useQuery({
        queryKey: ['expenses', month, year, isDemo],
        queryFn: async () => {
            if (!user) return [];
            const coll = getCollection();
            let constraints: any[] = [orderBy('dueDate', 'desc')];
            // Since we don't have composite indexes guaranteed for month/year in Mobile, 
            // we'll filter client-side for simplicity.
            
            const q = query(collection(db, coll), ...constraints);
            const snapshot = await getDocs(q);
            let expenses = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Expense));
            
            if (month) expenses = expenses.filter(e => e.referenceMonth === month);
            if (year) expenses = expenses.filter(e => e.referenceYear === year);
            
            return expenses;
        },
        enabled: !!user
    });

    const addExpense = useMutation({
        mutationFn: async (expense: Expense) => {
            const coll = getCollection();
            const newDocRef = doc(collection(db, coll));
            await setDoc(newDocRef, { ...expense, createdAt: new Date().toISOString() });
            return { id: newDocRef.id, ...expense };
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['expenses'] });
            queryClient.invalidateQueries({ queryKey: ['annual_stats'] }); // Invalidate reports if they use expenses
        }
    });

    const updateExpense = useMutation({
        mutationFn: async (expense: Expense) => {
            if (!expense.id) throw new Error("No ID");
            const coll = getCollection();
            await updateDoc(doc(db, coll, expense.id), { ...expense });
            return expense;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['expenses'] });
        }
    });

    const deleteExpense = useMutation({
        mutationFn: async (id: string) => {
            const coll = getCollection();
            await deleteDoc(doc(db, coll, id));
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['expenses'] });
        }
    });

    const markAsPaid = useMutation({
        mutationFn: async (id: string) => {
            const coll = getCollection();
            await updateDoc(doc(db, coll, id), { 
                status: 1, 
                paymentDate: new Date().toISOString().split('T')[0] 
            });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['expenses'] });
        }
    });

    return {
        useExpensesQuery,
        addExpense,
        updateExpense,
        deleteExpense,
        markAsPaid
    };
};
