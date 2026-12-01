import React, { useState, useRef, useEffect } from 'react';
import { Music, Save, Trash2, ChevronDown, Check, X } from 'lucide-react';
import { EqSettings, EqCustomPreset } from '../types';
import { BUILTIN_PRESETS } from '../hooks/useEq';

interface EqPresetsProps {
    eq: EqSettings;
    onApplyPreset: (gains: number[]) => void;
    onSaveCustom: (name: string) => void;
    onDeleteCustom: (name: string) => void;
    title: string;
    saveLabel: string;
    deleteLabel: string;
    customLabel: string;
    namePlaceholder: string;
    maxReachedLabel: string;
}

const COLOR_CLASSES: Record<string, string> = {
    emerald: 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300 hover:bg-emerald-500/25',
    cyan:    'bg-cyan-500/15 border-cyan-500/50 text-cyan-300 hover:bg-cyan-500/25',
    amber:   'bg-amber-500/15 border-amber-500/50 text-amber-300 hover:bg-amber-500/25',
    violet:  'bg-violet-500/15 border-violet-500/50 text-violet-300 hover:bg-violet-500/25',
    rose:    'bg-rose-500/15 border-rose-500/50 text-rose-300 hover:bg-rose-500/25',
    blue:    'bg-blue-500/15 border-blue-500/50 text-blue-300 hover:bg-blue-500/25',
};

const COLOR_CLASSES_ACTIVE: Record<string, string> = {
    emerald: 'bg-emerald-500 border-emerald-400 text-slate-950 shadow-lg shadow-emerald-500/30',
    cyan:    'bg-cyan-500 border-cyan-400 text-slate-950 shadow-lg shadow-cyan-500/30',
    amber:   'bg-amber-500 border-amber-400 text-slate-950 shadow-lg shadow-amber-500/30',
    violet:  'bg-violet-500 border-violet-400 text-slate-950 shadow-lg shadow-violet-500/30',
    rose:    'bg-rose-500 border-rose-400 text-slate-950 shadow-lg shadow-rose-500/30',
    blue:    'bg-blue-500 border-blue-400 text-slate-950 shadow-lg shadow-blue-500/30',
};

const areEqual = (a: number[], b: number[]) =>
    a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 0.05);

