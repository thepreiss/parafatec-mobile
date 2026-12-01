import React, { useState, useEffect } from 'react';
import { signInWithEmailAndPassword, onAuthStateChanged } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { HapticButton } from '../components/ui/HapticButton';
import { Mail, Lock, AlertCircle, Loader2, Fingerprint, Eye, EyeOff } from 'lucide-react';
import { clsx } from 'clsx';
import { usePasskeys } from '../hooks/usePasskeys';
import { useDynamicIsland } from '../components/ui/DynamicIsland';
import { useAudit } from '../hooks/useAudit';

const Login: React.FC = () => {
    const { logAction } = useAudit();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [isBiometricAvailable, setIsBiometricAvailable] = useState(false);
    const [isShaking, setIsShaking] = useState(false);
    
    const { authenticate, isSupported } = usePasskeys();
    const { showIsland } = useDynamicIsland();

    useEffect(() => {
        const checkBiometrics = async () => {
            const wasEnabled = localStorage.getItem('biometrics_enabled_any') === 'true';
            if (wasEnabled && isSupported) {
                setIsBiometricAvailable(true);
            }
        };
        checkBiometrics();
    }, [isSupported]);

    const triggerShake = () => {
        setIsShaking(true);
        if (navigator.vibrate) navigator.vibrate([10, 50, 10]);
        setTimeout(() => setIsShaking(false), 500);
    };

    const handleBiometricLogin = async () => {
        setLoading(true);
        setError(null);
        try {
            await authenticate();
            onAuthStateChanged(auth, async (user) => {
                if (user) {
                    await logAction(
                        'LOGIN',
                        'auth',
                        'mobile_biometric',
                        `Login Biométrico bem-sucedido: ${user.email}`,
                        undefined,
                        user.email || undefined
                    );
                    showIsland("success", "Acesso autorizado", "Biometria verificada");
                } else {
                    setError("Sessão expirada. Entre com sua senha para reativar.");
                    triggerShake();
                }
            });
        } catch (err: any) {
            if (err.message !== "Usuário cancelou a autenticação") {
                setError("Falha na autenticação biométrica.");
                triggerShake();
            }
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        
        // Custom iOS-style validation
        if (!email || !password) {
            setError('Preencha todos os campos para continuar.');
            triggerShake();
            return;
        }

        setLoading(true);
        setError(null);

        try {
            await signInWithEmailAndPassword(auth, email, password);
            await logAction(
                'LOGIN',
                'auth',
                'mobile_standard',
                `Login Mobile realizado: ${email}`,
                undefined,
                email
            );
        } catch (err: any) {
            setError('Credenciais inválidas. Verifique seu e-mail e senha.');
            triggerShake();
            await logAction(
                'LOGIN_FAIL',
                'auth',
                'mobile_standard',
                `Falha de login Mobile: ${email}`,
                { error: err.message },
                email
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-dvh w-full flex flex-col items-center bg-white dark:bg-black overflow-y-auto overflow-x-hidden pt-20 pb-16 px-6 relative">
            {/* Liquid Background Decorations - Added pointer-events-none */}
            <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-apple-blue/10 rounded-full blur-[120px] animate-pulse pointer-events-none" />
            <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-purple-500/10 rounded-full blur-[150px] animate-pulse pointer-events-none" style={{ animationDelay: '2s' }} />

            <div className="w-full max-w-md space-y-10 relative z-10">
                {/* Brand Identity */}
                <div className="text-center space-y-4">
                    <div className="relative inline-block">
                        <div className="w-24 h-24 bg-gradient-to-br from-apple-blue to-blue-600 rounded-[24px] mx-auto flex items-center justify-center shadow-2xl shadow-apple-blue/40 relative z-10">
                            <span className="text-white text-5xl font-black italic tracking-tighter">P</span>
                        </div>
                        <div className="absolute inset-0 bg-apple-blue/20 blur-2xl rounded-full scale-110" />
                    </div>
                    <div className="space-y-1">
                        <h1 className="text-4xl font-black tracking-tight text-apple-text">ParaFatec</h1>
                        <p className="text-apple-gray text-xs font-black uppercase tracking-[0.3em]">Mobile Ecosystem</p>
                    </div>
                </div>

                {/* Login Form Card */}
                <div className={clsx(
                    "glass-effect rounded-[40px] p-8 md:p-10 border-white/50 dark:border-white/10 relative overflow-hidden group transition-all duration-700 hover:shadow-apple-blue/10",
                    isShaking && "shake"
                )}>
                    <div className="absolute inset-0 bg-gradient-to-b from-white/20 to-transparent dark:from-white/5 opacity-50 pointer-events-none" />
                    
                    <form onSubmit={handleSubmit} className="space-y-8 relative z-10" noValidate>
                        <div className="space-y-5">
                            <div className="space-y-2">
                                <label className="text-[11px] font-black text-apple-gray uppercase tracking-widest ml-1">Identidade Digital</label>
                                <div className="group relative">
                                    {/* Added pointer-events-none to the background and icon to prevent blocking input clicks */}
                                    <div className="absolute inset-0 bg-black/5 dark:bg-white/5 rounded-2xl transition-all group-focus-within:bg-apple-blue/5 pointer-events-none" />
                                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-apple-gray group-focus-within:text-apple-blue transition-colors pointer-events-none" size={20} />
                                    <input
                                        type="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        className="w-full bg-white dark:bg-black/60 border border-black/5 dark:border-white/10 rounded-2xl py-4.5 pl-13 pr-4 focus:ring-2 focus:ring-apple-blue transition-all outline-none text-base font-semibold text-black dark:text-white placeholder:text-apple-gray/50 shadow-inner"
                                        placeholder="seu@email.com"
                                    />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="text-[11px] font-black text-apple-gray uppercase tracking-widest ml-1">Chave de Acesso</label>
                                <div className="group relative">
                                    {/* Added pointer-events-none to the background and icon to prevent blocking input clicks */}
                                    <div className="absolute inset-0 bg-black/5 dark:bg-white/5 rounded-2xl transition-all group-focus-within:bg-apple-blue/5 pointer-events-none" />
                                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-apple-gray group-focus-within:text-apple-blue transition-colors pointer-events-none" size={20} />
                                    <input
                                        type={showPassword ? "text" : "password"}
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        className="w-full bg-white dark:bg-black/60 border border-black/5 dark:border-white/10 rounded-2xl py-4.5 pl-13 pr-12 focus:ring-2 focus:ring-apple-blue transition-all outline-none text-base font-semibold text-black dark:text-white placeholder:text-apple-gray/50 shadow-inner"
                                        placeholder="••••••••"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="absolute right-4 top-1/2 -translate-y-1/2 text-apple-gray hover:text-apple-blue transition-colors p-1"
                                        aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                                    >
                                        {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                                    </button>
                                </div>
                            </div>
                        </div>

                        {error && (
                            <div className="flex items-center gap-3 text-red-600 dark:text-red-400 bg-red-500/10 p-4 rounded-2xl text-xs font-bold animate-in fade-in slide-in-from-top-2">
                                <AlertCircle size={18} />
                                <span className="uppercase tracking-tight leading-snug">{error}</span>
                            </div>
                        )}

                        <div className="space-y-4 pt-2">
                            <HapticButton
                                type="submit"
                                disabled={loading}
                                className="w-full h-16 shadow-2xl shadow-apple-blue/30 text-base font-black tracking-tight rounded-2xl"
                            >
                                {loading ? <Loader2 className="animate-spin" size={24} /> : 'Acessar Terminal'}
                            </HapticButton>

                            {isBiometricAvailable && (
                                <HapticButton
                                    type="button"
                                    variant="secondary"
                                    onClick={handleBiometricLogin}
                                    disabled={loading}
                                    className="w-full h-16 gap-3 rounded-2xl bg-white/50 dark:bg-white/5 border-white/20 dark:border-white/10"
                                >
                                    <Fingerprint size={24} className="text-apple-blue" />
                                    <span className="text-sm font-bold">Biometria Facial/Touch</span>
                                </HapticButton>
                            )}
                        </div>
                    </form>
                </div>

                <div className="text-center space-y-4">
                    <p className="text-[11px] text-apple-gray font-black uppercase tracking-[0.2em] opacity-80">
                        © 2026 ParaFatec
                    </p>
                </div>
            </div>
        </div>
    );
};

export default Login;
