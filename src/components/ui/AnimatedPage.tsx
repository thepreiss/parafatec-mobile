import React, { memo } from 'react';
import { motion } from 'framer-motion';

interface AnimatedPageProps {
    children: React.ReactNode;
    className?: string;
}

const pageVariants = {
    initial: {
        opacity: 0,
        y: 8,
        scale: 0.98
    },
    animate: {
        opacity: 1,
        y: 0,
        scale: 1,
        transition: {
            duration: 0.4,
            ease: [0.32, 0.72, 0, 1] as [number, number, number, number] // Refined iOS Spring-like ease
        }
    },
    exit: {
        opacity: 0,
        y: -4,
        transition: {
            duration: 0.25,
            ease: [0.4, 0, 0.2, 1] as [number, number, number, number]
        }
    }
};

export const AnimatedPage: React.FC<AnimatedPageProps> = memo(({ children, className }) => {
    return (
        <motion.div
            variants={pageVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            className={className}
        >
            {children}
        </motion.div>
    );
});

AnimatedPage.displayName = 'AnimatedPage';
