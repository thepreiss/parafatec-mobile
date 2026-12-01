import React, { useRef, useEffect, useState } from 'react';
import { clsx } from 'clsx';

interface Option {
    label: string | React.ReactNode;
    value: any;
}

interface SegmentedControlProps {
    options: Option[];
    value: any;
    onChange: (value: any) => void;
    className?: string;
}

export const SegmentedControl: React.FC<SegmentedControlProps> = ({ options, value, onChange, className }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const [sliderStyle, setSliderStyle] = useState<React.CSSProperties>({});
    
    useEffect(() => {
        const activeIdx = options.findIndex(opt => opt.value === value);
        if (activeIdx !== -1 && containerRef.current) {
            const item = containerRef.current.children[activeIdx + 1] as HTMLElement; // +1 because of the slider div
            if (item) {
                setSliderStyle({
                    left: `${item.offsetLeft}px`,
                    width: `${item.offsetWidth}px`,
                    height: `${item.offsetHeight}px`
                });
            }
        }
    }, [value, options]);

    const handleClick = (val: any) => {
        if (val !== value) {
            if (navigator.vibrate) navigator.vibrate(10);
            onChange(val);
        }
    };

    return (
        <div 
            ref={containerRef}
            className={clsx(
                "relative flex p-1 bg-zinc-200/50 dark:bg-zinc-800/50 rounded-2xl overflow-x-auto scrollbar-hide flex-nowrap glass-effect border-0",
                className
            )}
        >
            {/* Sliding Background */}
            <div 
                className="absolute bg-white dark:bg-zinc-600 rounded-[14px] shadow-sm transition-all duration-300 ease-[var(--spring-easing)] z-0"
                style={sliderStyle}
            />
            
            {options.map((opt, i) => (
                <button
                    key={i}
                    type="button"
                    onClick={() => handleClick(opt.value)}
                    className={clsx(
                        "relative flex-1 px-4 py-2 text-[10px] font-black uppercase tracking-widest transition-colors z-10 flex-shrink-0 min-w-max",
                        value === opt.value ? "text-apple-text" : "text-apple-gray"
                    )}
                >
                    {opt.label}
                </button>
            ))}
        </div>
    );
};
