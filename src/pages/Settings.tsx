import React, { useState } from 'react';
import { GlassCard } from '../components/ui/GlassCard';
import { Bell, Moon, Globe, ChevronRight, Shield, LogOut, RefreshCw, ArrowLeft, Fingerprint } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../store/AuthContext';
import { usePasskeys } from '../hooks/usePasskeys';
import { useParkingData } from '../hooks/useParkingData';
import { useDynamicIsland } from '../components/ui/DynamicIsland';
import { HapticButton } from '../components/ui/HapticButton';
import { getToken } from 'firebase/messaging';
import { messaging, db } from '../lib/firebase';
import { doc, setDoc, arrayUnion } from 'firebase/firestore';
// @ts-ignore
import packageJson from '../../package.json';
import { ChangelogViewer } from '../components/ui/ChangelogViewer';

const PRIVACY_URL = 'https://privacy.example.com';

interface SettingItemProps {
    icon: any;
    label: string;
    value?: string;
    onClick?: () => void;
    destructive?: boolean;
}

const SettingItem: React.FC<SettingItemProps> = ({ icon: Icon, label, value, onClick, destructive }) => (
    <div
        onClick={onClick}
        className="flex items-center justify-between p-4 active:bg-black/5 dark:active:bg-white/10 transition-colors cursor-pointer group"
    >
        <div className="flex items-center gap-3">
            <div className={destructive ? "text-red-500" : "text-apple-blue"}>
                <Icon size={20} />
            </div>
            <span className={destructive ? "font-bold text-sm text-red-500" : "font-medium text-sm"}>{label}</span>
        </div>
        <div className="flex items-center gap-2">
            {value && <span className="text-xs font-bold text-apple-gray uppercase tracking-widest">{value}</span>}
            <ChevronRight size={16} className="text-apple-light-gray group-active:text-apple-blue transition-colors" />
        </div>
    </div>
);

