import React, { useState, useEffect, useRef, useCallback } from 'react';
import { MapPin, Loader2, X } from 'lucide-react';

interface IbgeMunicipio {
    id: number;
    nome: string;
    microrregiao: {
        mesorregiao: {
            UF: { sigla: string };
        };
    };
}

interface CidadeIbgeInputProps {
    value?: number;
    onChange: (ibgeCode: number | undefined, cityName?: string) => void;
    className?: string;
}

export const CidadeIbgeInput: React.FC<CidadeIbgeInputProps> = ({ value, onChange, className }) => {
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<IbgeMunicipio[]>([]);
    const [loading, setLoading] = useState(false);
    const [selectedName, setSelectedName] = useState<string | null>(null);
    const [isOpen, setIsOpen] = useState(false);
    const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const containerRef = useRef<HTMLDivElement>(null);

    // On mount or value change, resolve code to name if we don't have it
    useEffect(() => {
        if (value && !selectedName) {
            fetch(`https://servicodados.ibge.gov.br/api/v1/localidades/municipios/${value}`)
                .then(r => r.ok ? r.json() : null)
                .then((m: IbgeMunicipio | null) => {
                    if (m) {
                        setSelectedName(`${m.nome} - ${m.microrregiao.mesorregiao.UF.sigla}`);
                    }
                })
                .catch(() => {});
        }
        if (!value) {
            setSelectedName(null);
        }
    }, [value]);

    const search = useCallback((q: string) => {
        if (q.length < 3) {
            setResults([]);
            setIsOpen(false);
            return;
        }
        if (debounceRef.current) clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(async () => {
            setLoading(true);
            try {
                const res = await fetch(
                    `https://servicodados.ibge.gov.br/api/v1/localidades/municipios?orderBy=nome`
                );
                const all: IbgeMunicipio[] = await res.json();
                const filtered = all
                    .filter(m => m.nome.toLowerCase().includes(q.toLowerCase()))
                    .slice(0, 8);
                setResults(filtered);
                setIsOpen(filtered.length > 0);
            } catch {
                setResults([]);
            } finally {
                setLoading(false);
            }
        }, 350);
    }, []);

    const handleSelect = (m: IbgeMunicipio) => {
        const label = `${m.nome} - ${m.microrregiao.mesorregiao.UF.sigla}`;
        setSelectedName(label);
        setQuery('');
        setResults([]);
        setIsOpen(false);
        onChange(m.id, m.nome);
    };

    const handleClear = () => {
        setSelectedName(null);
        setQuery('');
        setResults([]);
        setIsOpen(false);
        onChange(undefined, undefined);
    };

    // Close dropdown on outside click
    useEffect(() => {
        const handler = (e: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    return (
        <div ref={containerRef} className={`relative ${className ?? ''}`}>
            <label className="text-[8px] font-bold text-apple-gray uppercase tracking-widest ml-1 pl-1">
                Cidade (IBGE)
            </label>

            {selectedName ? (
                // Show selected city chip
                <div className="flex items-center gap-2 bg-apple-blue/10 border border-apple-blue/20 rounded-xl px-3 py-2.5 mt-1">
                    <MapPin size={12} className="text-apple-blue shrink-0" />
                    <span className="text-xs font-bold text-apple-blue flex-1 truncate">{selectedName}</span>
                    {value && (
                        <span className="text-[9px] text-apple-blue/60 font-mono shrink-0">{value}</span>
                    )}
                    <button onClick={handleClear} className="text-apple-blue/60 hover:text-apple-blue">
                        <X size={12} />
                    </button>
                </div>
            ) : (
                // Search input
                <div className="relative mt-1">
                    <MapPin size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-apple-gray" />
                    <input
                        type="text"
                        value={query}
                        onChange={e => { setQuery(e.target.value); search(e.target.value); }}
                        onFocus={() => results.length > 0 && setIsOpen(true)}
                        placeholder="Buscar cidade..."
                        className="w-full bg-[var(--apple-card-bg)] border border-black/5 dark:border-white/10 rounded-xl pl-8 pr-8 py-3 text-xs font-bold outline-none focus:ring-2 focus:ring-apple-blue/50 transition-all placeholder:text-apple-gray/50"
                    />
                    {loading && (
                        <Loader2 size={12} className="absolute right-3 top-1/2 -translate-y-1/2 text-apple-gray animate-spin" />
                    )}
                </div>
            )}

            {/* Dropdown */}
            {isOpen && results.length > 0 && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-[var(--apple-card-bg)] border border-black/10 dark:border-white/10 rounded-2xl shadow-xl z-50 overflow-hidden max-h-52 overflow-y-auto">
                    {results.map(m => {
                        const uf = m.microrregiao.mesorregiao.UF.sigla;
                        return (
                            <button
                                key={m.id}
                                onClick={() => handleSelect(m)}
                                className="w-full text-left px-4 py-2.5 flex items-center justify-between hover:bg-apple-blue/5 active:bg-apple-blue/10 transition-colors"
                            >
                                <span className="text-xs font-bold text-apple-text">{m.nome}</span>
                                <div className="flex items-center gap-2 shrink-0">
                                    <span className="text-[9px] text-apple-gray font-bold uppercase">{uf}</span>
                                    <span className="text-[9px] text-apple-gray/60 font-mono">{m.id}</span>
                                </div>
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
};
