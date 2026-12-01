import React from 'react';

export const ScannerOverlay: React.FC = () => {
    return (
        <div className="absolute inset-0 pointer-events-none z-10 flex flex-col items-center justify-center">
            {/* Semi-transparent backdrop with Rounded Square Hole */}
            <div className="absolute inset-0 overflow-hidden">
                <div 
                    className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[280px] h-[280px] rounded-[48px] shadow-[0_0_0_9999px_rgba(0,0,0,0.6)] border-2 border-white/10"
                />
            </div>

            {/* Guidelines */}
            <div className="relative w-[300px] h-[300px]">
                {/* Corners */}
                <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-apple-blue rounded-tl-2xl" />
                <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-apple-blue rounded-tr-2xl" />
                <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-apple-blue rounded-bl-2xl" />
                <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-apple-blue rounded-br-2xl" />

                {/* Scanning Line */}
                <div className="absolute top-0 left-4 right-4 h-[2px] bg-apple-blue/50 shadow-[0_0_15px_#007AFF] animate-[scan_2s_ease-in-out_infinite]" />
            </div>

            <style dangerouslySetInnerHTML={{
                __html: `
        @keyframes scan {
          0%, 100% { top: 0; }
          50% { top: 100%; }
        }
      `}} />
        </div>
    );
};
