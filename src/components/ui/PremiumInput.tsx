import React, { useState, useEffect } from 'react';
import { clsx } from 'clsx';
import { maskPhone, maskDate } from '../../utils/validation';

interface PremiumInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
    label?: string;
    error?: boolean;
    valid?: boolean;
    mask?: 'phone' | 'plate' | 'date';
    onShakeEnd?: () => void;
}

export const PremiumInput: React.FC<PremiumInputProps> = ({ 
    label, 
    error, 
    valid, 
    mask,
    onShakeEnd,
    className,
    onChange,
    value,
    ...props 
}) => {
    const [isShaking, setIsShaking] = useState(false);

    useEffect(() => {
        if (error) {
            setIsShaking(true);
            if (navigator.vibrate) navigator.vibrate([10, 30, 10]);
            const timer = setTimeout(() => {
                setIsShaking(false);
                if (onShakeEnd) onShakeEnd();
            }, 400);
            return () => clearTimeout(timer);
        }
    }, [error, onShakeEnd]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!onChange) return;

        let val = e.target.value;
        
        if (mask === 'phone') {
            val = maskPhone(val);
        } else if (mask === 'plate') {
            val = val.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7);
        } else if (mask === 'date') {
            val = maskDate(val);
        }

        // Create a synthetic event
        const syntheticEvent = {
            ...e,
            target: {
                ...e.target,
                value: val
            }
        } as React.ChangeEvent<HTMLInputElement>;

        onChange(syntheticEvent);
    };

    return (
        <div className="space-y-1 w-full">
            {label && (
                <label className="text-[10px] font-bold text-apple-gray uppercase tracking-widest ml-1">
                    {label}
                </label>
            )}
            <input
                {...props}
                value={value}
                onChange={handleChange}
                onFocus={(e) => {
                    if (props.onFocus) props.onFocus(e);
                    e.target.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }}
                className={clsx(
                    "w-full bg-[var(--apple-card-bg)] border-2 border-black/5 dark:border-white/10 rounded-2xl py-4 px-6 transition-all outline-none text-apple-text",
                    "focus:ring-2 focus:ring-apple-blue shadow-sm focus:border-apple-blue/50",
                    isShaking && "shake border-red-500/50",
                    valid && "valid-glow",
                    className
                )}
            />
        </div>
    );
};
