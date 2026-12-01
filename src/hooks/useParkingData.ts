import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
    collection,
    query,
    where,
    getDocs,
    addDoc,
    updateDoc,
    setDoc,
    doc,
    onSnapshot,
    getDoc,
    deleteDoc,
    orderBy
} from 'firebase/firestore';
import { db, logAppEvent } from '../lib/firebase';
import { useAuth } from '../store/AuthContext';
import { useAudit } from './useAudit';
import { useEffect } from 'react';
import { encryptData, decryptData } from '../utils/encryption';

export interface RegistroDiaria {
    id: string;
    placa: string;
    veiculoTipo: number; // 1=Moto, 2=Carro, 3=Bicicleta
    entryPeriod: number; // 1=Manhã, 2=Tarde, 3=Noite
    entradaTimestamp: number;
    saidaTimestamp?: number | null;
    isPago: boolean;
    formaPagamento?: number | null; // 1=Dinheiro, 2=Pix, 3=CC, 4=CD
    valorCobrado?: number | null;
    mensalIstaIdRef?: string | null;
    metodoPagamento?: string | null; // Mobile-only friendly label
    capacete?: number | null;
    capacetes?: number[];
    status: number;
}

export interface Mensalista {
    id: string;
    nome: string;
    telefone?: string;
    celular: string;
    endereco?: string;
    numero?: string;
    bairro?: string;
    cidadeIbge?: number;   // IBGE municipality code
    dataInicio?: string;   // ISO date: YYYY-MM-DD
    curso: number;
    periodo: number;
    semestre: number;
    autoCadastro?: boolean;
    statusPagamento: number; // 0=Em dia, 1=Em atraso, 2=Não pago
    ultimaDataPagamento: string;
    ultimoValorPago?: number;
    proximoVencimento?: string;
    status?: string; // 'ativo', 'atrasado', 'inativo', 'isento'
    qrToken: string;
    veiculos: { placa: string; tipo: number }[];
    cpf?: string;
    dataNascimento?: string;
    diasPermitidos?: number[];
}

export interface PagamentoMensalista {
    id: string;
    mensalistaId: string;
    valorPago: number;
    dataPagamento: string;   // dd/MM/yyyy
    dataVencimento: string;  // dd/MM/yyyy (30 days ahead)
    formaPagamento: number;  // 1=Dinheiro, 2=Pix, 3=CC, 4=CD, 5=Isento
    mesReferencia: number;   // 1-12
    anoReferencia: number;
    periodoPaid: number;     // 1=Diurno, 3=Noturno
    observacoes: string;
    registradoPor: string;   // user email or display name
    timestamp?: number;      // Epoch timestamp for precise sorting
}

export interface UserPasskey {
    id: string;
    credentialId: string;
    publicKey: string;
    deviceName: string;
    createdAt: number;
}

export interface AceiteContrato {
    id?: string;
    contratoId: string;
    versaoContrato: number;
    aceitoEm: string;
    assinaturaBase64: string;
}

// Helper to parse dd/MM/yyyy to Date
const parseDateStr = (str: string): number => {
    try {
        const [d, m, y] = str.split('/').map(Number);
        return new Date(y, m - 1, d).getTime();
    } catch {
        return 0;
    }
};

export interface PrecoConfig {
    id: string;
    motoDiurno: number;
    motoNoturno: number;
    motoAdicional: number;
    carroDiurno: number;
    carroNoturno: number;
    carroAdicional: number;
    inicioNoturnoIsoFormat: string;
    mensalidadeMotoDiurno: number;
    mensalidadeMotoNoturno: number;
    mensalidadeBicicletaDiurno: number;
    mensalidadeBicicletaNoturno: number;
    mensalidadeCarroDiurno: number;
    mensalidadeCarroNoturno: number;
    cobrarMensalistaForaDoDia?: boolean;
    adicionalFimDeSemanaCarro?: number;
    diariaExtraMensalistaCarro?: number;
    adicionalFimDeSemanaMoto?: number;
    diariaExtraMensalistaMoto?: number;
    adicionalFimDeSemanaBicicleta?: number;
    diariaExtraMensalistaBicicleta?: number;
    vagasCapacete?: number;
    vagasBicicletaDiurno?: number;
    vagasBicicletaNoturno?: number;
    bicicletaDiurno?: number;
    bicicletaNoturno?: number;
    bicicletaAdicional?: number;
}