const Settings: React.FC = () => {
    const navigate = useNavigate();
    const { logout, user } = useAuth();
    const { registerCredential, isSupported, checkBiometricAvailability } = usePasskeys();
    const { addPasskey, useUserPasskeys } = useParkingData();
    const { showIsland } = useDynamicIsland();
    const { data: registeredPasskeys } = useUserPasskeys();

    const [notifications, setNotifications] = useState(Notification.permission === 'granted');
    const [isChecking, setIsChecking] = useState(false);
    const [isRegistering, setIsRegistering] = useState(false);
    const [isTogglingNotifications, setIsTogglingNotifications] = useState(false);

    const handleToggleNotifications = async () => {
        if (!messaging || !user) {
            showIsland("error", "Erro", "Notificações não suportadas neste navegador.");
            return;
        }

        setIsTogglingNotifications(true);
        try {
            const permission = await Notification.requestPermission();
            
            if (permission === 'granted') {
                const token = await getToken(messaging, {
                    vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY
                });
                
                if (token) {
                    const userRef = doc(db, 'gestores_fcm', user.uid);
                    await setDoc(userRef, {
                        fcmTokens: arrayUnion(token),
                        email: user.email,
                        updatedAt: Date.now()
                    }, { merge: true });
                    
                    setNotifications(true);
                    showIsland("success", "Notificações", "Ativadas com sucesso!");
                } else {
                    showIsland("error", "Erro", "Não foi possível obter o token de notificação.");
                }
            } else {
                setNotifications(false);
                showIsland("error", "Permissão negada", "Habilite as notificações no navegador.");
            }
        } catch (error) {
            console.error("Erro ao configurar notificações:", error);
            showIsland("error", "Erro", "Ocorreu um erro ao configurar notificações.");
        } finally {
            setIsTogglingNotifications(false);
        }
    };

    const handleEnableBiometrics = async () => {
        if (!user) return;
        
        const available = await checkBiometricAvailability();
        if (!available) {
            showIsland("error", "Não suportado", "Seu dispositivo não suporta biometria.");
            return;
        }

        setIsRegistering(true);
        try {
            const credential = await registerCredential(user.uid, user.email || "Usuario");
            
            await addPasskey.mutateAsync({
                userId: user.uid,
                credentialId: credential.credentialId,
                publicKey: credential.publicKey,
                deviceName: navigator.userAgent.includes('iPhone') ? 'iPhone' : 
                            navigator.userAgent.includes('Android') ? 'Android' : 'Desktop',
                createdAt: Date.now()
            });

            // Mark as enabled locally for faster login screen logic
            localStorage.setItem(`biometrics_enabled_${user.uid}`, 'true');
            localStorage.setItem('biometrics_enabled_any', 'true');
            
            showIsland("success", "Biometria ativada", "Este dispositivo está autorizado");
            if (navigator.vibrate) navigator.vibrate([10, 30, 10]);
        } catch (error: any) {
            console.error("Biometric enrollment failed:", error);
            if (error.message !== "Usuário cancelou a autenticação") {
                showIsland("error", "Falha na ativação", "Tente novamente.");
            }
        } finally {
            setIsRegistering(false);
        }
    };

    const handleCheckUpdate = async () => {
        setIsChecking(true);
        try {
            if ('serviceWorker' in navigator) {
                const registration = await navigator.serviceWorker.getRegistration();
                if (registration) {
                    // Force an update check
                    await registration.update();
                    
                    // Small delay to allow SW to detect changes and move to 'waiting' or 'installing'
                    await new Promise(resolve => setTimeout(resolve, 1000));

                    if (registration.waiting || registration.installing) {
                        alert("Uma nova versão foi encontrada e está sendo preparada. O aplicativo será reiniciado em breve.");
                        // Optional: reload if you want to apply immediately
                        // window.location.reload();
                    } else {
                        alert("Você já está utilizando a versão mais recente do ParaFatec.");
                    }
                } else {
                    alert("O sistema de atualizações (Service Worker) não está disponível no momento.");
                }
            } else {
                alert("Seu navegador não suporta atualizações automáticas.");
            }
        } catch (error) {
            console.error('Update check failed:', error);
            alert("Não foi possível verificar atualizações. Verifique sua conexão com a internet.");
        } finally {
            setIsChecking(false);
            if (navigator.vibrate) navigator.vibrate([10, 50, 10]);
        }
    };

    return (
        <div className="flex flex-col h-full overflow-hidden">
            <header className="shrink-0 sticky top-0 z-20 flex items-center gap-4 material-vibrant py-4 px-4 border-b border-black/5 dark:border-white/5 shadow-sm">
                <button
                    onClick={() => navigate(-1)}
                    className="p-2 rounded-full bg-[var(--apple-card-bg)] text-apple-blue shadow-sm active:scale-90 transition-transform"
                >
                    <ArrowLeft size={20} />
                </button>
                <h1 className="text-2xl font-black tracking-tight">Ajustes</h1>
            </header>

            <section className="flex-1 overflow-y-auto scrollbar-hide px-4 pt-6 pb-40 space-y-6">
                <div className="space-y-3">
                    <h3 className="text-[10px] font-black text-apple-gray uppercase tracking-[0.2em] pl-4">Preferências</h3>
                    <GlassCard className="p-0 overflow-hidden divide-y divide-black/5 dark:divide-white/10">
                        <SettingItem
                            icon={Bell}
                            label={isTogglingNotifications ? "Configurando..." : "Notificações Push"}
                            value={notifications ? "Ativado" : "Desativado"}
                            onClick={handleToggleNotifications}
                        />
                        <SettingItem
                            icon={Moon}
                            label="Modo Escuro"
                            value="Automático"
                            onClick={() => alert("O modo escuro segue as configurações do seu sistema (Android/iOS).")}
                        />
                        <SettingItem
                            icon={Globe}
                            label="Idioma"
                            value="Português (BR)"
                        />
                    </GlassCard>
                </div>

                <div className="space-y-3">
                    <h3 className="text-[10px] font-black text-apple-gray uppercase tracking-[0.2em] pl-4">Segurança</h3>
                    <GlassCard className="p-4 space-y-4">
                        <div className="flex items-start gap-4">
                            <div className="w-10 h-10 rounded-full bg-apple-blue/10 flex items-center justify-center text-apple-blue shrink-0">
                                <Fingerprint size={22} />
                            </div>
                            <div className="flex-1 space-y-1">
                                <h4 className="text-sm font-bold">Autenticação Biométrica</h4>
                                <p className="text-xs text-apple-gray leading-relaxed">
                                    Acesse o aplicativo instantaneamente usando FaceID, TouchID ou impressão digital.
                                </p>
                            </div>
                        </div>
                        
                        {isSupported ? (
                           <div className="space-y-3">
                                {registeredPasskeys && registeredPasskeys.length > 0 ? (
                                    <div className="flex flex-col gap-2">
                                        {registeredPasskeys.map(pk => (
                                            <div key={pk.id} className="flex items-center justify-between p-3 bg-black/5 dark:bg-white/5 rounded-xl border border-black/5 dark:border-white/5">
                                                <div className="flex flex-col">
                                                    <span className="text-[10px] font-black uppercase tracking-tight text-apple-blue">{pk.deviceName}</span>
                                                    <span className="text-[9px] text-apple-light-gray">Ativado em {new Date(pk.createdAt).toLocaleDateString()}</span>
                                                </div>
                                                <div className="w-2 h-2 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.5)]" />
                                            </div>
                                        ))}
                                        <button 
                                            onClick={handleEnableBiometrics}
                                            disabled={isRegistering}
                                            className="text-[10px] font-black text-apple-blue uppercase tracking-widest text-left pl-1 mt-1 active:opacity-50"
                                        >
                                            {isRegistering ? '+ Registrar outro dispositivo...' : '+ Registrar outro dispositivo'}
                                        </button>
                                    </div>
                                ) : (
                                    <HapticButton
                                        onClick={handleEnableBiometrics}
                                        disabled={isRegistering}
                                        variant="outline"
                                        className="w-full h-12 text-sm"
                                    >
                                        {isRegistering ? 'Ativando...' : 'Ativar Biometria neste dispositivo'}
                                    </HapticButton>
                                )}
                           </div>
                        ) : (
                            <div className="p-3 bg-red-500/5 rounded-xl border border-red-500/10">
                                <p className="text-[10px] font-bold text-red-500 uppercase text-center">Navegador ou dispositivo incompatível</p>
                            </div>
                        )}
                    </GlassCard>
                </div>

                <div className="space-y-3">
                    <h3 className="text-[10px] font-black text-apple-gray uppercase tracking-[0.2em] pl-4">Ajuda & Suporte</h3>
                    <GlassCard className="p-0 overflow-hidden divide-y divide-black/5 dark:divide-white/10">
                        <SettingItem
                            icon={Shield}
                            label="Política de Privacidade"
                            onClick={() => window.open(PRIVACY_URL, '_blank')}
                        />
                        <SettingItem
                            icon={RefreshCw}
                            label="Verificar Atualizações"
                            value={isChecking ? "Buscando..." : "Checar agora"}
                            onClick={handleCheckUpdate}
                        />
                        <ChangelogViewer />
                    </GlassCard>
                </div>

                <div className="space-y-3">
                    <h3 className="text-[10px] font-black text-apple-gray uppercase tracking-[0.2em] pl-4">Sessão</h3>
                    <GlassCard className="p-0 overflow-hidden">
                        <SettingItem
                            icon={LogOut}
                            label="Finalizar Sessão"
                            destructive
                            onClick={() => logout()}
                        />
                    </GlassCard>
                </div>
            </section>
        </div>
    );
};

export default Settings;
