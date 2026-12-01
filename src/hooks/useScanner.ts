import { useState, useCallback, useRef, useEffect } from 'react';
import { BrowserQRCodeReader } from '@zxing/library';

export const useScanner = () => {
    const [isScanning, setIsScanning] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const controlsRef = useRef<any | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    
    // Use default reader, and we can set hints if needed via the reader property
    const codeReaderRef = useRef(new BrowserQRCodeReader());

    const stopScan = useCallback(() => {
        if (controlsRef.current) {
            try {
                controlsRef.current.stop();
            } catch (e) {
                console.warn("Error stopping scanner controls:", e);
            }
            controlsRef.current = null;
        }

        // Deep disposal of stream tracks
        if (streamRef.current) {
            try {
                streamRef.current.getTracks().forEach(track => {
                    track.stop();
                    console.log("Track stopped:", track.label);
                });
            } catch (e) {
                console.warn("Error stopping tracks:", e);
            }
            streamRef.current = null;
        }

        setIsScanning(false);
    }, []);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            stopScan();
        };
    }, [stopScan]);

    const startScan = useCallback(async (
        videoElement: HTMLVideoElement,
        onResult: (result: string) => void
    ) => {
        if (controlsRef.current) return; // Already scanning

        try {
            setError(null);

            if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
                throw new Error('Seu navegador não suporta acesso à câmera ou a conexão não é segura (HTTPS).');
            }

            setIsScanning(true);

            // Prefer rear camera
            const constraints = {
                video: { facingMode: 'environment' }
            };

            const controls = await codeReaderRef.current.decodeFromConstraints(
                constraints,
                videoElement,
                (result) => {
                    if (result) {
                        onResult(result.getText());
                    }
                }
            );

            // Once started, capture the stream tracks for deep cleanup
            if (videoElement.srcObject instanceof MediaStream) {
                streamRef.current = videoElement.srcObject;
            }

            controlsRef.current = controls;
        } catch (err: any) {
            console.error("Erro no Scanner:", err);
            
            // Cleanup on failure
            if (videoElement) {
                videoElement.srcObject = null;
            }
            
            let userMessage = 'Erro ao acessar a câmera';

            if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
                userMessage = 'Permissão de câmera negada. Habilite nas configurações do navegador e recarregue.';
            } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
                userMessage = 'Nenhuma câmera encontrada no dispositivo.';
            } else if (err.message) {
                userMessage = err.message;
            }

            setError(userMessage);
            setIsScanning(false);
        }
    }, []);

    return {
        startScan,
        stopScan,
        isScanning,
        error
    };
};
