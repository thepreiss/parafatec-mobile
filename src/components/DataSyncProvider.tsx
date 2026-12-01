import React, { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../store/AuthContext';
import { type RegistroDiaria, type Mensalista } from '../hooks/useParkingData';

export const DataSyncProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const queryClient = useQueryClient();
    const { user, isDemo } = useAuth();

    useEffect(() => {
        // Only start listeners when authenticated
        if (!user) return;

        const getCollectionName = (base: string) => isDemo ? `${base}_demo` : base;
        
        const collectionName = getCollectionName('patio_diarias');
        const mensalistasName = getCollectionName('mensalistas');

        if (import.meta.env.DEV) {
            console.log(`[DataSync] Inciando listeners globais (${isDemo ? 'DEMO' : 'PROD'})`);
        }

        // 1. Pátio Listener (Active Registrations)
        // No orderBy here to avoid index requirements on demo collections
        const qPatio = query(
            collection(db, collectionName),
            where('status', '==', 0)
        );

        const unsubscribePatio = onSnapshot(qPatio, (snapshot) => {
            const regs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as RegistroDiaria))
                .sort((a, b) => b.entradaTimestamp - a.entradaTimestamp);
            
            queryClient.setQueryData(['registrations', 'active', isDemo], regs);
        }, (error) => {
            console.error("[DataSync] Pátio Listener Error:", error);
        });

        // 2. Mensalistas Listener
        const qMensalistas = collection(db, mensalistasName);
        const unsubscribeMensalistas = onSnapshot(qMensalistas, (snapshot) => {
            const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Mensalista));
            queryClient.setQueryData(['mensalistas', isDemo], data);
        }, (error) => {
            console.error("[DataSync] Mensalistas Listener Error:", error);
        });

        return () => {
            if (import.meta.env.DEV) {
                console.log("[DataSync] Parando listeners globais");
            }
            unsubscribePatio();
            unsubscribeMensalistas();
        };
    }, [user?.uid, isDemo, queryClient]);

    return <>{children}</>;
};
