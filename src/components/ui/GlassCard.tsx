import React from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
    children: React.ReactNode;
}

export const GlassCard = ({ children, className, ...props }: GlassCardProps) => {
    return (
        <div
            className={cn(
                "glass-effect premium-card p-4 shadow-lg transition-all duration-200 tap-feedback",
                className
            )}
            {...props}
        >
            {children}
        </div>
    );
};
