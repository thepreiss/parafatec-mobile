/**
 * Formats an entry timestamp into a human-readable string.
 * Format: "Hoje • HH:mm" or "dd/MM • HH:mm" (24h)
 */
export const formatEntryTime = (timestamp: number): string => {
    const date = new Date(timestamp);
    const now = new Date();
    
    // Check if it's today
    const isToday = date.getDate() === now.getDate() &&
                    date.getMonth() === now.getMonth() &&
                    date.getFullYear() === now.getFullYear();
    
    const timeStr = date.toLocaleTimeString('pt-BR', { 
        hour: '2-digit', 
        minute: '2-digit', 
        hour12: false 
    });
    
    if (isToday) {
        return `Hoje • ${timeStr}`;
    }
    
    const dateStr = date.toLocaleDateString('pt-BR', { 
        day: '2-digit', 
        month: '2-digit' 
    });
    
    return `${dateStr} • ${timeStr}`;
};
