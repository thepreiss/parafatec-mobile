import { useCallback } from 'react';
import { collection, addDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../store/AuthContext';

export interface AuditLog {
    id?: string;
    timestamp: number;
    app: 'admin' | 'mobile' | 'pos';
    usuarioEmail: string;
    acao: 'CREATE' | 'UPDATE' | 'DELETE' | 'LOGIN' | 'LOGIN_FAIL';
    entidade: 'pagamento' | 'mensalista' | 'despesa' | 'configuracao' | 'patio' | 'auth';
    entidadeId: string;
    resumo: string;
    detalhes?: string;
    userAgent?: string;
    timezone?: string;
}

export const useAudit = () => {
    const { user, isDemo } = useAuth();

    const getCollectionName = (base: string) => isDemo ? `${base}_demo` : base;

    const logAction = useCallback(async (
        acao: AuditLog['acao'],
        entidade: AuditLog['entidade'],
        entidadeId: string,
        resumo: string,
        detalhes?: any,
        overrideEmail?: string
    ) => {
        const email = overrideEmail || user?.email;
        if (!email) return;

        try {
            const auditColl = getCollectionName('auditoria');
            
            const newLog: any = {
                timestamp: Date.now(),
                app: 'mobile',
                usuarioEmail: email,
                acao,
                entidade,
                entidadeId,
                resumo,
                userAgent: navigator.userAgent,
                timezone: Intl.DateTimeFormat().resolvedOptions().timeZone
            };

            if (detalhes) {
                newLog.detalhes = typeof detalhes === 'string' ? detalhes : JSON.stringify(detalhes);
            }

            await addDoc(collection(db, auditColl), newLog);
        } catch (err) {
            console.error("Mobile Audit Logging Error:", err);
        }
    }, [user, isDemo]);

    return { logAction };
};
