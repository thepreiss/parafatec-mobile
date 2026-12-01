import React, { memo, useCallback } from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface HapticButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
}

const VARIANTS = {
  primary: "bg-apple-blue text-white active:brightness-90",
  secondary: "bg-apple-light-gray/20 dark:bg-white/10 text-apple-text active:bg-apple-light-gray/30",
  outline: "border-2 border-apple-blue text-apple-blue active:bg-apple-blue/10",
  ghost: "text-apple-blue active:bg-apple-blue/10",
};

export const HapticButton: React.FC<HapticButtonProps> = memo(({ 
  children, 
  className, 
  variant = 'primary', 
  onClick, 
  ...props 
}) => {
  
  const handlePress = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    if (navigator.vibrate) {
      navigator.vibrate(10);
    }
    if (onClick) onClick(e);
  }, [onClick]);

  return (
    <button 
      className={cn(
        "flex items-center justify-center p-3 rounded-2xl font-bold transition-all duration-300 active:scale-[0.96] select-none touch-none",
        "active:brightness-90 ease-[var(--spring-easing)] will-change-transform",
        VARIANTS[variant],
        className
      )} 
      onClick={handlePress}
      {...props}
    >
      {children}
    </button>
  );
});

HapticButton.displayName = 'HapticButton';
