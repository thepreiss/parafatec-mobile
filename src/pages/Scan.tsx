import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
    ArrowLeft, 
    Camera, 
    X,
    LogOut,
    AlertCircle
} from 'lucide-react';
import { useScanner } from '../hooks/useScanner';
import { GlassCard } from '../components/ui/GlassCard';
import { HapticButton } from '../components/ui/HapticButton';
import { CheckoutSheet } from '../components/ui/CheckoutSheet';
import { MensalistaCheckinDrawer } from '../components/ui/MensalistaCheckinDrawer';
import { useParkingData, type RegistroDiaria, type Mensalista } from '../hooks/useParkingData';
import { useDynamicIsland } from '../components/ui/DynamicIsland';
import { clsx } from 'clsx';

const ScannerOverlay = () => (
    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div className="w-64 h-64 border-2 border-white/30 rounded-[40px] relative overflow-hidden">
            <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-apple-blue rounded-tl-xl" />
            <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-apple-blue rounded-tr-xl" />
            <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-apple-blue rounded-bl-xl" />
            <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-apple-blue rounded-br-xl" />
            
            {/* Scanning Line */}
            <div className="absolute left-0 right-0 h-1 bg-apple-blue/50 shadow-[0_0_15px_rgba(0,122,255,0.5)] animate-[scan_2s_ease-in-out_infinite]" />
        </div>
        
        <style dangerouslySetInnerHTML={{ __html: `
            @keyframes scan {
                0%, 100% { top: 10%; }
                50% { top: 90%; }
            }
        `}} />
    </div>
);