export const EqPresets: React.FC<EqPresetsProps> = ({
                                                        eq,
                                                        onApplyPreset,
                                                        onSaveCustom,
                                                        onDeleteCustom,
                                                        title,
                                                        saveLabel,
                                                        deleteLabel,
                                                        customLabel,
                                                        namePlaceholder,
                                                        maxReachedLabel,
                                                    }) => {
    const [showSaveInput, setShowSaveInput] = useState(false);
    const [newName, setNewName] = useState('');
    const [showCustomMenu, setShowCustomMenu] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    const currentGains = eq.gains_db;
    const customCount = eq.custom_presets.length;
    const maxReached = customCount >= eq.max_custom_presets;

    // Fechar menu ao clicar fora
    useEffect(() => {
        if (!showCustomMenu) return;
        const handleClick = (e: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
                setShowCustomMenu(false);
            }
        };
        window.addEventListener('mousedown', handleClick);
        return () => window.removeEventListener('mousedown', handleClick);
    }, [showCustomMenu]);

    const handleSave = () => {
        const name = newName.trim();
        if (!name) return;
        onSaveCustom(name);
        setNewName('');
        setShowSaveInput(false);
    };

    return (
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-3 shadow-lg space-y-2">
            {/* Header */}
            <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-violet-500/10 border border-violet-500/20 text-violet-400">
                        <Music className="w-3.5 h-3.5" />
                    </div>
                    <h3 className="text-xs font-bold text-slate-200 tracking-wide uppercase font-mono">
                        {title}
                    </h3>
                </div>
                <span className="text-[10px] text-slate-500 font-mono">
                    {customCount}/{eq.max_custom_presets}
                </span>
            </div>

            {/* Presets built-in (grid 3x2) */}
            <div className="grid grid-cols-3 gap-1.5">
                {BUILTIN_PRESETS.map((p) => {
                    const isActive = areEqual(currentGains, p.gains_db);
                    const colorActive = COLOR_CLASSES_ACTIVE[p.color] || COLOR_CLASSES_ACTIVE.emerald;
                    const colorInactive = COLOR_CLASSES[p.color] || COLOR_CLASSES.emerald;

                    return (
                        <button
                            key={p.id}
                            onClick={() => onApplyPreset(p.gains_db)}
                            className={`group relative px-2 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wide transition-all cursor-pointer border ${
                                isActive
                                    ? colorActive
                                    : `bg-slate-950/60 border-slate-700/60 text-slate-300 hover:border-slate-500 ${colorInactive.split(' ').slice(-1)[0]}`
                            }`}
                            title={p.name}
                        >
                            <span className="block truncate">{p.name}</span>
                            {isActive && (
                                <Check className="w-3 h-3 absolute top-1 right-1" />
                            )}
                        </button>
                    );
                })}
            </div>

            {/* Custom presets */}
            <div className="space-y-2">
                {/* Botão guardar atual / dropdown custom */}
                <div className="flex items-center gap-1.5">
                    {/* Dropdown custom */}
                    <div ref={menuRef} className="relative flex-1">
                        <button
                            onClick={() => setShowCustomMenu(!showCustomMenu)}
                            disabled={customCount === 0}
                            className={`w-full flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg text-[10px] font-semibold transition-all cursor-pointer border ${
                                customCount === 0
                                    ? 'bg-slate-950/40 border-slate-800 text-slate-600 cursor-not-allowed'
                                    : 'bg-slate-950/60 border-slate-700/60 text-slate-300 hover:border-violet-500/50 hover:text-violet-300'
                            }`}
                        >
                            <span className="truncate">
                                {customLabel} ({customCount})
                            </span>
                            <ChevronDown
                                className={`w-3 h-3 shrink-0 transition-transform ${
                                    showCustomMenu ? 'rotate-180' : ''
                                }`}
                            />
                        </button>

                        {showCustomMenu && customCount > 0 && (
                            <div className="absolute z-20 top-full left-0 right-0 mt-1 bg-slate-950 border border-violet-500/30 rounded-lg shadow-2xl overflow-hidden">
                                {eq.custom_presets.map((p) => (
                                    <div
                                        key={p.name}
                                        className="flex items-center justify-between gap-1 px-2.5 py-1.5 hover:bg-slate-800/80 transition-colors group/custom"
                                    >
                                        <button
                                            onClick={() => {
                                                onApplyPreset(p.gains_db);
                                                setShowCustomMenu(false);
                                            }}
                                            className="flex-1 text-left text-[11px] text-slate-300 hover:text-violet-300 font-mono truncate cursor-pointer"
                                        >
                                            {p.name}
                                        </button>
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                onDeleteCustom(p.name);
                                            }}
                                            className="opacity-0 group-hover/custom:opacity-100 p-1 rounded text-slate-500 hover:text-rose-400 hover:bg-rose-950/40 transition-all cursor-pointer"
                                            title={deleteLabel}
                                        >
                                            <Trash2 className="w-3 h-3" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Botão guardar */}
                    <button
                        onClick={() => {
                            if (maxReached) return;
                            setShowSaveInput(true);
                        }}
                        disabled={maxReached}
                        className={`shrink-0 p-1.5 rounded-lg transition-all cursor-pointer border ${
                            maxReached
                                ? 'bg-slate-950/40 border-slate-800 text-slate-600 cursor-not-allowed'
                                : 'bg-violet-500/15 border-violet-500/40 text-violet-300 hover:bg-violet-500/25'
                        }`}
                        title={maxReached ? maxReachedLabel : saveLabel}
                    >
                        <Save className="w-3.5 h-3.5" />
                    </button>
                </div>

                {/* Input inline para guardar (aparece quando clicas no botão Save) */}
                {showSaveInput && !maxReached && (
                    <div className="flex items-center gap-1.5 animate-in fade-in slide-in-from-top-1">
                        <input
                            type="text"
                            value={newName}
                            onChange={(e) => setNewName(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSave();
                                if (e.key === 'Escape') {
                                    setShowSaveInput(false);
                                    setNewName('');
                                }
                            }}
                            placeholder={namePlaceholder}
                            autoFocus
                            maxLength={20}
                            className="flex-1 bg-slate-950/80 border border-violet-500/50 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-violet-500 font-mono"
                        />
                        <button
                            onClick={handleSave}
                            disabled={!newName.trim()}
                            className="p-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                            <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                            onClick={() => {
                                setShowSaveInput(false);
                                setNewName('');
                            }}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 transition-colors cursor-pointer"
                        >
                            <X className="w-3.5 h-3.5" />
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};