export interface Notice {
    id?: string;
    titulo: string;
    mensagem: string;
    data: string; // dd/MM
    ativo: boolean;
    timestamp: number;
}

export const useParkingData = () => {
    const queryClient = useQueryClient();
    const { isDemo, user } = useAuth();
    const { logAction } = useAudit();

    const getCollectionName = (base: string) => isDemo ? `${base}_demo` : base;
    
    // Resilient Transaction Wrapper
    const executeCriticalUpdate = async <T>(
        operation: () => Promise<T>,
        metadata: { action: string, plate?: string, timeoutMs?: number }
    ): Promise<T> => {
        const timeoutMs = metadata.timeoutMs || 10000;
        
        try {
            // Promise.race to enforce a hard timeout on Firestore operations
            const result = await Promise.race([
                operation(),
                new Promise<never>((_, reject) => 
                    setTimeout(() => reject(new Error('TIMEOUT')), timeoutMs)
                )
            ]);
            
            return result;
        } catch (err: any) {
            console.error(`[Resilience] Error during ${metadata.action}:`, err);
            
            if (err.message === 'TIMEOUT') {
                logAppEvent('transaction_timeout', { action: metadata.action, plate: metadata.plate });
                throw new Error('TIMEOUT');
            }
            
            // Basic retry logic for specific network errors
            if (err.code === 'unavailable' || err.code === 'deadline-exceeded') {
                logAppEvent('transaction_retry', { action: metadata.action, plate: metadata.plate });
                return await operation(); // One retry
            }
            
            throw err;
        }
    };

    // Real-time Active Registrations
    const useActiveRegistrations = () => {
        return useQuery({
            queryKey: ['registrations', 'active', isDemo],
            queryFn: async () => {
                const q = query(
                    collection(db, getCollectionName('patio_diarias')),
                    where('status', '==', 0)
                );
                const snapshot = await getDocs(q);
                return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as RegistroDiaria))
                    .sort((a, b) => b.entradaTimestamp - a.entradaTimestamp);
            },
            staleTime: Infinity, // Data is managed by onSnapshot in DataSyncProvider
        });
    };


    // Fetch Mensalistas with Dynamic Status Calculation
    const useMensalistas = () => useQuery({
        queryKey: ['mensalistas', isDemo],
        queryFn: async () => {
            const snapshot = await getDocs(collection(db, getCollectionName('mensalistas')));
            const today = new Date();
            today.setHours(0, 0, 0, 0);

            return snapshot.docs.map(doc => {
                const d = doc.data() as Mensalista;
                let statusPagamento = d.statusPagamento;
                
                // Dynamic Overwrite
                if (d.status === 'isento') {
                    statusPagamento = 0;
                } else if (!d.proximoVencimento) {
                    // Fallback se proximoVencimento estiver vazio (Cadastros antigos incompletos)
                    if (!d.ultimaDataPagamento) {
                        statusPagamento = 2; // Não Pago
                    } else {
                        const [day, month, year] = d.ultimaDataPagamento.split('/').map(Number);
                        const lastPay = new Date(year, month - 1, day);
                        const dueDate = new Date(lastPay);
                        dueDate.setDate(dueDate.getDate() + 30);
                        dueDate.setHours(23, 59, 59, 999);

                        statusPagamento = today.getTime() <= dueDate.getTime() ? 0 : 1;
                    }
                } else if (!d.ultimaDataPagamento) {
                    // Sem pagamentos registrados = Não Pago
                    statusPagamento = 2;
                } else {
                    // Usa a data Vencimento real cadastrada/salva para o mensalista
                    const [day, month, year] = d.proximoVencimento.split('/').map(Number);
                    const dueDate = new Date(year, month - 1, day);
                    dueDate.setHours(23, 59, 59, 999);
                    
                    statusPagamento = today.getTime() <= dueDate.getTime() ? 0 : 1;
                }

                const decryptedData = { ...d };
                if (decryptedData.cpf) decryptedData.cpf = decryptData(decryptedData.cpf);
                if (decryptedData.dataNascimento) decryptedData.dataNascimento = decryptData(decryptedData.dataNascimento);

                return { 
                    ...decryptedData, 
                    id: doc.id,
                    statusPagamento, 
                    status: d.status === 'removido' ? 'removido' : d.status === 'isento' ? 'isento' : (statusPagamento === 0 ? 'ativo' : (statusPagamento === 1 ? 'atrasado' : 'inativo'))
                } as Mensalista;
            });
        },
        staleTime: Infinity, // Data is managed by onSnapshot
    });

    // Fetch Mensalista Payment History (Real-time)
    const useMensalistaHistory = (mensalistaId: string | undefined) => {
        useEffect(() => {
            if (!mensalistaId) return;

            const q = query(
                collection(db, getCollectionName('mensalistas'), mensalistaId, 'pagamentos')
            );

            const unsubscribe = onSnapshot(q, (snap) => {
                const payments = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as PagamentoMensalista));
                const sorted = payments.sort((a, b) => {
                    const timeA = a.timestamp || parseDateStr(a.dataPagamento);
                    const timeB = b.timestamp || parseDateStr(b.dataPagamento);
                    return timeB - timeA;
                });
                queryClient.setQueryData(['mensalista_history', mensalistaId, isDemo], sorted);
            }, (error) => {
                console.error("Erro no listener de histórico de mensalistas:", error);
            });

            return () => unsubscribe();
        }, [mensalistaId, isDemo]);

        return useQuery({
            queryKey: ['mensalista_history', mensalistaId, isDemo],
            enabled: !!mensalistaId,
            staleTime: Infinity, // Data managed by onSnapshot
            queryFn: async () => {
                const q = query(
                    collection(db, getCollectionName('mensalistas'), mensalistaId!, 'pagamentos')
                );
                const snap = await getDocs(q);
                return snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as PagamentoMensalista))
                    .sort((a, b) => {
                        const timeA = a.timestamp || parseDateStr(a.dataPagamento);
                        const timeB = b.timestamp || parseDateStr(b.dataPagamento);
                        return timeB - timeA;
                    });
            }
        });
    };

    // Fetch Precos
    const usePrecoConfig = () => useQuery({
        queryKey: ['precoConfig', isDemo],
        staleTime: 1000 * 60 * 30, // 30 minutes — prices rarely change
        gcTime: 1000 * 60 * 60,    // 1 hour
        queryFn: async () => {
            const docRef = doc(db, getCollectionName('configuracoes'), 'tabela_atual');
            const snap = await getDoc(docRef);
            return snap.exists() ? { id: snap.id, ...snap.data() } as PrecoConfig : null;
        }
    });

    // Mutations
    const addRegistration = useMutation({
        mutationFn: async (newReg: Omit<RegistroDiaria, 'id'>) => {
            return await executeCriticalUpdate(async () => {
                // Check for existing active registration with the same plate (Concurrency Safety)
                const q = query(
                    collection(db, getCollectionName('patio_diarias')),
                    where('placa', '==', newReg.placa.toUpperCase()),
                    where('status', '==', 0)
                );
                const snapshot = await getDocs(q);
                if (!snapshot.empty) {
                    throw new Error('VEICULO_JA_NO_PATIO');
                }

                logAppEvent('check_in', { 
                    veiculo_tipo: newReg.veiculoTipo === 1 ? 'moto' : (newReg.veiculoTipo === 3 ? 'bicicleta' : 'carro'),
                    periodo: newReg.entryPeriod,
                    is_mensalista: !!newReg.mensalIstaIdRef
                });
                const docRef = await addDoc(collection(db, getCollectionName('patio_diarias')), newReg);

                // Audit Log
                await logAction('CREATE', 'patio', docRef.id, `Check-in de veículo: ${newReg.placa.toUpperCase()}`);
                return docRef;
            }, { action: 'check_in', plate: newReg.placa });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['registrations', 'active'] });
        },
    });

    const checkoutRegistration = useMutation({
        mutationFn: async ({ id, saidaTimestamp, valorCobrado, metodoPagamento, formaPagamento }: { id: string, saidaTimestamp: number, valorCobrado: number, metodoPagamento?: string, formaPagamento?: number }) => {
            return await executeCriticalUpdate(async () => {
                logAppEvent('check_out', { 
                    valor: valorCobrado,
                    metodo: metodoPagamento || 'desconhecido'
                });
                const regRef = doc(db, getCollectionName('patio_diarias'), id);
                await updateDoc(regRef, {
                    saidaTimestamp,
                    valorCobrado,
                    metodoPagamento: metodoPagamento ?? null,
                    formaPagamento: formaPagamento ?? null,
                    isPago: true,
                    status: 1
                });

                await logAction('UPDATE', 'patio', id, `Check-out realizado (R$ ${valorCobrado.toFixed(2)})`);
                return { id };
            }, { action: 'check_out' });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['registrations', 'active'] });
        },
    });
    const updatePrecoConfig = useMutation({
        mutationFn: async (config: Partial<PrecoConfig>) => {
            logAppEvent('config_updated', { type: 'precos' });
            const docRef = doc(db, getCollectionName('configuracoes'), 'tabela_atual');
            const result = await setDoc(docRef, config, { merge: true });

            // Audit Log
            await logAction('UPDATE', 'configuracao', 'tabela_atual', 'Alteração de Tabela de Preços (Mobile)');
            return result;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['precoConfig'] });
        }
    });

    const addMensalista = useMutation({
        mutationFn: async (newMensalista: Omit<Mensalista, 'id'>) => {
            const dataToSave = { ...newMensalista };
            if (dataToSave.cpf) dataToSave.cpf = encryptData(dataToSave.cpf);
            if (dataToSave.dataNascimento) dataToSave.dataNascimento = encryptData(dataToSave.dataNascimento);

            const docRef = await addDoc(collection(db, getCollectionName('mensalistas')), dataToSave);

            // Audit Log
            await logAction('CREATE', 'mensalista', docRef.id, `Novo cadastro: ${newMensalista.nome}`);
            return docRef;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['mensalistas'] });
        }
    });

    const updateMensalista = useMutation({
        mutationFn: async ({ id, ...data }: Partial<Mensalista> & { id: string }) => {
            const docRef = doc(db, getCollectionName('mensalistas'), id);

            const dataToSave = { ...data };
            if (dataToSave.cpf) dataToSave.cpf = encryptData(dataToSave.cpf);
            if (dataToSave.dataNascimento) dataToSave.dataNascimento = encryptData(dataToSave.dataNascimento);

            const result = await updateDoc(docRef, dataToSave);

            // Audit Log
            await logAction('UPDATE', 'mensalista', id, `Edição de cadastro: ${data.nome || 'Cadastro'}`);
            return result;
        },
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: ['mensalistas'] });
            queryClient.invalidateQueries({ queryKey: ['mensalista', variables.id] });
        }
    });

    // --- NOTICES ---
    const useNotices = () => useQuery({
        queryKey: ['notices', isDemo],
        queryFn: async () => {
            if (!user) return [];
            const coll = getCollectionName('patio_avisos');
            const q = query(collection(db, coll), orderBy('timestamp', 'desc'));
            const snapshot = await getDocs(q);
            return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Notice));
        },
        enabled: !!user
    });

    const addNotice = useMutation({
        mutationFn: async (notice: Omit<Notice, 'id'>) => {
            const coll = getCollectionName('patio_avisos');
            const newDoc = doc(collection(db, coll));
            await setDoc(newDoc, notice);
            return { id: newDoc.id, ...notice };
        },
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notices'] })
    });

    const updateNotice = useMutation({
        mutationFn: async (notice: Notice & { id: string }) => {
            const coll = getCollectionName('patio_avisos');
            await updateDoc(doc(db, coll, notice.id), { ...notice });
            return notice;
        },
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notices'] })
    });

    const deleteNotice = useMutation({
        mutationFn: async (id: string) => {
            const coll = getCollectionName('patio_avisos');
            await deleteDoc(doc(db, coll, id));
        },
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notices'] })
    });

    const deleteMensalista = useMutation({
        mutationFn: async (id: string) => {
            const docRef = doc(db, getCollectionName('mensalistas'), id);
            const result = await updateDoc(docRef, {
                status: 'removido',
                telefone: '',
                celular: '',
                cpf: '',
                dataNascimento: '',
                endereco: '',
                numero: '',
                bairro: '',
                veiculos: [],
                placa: '',
                modelo: '',
                cor: '',
                observacoes: 'Contrato encerrado. Dados pessoais anonimizados pelo app móvel.'
            });

            // Audit Log
            await logAction('UPDATE', 'mensalista', id, `Mensalista removido e anonimizado (Soft Delete via Mobile): ${id}`);
            return result;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['mensalistas'] });
        }
    });

    const registerMensalistaPayment = useMutation({
        mutationFn: async ({ mensalistaId, pagamento }: { mensalistaId: string, pagamento: Omit<PagamentoMensalista, 'id'> }) => {
            logAppEvent('payment_recorded', { 
                type: 'mensalista', 
                valor: pagamento.valorPago,
                forma: pagamento.formaPagamento
            });
            const paymentId = `${pagamento.anoReferencia}_${String(pagamento.mesReferencia).padStart(2, '0')}`;
            const paymentDocRef = doc(db, getCollectionName('mensalistas'), mensalistaId, 'pagamentos', paymentId);
            
            const paymentWithTime = {
                ...pagamento,
                timestamp: Date.now()
            };
            
            await setDoc(paymentDocRef, paymentWithTime, { merge: true });
            await logAction('CREATE', 'pagamento', paymentId, `Recebimento de mensalidade: ${mensalistaId} (Ref: ${pagamento.mesReferencia}/${pagamento.anoReferencia})`);
            
            // Unify: The syncMensalistaStatus helper will now be the authority to update the main doc
            await syncMensalistaStatus(mensalistaId);
        },
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: ['mensalistas'] });
            queryClient.invalidateQueries({ queryKey: ['mensalista_history', variables.mensalistaId] });
            queryClient.invalidateQueries({ queryKey: ['mensalistaStats'] });
        }
    });

    const updateMensalistaPayment = useMutation({
        mutationFn: async ({ mensalistaId, paymentId, data }: { mensalistaId: string, paymentId: string, data: Partial<PagamentoMensalista> }) => {
            const paymentDocRef = doc(db, getCollectionName('mensalistas'), mensalistaId, 'pagamentos', paymentId);
            await updateDoc(paymentDocRef, data);
            await logAction('UPDATE', 'pagamento', paymentId, `Edição de pagamento: ${mensalistaId}`);
            
            // Sync status
            await syncMensalistaStatus(mensalistaId);
        },
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: ['mensalistas'] });
            queryClient.invalidateQueries({ queryKey: ['mensalista_history', variables.mensalistaId] });
        }
    });

    const deleteMensalistaPayment = useMutation({
        mutationFn: async ({ mensalistaId, paymentId }: { mensalistaId: string, paymentId: string }) => {
            const paymentDocRef = doc(db, getCollectionName('mensalistas'), mensalistaId, 'pagamentos', paymentId);
            await deleteDoc(paymentDocRef);
            await logAction('DELETE', 'pagamento', paymentId, `Exclusão de pagamento: ${mensalistaId}`);
            
            // Sync status
            await syncMensalistaStatus(mensalistaId);
        },
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: ['mensalistas'] });
            queryClient.invalidateQueries({ queryKey: ['mensalista_history', variables.mensalistaId] });
            queryClient.invalidateQueries({ queryKey: ['mensalistaStats'] });
        }
    });

    // Helper to keep mensalista document in sync with its payment history
    const syncMensalistaStatus = async (mensalistaId: string) => {
        const paymentsColl = collection(db, getCollectionName('mensalistas'), mensalistaId, 'pagamentos');
        const snap = await getDocs(paymentsColl);
        const payments = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as PagamentoMensalista));
        
        const mensalistaRef = doc(db, getCollectionName('mensalistas'), mensalistaId);

        if (payments.length === 0) {
            return await updateDoc(mensalistaRef, {
                ultimaDataPagamento: '',
                ultimoValorPago: 0,
                proximoVencimento: '',
                statusPagamento: 2, // Não Pago
                status: 'inativo',
                updatedAt: new Date().toISOString()
            });
        }

        // Sort to find newest CONTRACTUAL payment (by Ref Year and Month)
        const sorted = payments.sort((a, b) => {
            const valA = (a.anoReferencia * 100) + a.mesReferencia;
            const valB = (b.anoReferencia * 100) + b.mesReferencia;
            return valB - valA; // Most recent month first
        });

        const latest = sorted[0];
        
        // Recalculate status based on the latest contractual due date
        const [vd, vm, vy] = latest.dataVencimento.split('/').map(Number);
        const vDate = new Date(vy, vm - 1, vd, 23, 59, 59);
        const today = new Date();
        today.setHours(0,0,0,0);
        const isAhead = today.getTime() <= vDate.getTime();

        return await updateDoc(mensalistaRef, {
            ultimaDataPagamento: latest.dataPagamento,
            ultimoValorPago: latest.valorPago,
            proximoVencimento: latest.dataVencimento,
            statusPagamento: isAhead ? 0 : 1,
            status: isAhead ? 'ativo' : 'atrasado',
            updatedAt: new Date().toISOString()
        });
    };

    const useUserPasskeys = () => {
        const { user } = useAuth();
        return useQuery({
            queryKey: ['user_passkeys', user?.uid],
            enabled: !!user,
            queryFn: async () => {
                if (!user) return [];
                const q = query(
                    collection(db, 'usuarios_passkeys'),
                    where('userId', '==', user.uid)
                );
                const snap = await getDocs(q);
                return snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as UserPasskey));
            }
        });
    };

    const addPasskey = useMutation({
        mutationFn: async (passkey: Omit<UserPasskey, 'id'> & { userId: string }) => {
            return await addDoc(collection(db, 'usuarios_passkeys'), passkey);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['user_passkeys'] });
        }
    });

    const useMensalistaContracts = (mensalistaId: string | undefined) => {
        return useQuery({
            queryKey: ['mensalista_contracts', mensalistaId, isDemo],
            enabled: !!mensalistaId,
            queryFn: async () => {
                if (!mensalistaId) return [];
                const aceitesRef = collection(db, getCollectionName('mensalistas'), mensalistaId, 'aceites_contrato');
                const snap = await getDocs(aceitesRef);
                return snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as AceiteContrato));
            }
        });
    };

    return {
        useActiveRegistrations,
        useMensalistas,
        useMensalistaHistory,
        usePrecoConfig,
        useUserPasskeys,
        addRegistration,
        checkoutRegistration,
        updatePrecoConfig,
        addMensalista,
        updateMensalista,
        deleteMensalista,
        registerMensalistaPayment,
        updateMensalistaPayment,
        deleteMensalistaPayment,
        addPasskey,
        useMensalistaContracts,
        useNotices,
        addNotice,
        updateNotice,
        deleteNotice
    };
};
