import React from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> { }

export const Skeleton = ({ className, ...props }: SkeletonProps) => {
    return (
        <div
            className={cn("skeleton rounded-md", className)}
            {...props}
        />
    );
};
