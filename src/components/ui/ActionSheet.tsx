import React from 'react';
import { Drawer } from 'vaul';

interface ActionSheetOption {
    label: string;
    onClick: () => void;
    icon?: React.ReactNode;
    destructive?: boolean;
}

interface ActionSheetProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title?: string;
    description?: string;
    options: ActionSheetOption[];
}

export const ActionSheet: React.FC<ActionSheetProps> = ({
    open,
    onOpenChange,
    title,
    description,
    options
}) => {
    return (
        <Drawer.Root open={open} onOpenChange={onOpenChange}>
            <Drawer.Portal>
                <Drawer.Overlay className="fixed inset-0 bg-black/40 z-[110] backdrop-blur-[2px] transition-all duration-300" />
                <Drawer.Content 
                    aria-describedby={undefined}
                    className="flex flex-col fixed bottom-0 left-0 right-0 z-[111] outline-none max-w-lg mx-auto px-2 pb-4 ios-safe-bottom"
                >
                    <div className="flex flex-col w-full gap-2">
                        {/* Actions Group */}
                        <div className="flex flex-col w-full bg-white/80 dark:bg-[#1C1C1E]/80 backdrop-blur-xl rounded-[14pt] overflow-hidden divide-y divide-black/10 dark:divide-white/10 shadow-xl">
                            {(title || description) && (
                                <div className="px-4 py-3 text-center">
                                    {title && (
                                        <Drawer.Title className="text-xs font-semibold text-apple-gray/60 dark:text-apple-gray uppercase tracking-wider">
                                            {title}
                                        </Drawer.Title>
                                    )}
                                    {description && (
                                        <Drawer.Description className="text-[11px] text-apple-gray/50 dark:text-apple-gray/40 mt-0.5">
                                            {description}
                                        </Drawer.Description>
                                    )}
                                </div>
                            )}
                            {options.map((option, idx) => (
                                <button
                                    key={idx}
                                    onClick={() => {
                                        option.onClick();
                                        onOpenChange(false);
                                    }}
                                    className={`w-full py-4 px-4 flex items-center justify-center font-semibold text-[17px] tracking-tight active:bg-black/5 dark:active:bg-white/5 transition-colors ${
                                        option.destructive ? 'text-red-500' : 'text-apple-blue'
                                    }`}
                                >
                                    {option.icon && <span className="mr-3 shrink-0">{option.icon}</span>}
                                    {option.label}
                                </button>
                            ))}
                        </div>

                        {/* Cancel Button */}
                        <button
                            onClick={() => onOpenChange(false)}
                            className="w-full py-4 bg-white dark:bg-[#1C1C1E] backdrop-blur-xl rounded-[14pt] text-[17px] font-bold text-apple-blue tracking-tight shadow-xl active:bg-black/5 dark:active:bg-white/5 transition-colors"
                        >
                            Cancelar
                        </button>
                    </div>
                </Drawer.Content>
            </Drawer.Portal>
        </Drawer.Root>
    );
};