const Scan: React.FC = () => {
    const navigate = useNavigate();
    const { startScan, stopScan, error: scannerError } = useScanner();
    const { useActiveRegistrations, useMensalistas } = useParkingData();
    const { showIsland } = useDynamicIsland();
    
    const { data: activeRegs } = useActiveRegistrations();
    const { data: mensalistas } = useMensalistas();

    const [isScanningRequested, setIsScanningRequested] = useState(true);
    const [scanResult, setScanResult] = useState<string | null>(null);
    const [checkoutReg, setCheckoutReg] = useState<RegistroDiaria | null>(null);
    const [mensalistaCheckin, setMensalistaCheckin] = useState<Mensalista | null>(null);
    
    const videoRef = useRef<HTMLVideoElement>(null);
    const isProcessingRef = useRef(false);

    // Handle scan start/stop toggle
    const handleStart = () => setIsScanningRequested(true);
    const handleStop = () => {
        setIsScanningRequested(false);
        stopScan();
    };

    // Handle initial scan start once video element is mounted
    useEffect(() => {
        let isEffectActive = true;
        let timeoutId: any;

        const initScanner = async () => {
            if (isScanningRequested && videoRef.current && isEffectActive) {
                try {
                    // Small delay to ensure DOM is fully ready and gesture context is stable
                    timeoutId = setTimeout(async () => {
                        if (!isEffectActive || !videoRef.current) return;
                        
                        await startScan(videoRef.current, (result) => {
                            if (isEffectActive && !isProcessingRef.current) {
                                isProcessingRef.current = true;
                                setScanResult(result);
                                if (navigator.vibrate) navigator.vibrate([100]);
                                
                                setTimeout(() => {
                                    if (isEffectActive) {
                                        stopScan();
                                        setIsScanningRequested(false);
                                    }
                                }, 100);
                            }
                        });
                    }, 50);
                } catch (err) {
                    console.error("Scanner startup failed:", err);
                    if (isEffectActive) setIsScanningRequested(false);
                }
            }
        };

        if (isScanningRequested) {
            initScanner();
        }

        return () => {
            isEffectActive = false;
            if (timeoutId) clearTimeout(timeoutId);
            stopScan(); 
        };
    }, [isScanningRequested, startScan, stopScan]);
    
    const [isPausedByVisibility, setIsPausedByVisibility] = useState(false);
    
    // Lifecycle Management: Stop scanning when app is in background
    useEffect(() => {
        const handleVisibilityChange = () => {
            if (document.visibilityState === 'hidden') {
                if (isScanningRequested) {
                    setIsScanningRequested(false);
                    setIsPausedByVisibility(true);
                }
            } else if (document.visibilityState === 'visible') {
                // Auto-restart if we were scanning before backgrounding
                if (isPausedByVisibility) {
                    setIsScanningRequested(true);
                    setIsPausedByVisibility(false);
                }
            }
        };

        document.addEventListener('visibilitychange', handleVisibilityChange);
        return () => {
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
    }, [isScanningRequested, isPausedByVisibility]);

    // Identification logic triggered by scanResult
    useEffect(() => {
        if (!scanResult) return;

        // Normalize result for comparison
        const normalizedResult = scanResult.trim().toUpperCase();

        // Search Active Registrations (Checkout Case)
        // Check both plate (normalized) and ID (direct)
        const activeReg = activeRegs?.find(r => 
            r.placa.toUpperCase() === normalizedResult || 
            r.id === scanResult // ID is usually case-sensitive in Firestore
        );

        if (activeReg) {
            setCheckoutReg(activeReg);
            setScanResult(null);
            isProcessingRef.current = false;
            return;
        }

        // Search Mensalistas (Checkin Case)
        // Token lookup should be case-insensitive to be robust
        const mensalista = mensalistas?.find(m => 
            m.qrToken?.toUpperCase() === normalizedResult
        );

        if (mensalista) {
            const alreadyIn = activeRegs?.find(r => r.mensalIstaIdRef === mensalista.id);
            if (alreadyIn) {
                setCheckoutReg(alreadyIn);
            } else {
                setMensalistaCheckin(mensalista);
            }
            setScanResult(null);
            isProcessingRef.current = false;
            return;
        }

        // Fallback (Invalid QR)
        showIsland('error', 'QR Code Inválido', 'Nenhum registro encontrado');
        setScanResult(null);
        isProcessingRef.current = false;

    }, [scanResult, activeRegs, mensalistas, showIsland]);

    // Sync mensalistaCheckin with latest data (for real-time status updates)
    useEffect(() => {
        if (mensalistaCheckin && mensalistas) {
            const updated = mensalistas.find(m => m.id === mensalistaCheckin.id);
            if (updated) {
                setMensalistaCheckin(updated);
            }
        }
    }, [mensalistas, mensalistaCheckin?.id]);

    const handleClose = () => {
        setIsScanningRequested(false);
        setCheckoutReg(null);
        setMensalistaCheckin(null);
        setScanResult(null);
        isProcessingRef.current = false;
    };

    return (
        <div className="flex flex-col h-full overflow-hidden">
            <header className="shrink-0 sticky top-0 z-20 flex items-center justify-between material-vibrant py-4 px-4 border-b border-black/5 dark:border-white/5 shadow-sm">
                <div className="flex items-center gap-4">
                    <button
                        onClick={() => navigate(-1)}
                        className="p-2 rounded-full bg-[var(--apple-card-bg)] text-apple-blue shadow-sm active:scale-90 transition-transform"
                    >
                        <ArrowLeft size={20} />
                    </button>
                    <h1 className="text-2xl font-black tracking-tight">Escanear QR</h1>
                </div>

                {isScanningRequested && (
                    <button
                        onClick={handleStop}
                        className="w-10 h-10 rounded-full bg-apple-blue/10 text-apple-blue flex items-center justify-center active:scale-90 transition-transform"
                    >
                        <X size={20} />
                    </button>
                )}
            </header>

            <section className="flex-1 overflow-y-auto scrollbar-hide px-4 pt-4 pb-10 space-y-6 flex flex-col items-center">
                <GlassCard className="relative overflow-hidden bg-black p-0 border-0 shadow-2xl rounded-[40px] aspect-square w-full max-w-[320px] shrink-0">
                    {isScanningRequested ? (
                        <>
                            <video
                                ref={videoRef}
                                className="w-full h-full object-cover"
                                playsInline
                                muted
                                autoPlay
                            />
                            <ScannerOverlay />
                        </>
                    ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center gap-4 text-white p-8">
                            <div className="w-24 h-24 rounded-full bg-white/5 flex items-center justify-center border border-white/10 shadow-inner">
                                <Camera size={48} className="text-apple-blue opacity-30" />
                            </div>
                            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-apple-gray text-center">Câmera em Stand-by</p>
                        </div>
                    )}
                </GlassCard>

                <div className="space-y-4 w-full max-w-[320px]">
                    {scannerError && (
                        <div className="flex items-center gap-3 bg-red-500/10 p-4 rounded-3xl border border-red-500/20">
                            <AlertCircle className="text-red-500 shrink-0" size={20} />
                            <p className="text-red-500 text-[10px] font-black uppercase tracking-widest leading-relaxed">
                                {scannerError}
                            </p>
                        </div>
                    )}

                    <HapticButton
                        onClick={isScanningRequested ? handleStop : handleStart}
                        className={clsx(
                            "w-full h-16 flex gap-2 shadow-2xl transition-all font-black text-lg uppercase tracking-widest",
                            isScanningRequested 
                                ? "bg-[var(--apple-card-bg)] text-apple-blue border border-apple-blue/20" 
                                : "bg-[#007AFF] text-white shadow-[#007AFF]/20"
                        )}
                    >
                        {isScanningRequested ? <LogOut size={22} strokeWidth={2.5} /> : <Camera size={22} strokeWidth={2.5} />}
                        {isScanningRequested ? 'Desativar' : 'Ativar Câmera'}
                    </HapticButton>
                </div>
            </section>

            {/* DIRECT ROUTING: Checkout */}
            <CheckoutSheet
                registro={checkoutReg}
                onClose={() => {
                    handleClose();
                    navigate('/');
                }}
            />

            {/* DIRECT ROUTING: Mensalista Checkin */}
            <MensalistaCheckinDrawer
                mensalista={mensalistaCheckin}
                open={!!mensalistaCheckin}
                onClose={handleClose}
                onSuccess={() => {
                    showIsland('success', 'Entrada Registrada', 'Mensalista autorizado');
                    handleClose();
                    navigate('/');
                }}
            />
        </div>
    );
};

export default Scan;
