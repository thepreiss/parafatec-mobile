import React from 'react';
import { Drawer } from 'vaul';

interface BottomDrawerProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title?: string;
    children: React.ReactNode;
}

export const BottomDrawer: React.FC<BottomDrawerProps> = ({
    open,
    onOpenChange,
    title,
    children
}) => {
    return (
        <Drawer.Root open={open} onOpenChange={onOpenChange} shouldScaleBackground={false}>
            <Drawer.Portal>
                <Drawer.Overlay className="fixed inset-0 bg-black/60 z-[100] backdrop-blur-sm transition-all duration-500" />
                <Drawer.Content 
                    aria-describedby={undefined}
                    className="material-vibrant flex flex-col rounded-t-[38px] max-h-[85vh] fixed bottom-0 left-0 right-0 z-[101] outline-none shadow-2xl overflow-hidden border-t border-white/40 dark:border-white/5 mx-auto max-w-lg"
                >
                    <div className="flex-1 overflow-y-auto w-full bg-white/95 dark:bg-[#121212]/98 backdrop-blur-2xl scrollbar-hide">
                        <div className="mx-auto w-10 h-1.2 flex-shrink-0 rounded-full bg-apple-gray/30 dark:bg-white/10 my-4" />
                        <div className="max-w-md mx-auto p-4 pt-0">
                            {title && (
                                <Drawer.Title className="text-2xl font-black mb-6 px-2 tracking-tight">
                                    {title}
                                </Drawer.Title>
                            )}
                            <div className="px-2 pb-10 ios-safe-bottom">
                                {children}
                            </div>
                        </div>
                    </div>
                </Drawer.Content>
            </Drawer.Portal>
        </Drawer.Root>
    );
};
