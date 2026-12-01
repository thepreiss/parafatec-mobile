import { useQuery } from '@tanstack/react-query';
import { 
    collection, 
    query, 
    where, 
    getDocs
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../store/AuthContext';
import type { Mensalista } from './useParkingData';

export interface ReportStats {
    total_diaristas: number;
    valor_diaristas: number;
    total_mensalistas: number; // Count of payments
    valor_mensalistas: number;
    total_mensalistas_ativos: number; // Entries in patio
    count_pagamentos_mensalistas: number; // Successful payments
    valor_diurno: number;
    valor_noturno: number;
    total_valor: number;
    periodo: string;
    error?: string;
}

export interface MonthlyStats {
    mes: number; // 0-11
    total_valor: number;
    count_diaristas: number;
    diaristas_diurno: number;
    diaristas_noturno: number;
}

export const useReports = () => {
    const { isDemo } = useAuth();

    const getCollectionName = (base: string) => isDemo ? `${base}_demo` : base;

    // Fetch annual stats (month by month)
    const useAnnualStats = () => {
        return useQuery({
            queryKey: ['annualStats', isDemo],
            queryFn: async () => {
                const now = new Date();
                const currentYear = now.getFullYear();
                const startTime = new Date(currentYear, 0, 1).getTime();

                const q = query(
                    collection(db, getCollectionName('patio_diarias')),
                    where('saidaTimestamp', '>=', startTime)
                );

                const snapshot = await getDocs(q);
                const mensal: Record<number, MonthlyStats> = {};

                // 1. Process Diaristas
                snapshot.docs.forEach(doc => {
                    const data = doc.data();
                    const isPaid = data.isPago === true || data.pago === true;
                    if (!isPaid) return;

                    const saidaTs = data.saidaTimestamp || 0;
                    if (!saidaTs) return;

                    const saidaDate = new Date(saidaTs);
                    const mes = saidaDate.getMonth();

                    if (!mensal[mes]) {
                        mensal[mes] = {
                            mes,
                            total_valor: 0,
                            count_diaristas: 0,
                            diaristas_diurno: 0,
                            diaristas_noturno: 0
                        };
                    }

                    const valor = data.valorCobrado || 0;
                    
                    const hasMensalistaId = data.mensalIstaIdRef || data.mensalistaIdRef || data.mensalistaId;
                    
                    if (!hasMensalistaId) {
                        mensal[mes].total_valor += valor;
                        mensal[mes].count_diaristas++;
                        const period = data.entryPeriod || data.periodo || 1;
                        if (period === 3) {
                            mensal[mes].diaristas_noturno++;
                        } else {
                            mensal[mes].diaristas_diurno++;
                        }
                    }
                    // Mensalistas in patio don't add to total_valor here because their revenue
                    // comes from the 'pagamentos' subcollection processed below.
                });

                // 2. Process Mensalista Payments
                const mensalistasSnap = await getDocs(collection(db, getCollectionName('mensalistas')));
                for (const mDoc of mensalistasSnap.docs) {
                    const paymentsSnap = await getDocs(collection(db, getCollectionName('mensalistas'), mDoc.id, 'pagamentos'));
                    paymentsSnap.docs.forEach(pDoc => {
                        const pData = pDoc.data();
                        const pDateTs = pData.timestamp || (pData.dataPagamento ? parseDateStr(pData.dataPagamento) : 0);
                        
                        if (pDateTs >= startTime) {
                            const pDate = new Date(pDateTs);
                            const mes = pDate.getMonth();

                            if (!mensal[mes]) {
                                mensal[mes] = { mes, total_valor: 0, count_diaristas: 0, diaristas_diurno: 0, diaristas_noturno: 0 };
                            }
                            
                            const valor = pData.valorPago || 0;
                            const period = pData.periodoPaid || 1;
                            
                            mensal[mes].total_valor += valor;
                            
                            // Track counts for period-based annual breakdown if needed
                            if (period === 3) {
                                mensal[mes].diaristas_noturno += 0; // Mensalistas don't count as diaristas entries, but we keep the structure
                            } else {
                                mensal[mes].diaristas_diurno += 0;
                            }
                        }
                    });
                }

                return Object.values(mensal).sort((a, b) => a.mes - b.mes);
            },
            staleTime: 1000 * 60 * 60, // 1 hour
        });
    };

    // Helper to parse dd/MM/yyyy to timestamp
    const parseDateStr = (str: string): number => {
        try {
            const [d, m, y] = str.split('/').map(Number);
            return new Date(y, m - 1, d).getTime();
        } catch { return 0; }
    };

    // Fetch movement stats (Daily or Monthly)
    const getMovementStats = async (isMonth: boolean = false): Promise<ReportStats> => {
        try {
            const calendar = new Date();
            calendar.setHours(0, 0, 0, 0);
            
            if (isMonth) {
                calendar.setDate(1);
            }
            
            const startTime = calendar.getTime();

            // 1. Fetch Diaristas/Entries
            // To be accurate, we need vehicles that entered today/this month, 
            // AND vehicles that exited today/this month (but might have entered previously).
            const coll = collection(db, getCollectionName('patio_diarias'));
            
            const qEntradas = query(coll, where('entradaTimestamp', '>=', startTime));
            const qSaidas = query(coll, where('saidaTimestamp', '>=', startTime));
            
            const [entradasSnap, saidasSnap] = await Promise.all([getDocs(qEntradas), getDocs(qSaidas)]);

            const uniqueDocs = new Map();
            entradasSnap.docs.forEach(doc => uniqueDocs.set(doc.id, doc.data()));
            saidasSnap.docs.forEach(doc => uniqueDocs.set(doc.id, doc.data()));

            let diaristasCount = 0;
            let valorDiaristas = 0;
            let mensalistasAtivosCount = 0;
            let countPagamentosMensalistas = 0;
            let valorMensalistas = 0;
            let valorDiurno = 0;
            let valorNoturno = 0;

            uniqueDocs.forEach((data) => {
                const hasMensalistaId = data.mensalIstaIdRef || data.mensalistaIdRef || data.mensalistaId;
                
                // Only count as "entry" if it actually entered in this period
                const entradaTs = data.entradaTimestamp || 0;
                if (entradaTs >= startTime) {
                    if (!hasMensalistaId) {
                        diaristasCount++;
                    } else {
                        mensalistasAtivosCount++;
                    }
                }

                // Revenue is only counted if it was paid AND exited in this period (Cash Basis)
                const isPaid = data.isPago === true || data.pago === true;
                const saidaTs = data.saidaTimestamp || 0;
                
                if (isPaid && saidaTs >= startTime) {
                    const valor = data.valorCobrado || 0;
                    const period = data.entryPeriod || data.periodo || 1;
                    
                    if (!hasMensalistaId) {
                        valorDiaristas += valor;
                    }

                    if (period === 3) {
                        valorNoturno += valor;
                    } else {
                        valorDiurno += valor;
                    }
                }
            });

            // 2. Fetch Mensalista Payments
            const mensalistasSnap = await getDocs(collection(db, getCollectionName('mensalistas')));
            for (const mDoc of mensalistasSnap.docs) {
                const paymentsSnap = await getDocs(collection(db, getCollectionName('mensalistas'), mDoc.id, 'pagamentos'));
                paymentsSnap.docs.forEach(pDoc => {
                    const pData = pDoc.data();
                    const pDateTs = pData.timestamp || (pData.dataPagamento ? parseDateStr(pData.dataPagamento) : 0);
                    
                    if (pDateTs >= startTime) {
                        const valor = pData.valorPago || 0;
                        
                        // Determine period automatically based on timestamp (06h-18h = Diurno, 18h-06h = Noturno)
                        const paymentHour = new Date(pDateTs).getHours();
                        const isNoturno = paymentHour >= 18 || paymentHour < 6;
                        
                        countPagamentosMensalistas++;
                        valorMensalistas += valor;

                        if (isNoturno) {
                            valorNoturno += valor;
                        } else {
                            valorDiurno += valor;
                        }
                    }
                });
            }

            return {
                total_diaristas: diaristasCount,
                valor_diaristas: valorDiaristas,
                total_mensalistas: countPagamentosMensalistas,
                valor_mensalistas: valorMensalistas,
                total_mensalistas_ativos: mensalistasAtivosCount,
                count_pagamentos_mensalistas: countPagamentosMensalistas,
                valor_diurno: valorDiurno,
                valor_noturno: valorNoturno,
                total_valor: valorDiurno + valorNoturno,
                periodo: isMonth ? "Mês" : "Dia"
            };
        } catch (e: any) {
            return {
                total_diaristas: 0,
                valor_diaristas: 0,
                total_mensalistas: 0,
                valor_mensalistas: 0,
                total_mensalistas_ativos: 0,
                count_pagamentos_mensalistas: 0,
                total_valor: 0,
                valor_diurno: 0,
                valor_noturno: 0,
                periodo: "Erro",
                error: e.message
            };
        }
    };

    const getMensalistaStats = async () => {
        const snapshot = await getDocs(collection(db, getCollectionName('mensalistas')));
        const stats = {
            emDia: 0,
            emAtraso: 0,
            naoPago: 0,
            total: snapshot.size
        };

        snapshot.docs.forEach(doc => {
            const data = doc.data() as Mensalista;
            if (data.statusPagamento === 0) stats.emDia++;
            else if (data.statusPagamento === 1) stats.emAtraso++;
            else stats.naoPago++;
        });

        return stats;
    };

    // Reactive version of mensalista stats
    const useMensalistaStats = () => {
        return useQuery({
            queryKey: ['mensalistaStats', isDemo],
            queryFn: getMensalistaStats,
            staleTime: 1000 * 60 * 5, // 5 minutes (fallback)
        });
    };

    return {
        useAnnualStats,
        getMovementStats,
        getMensalistaStats,
        useMensalistaStats
    };
};
