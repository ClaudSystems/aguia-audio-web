import React, { useRef, useState, useCallback, useEffect } from 'react';
import { RotateCcw, Power } from 'lucide-react';
import { EqSettings } from '../types';

interface EqGraphProps {
    eq: EqSettings;
    onGainChange: (index: number, value: number) => void;
    onToggleEnabled: (enabled: boolean) => void;
    onReset: () => void;
    title: string;
    enabledLabel: string;
    disabledLabel: string;
    resetLabel: string;
    tooltipFormat: (freq: number, gain: number) => string;
}

// ─── Constantes visuais ──────────────────────────────────────
const PADDING = { top: 12, right: 12, bottom: 22, left: 32 };
const HEIGHT = 140;
const POINT_RADIUS = 4.5;
const POINT_HIT_RADIUS = 13;

export const EqGraph: React.FC<EqGraphProps> = ({
                                                    eq,
                                                    onGainChange,
                                                    onToggleEnabled,
                                                    onReset,
                                                    title,
                                                    enabledLabel,
                                                    disabledLabel,
                                                    resetLabel,
                                                    tooltipFormat,
                                                }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const svgRef = useRef<SVGSVGElement>(null);
    const [width, setWidth] = useState(560);
    const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
    const [hoverIndex, setHoverIndex] = useState<number | null>(null);

    // ─── Medir largura do container (responsivo) ─────────────
    useEffect(() => {
        if (!containerRef.current) return;
        const updateWidth = () => {
            if (containerRef.current) {
                setWidth(containerRef.current.clientWidth);
            }
        };
        updateWidth();
        const ro = new ResizeObserver(updateWidth);
        ro.observe(containerRef.current);
        return () => ro.disconnect();
    }, []);

    // ─── Geometria ────────────────────────────────────────────
    const graphWidth = Math.max(280, width - PADDING.left - PADDING.right);
    const graphHeight = HEIGHT - PADDING.top - PADDING.bottom;

    const freqToX = (freq: number) => {
        // Escala logarítmica (20Hz a 20kHz)
        const minLog = Math.log10(20);
        const maxLog = Math.log10(20000);
        const t = (Math.log10(freq) - minLog) / (maxLog - minLog);
        return PADDING.left + t * graphWidth;
    };

    const gainToY = (gain: number) => {
        const t = (eq.gain_max - gain) / (eq.gain_max - eq.gain_min);
        return PADDING.top + t * graphHeight;
    };

    // ─── Coordenadas dos pontos ───────────────────────────────
    const points = eq.frequencies.map((freq, i) => ({
        x: freqToX(freq),
        y: gainToY(eq.gains_db[i] ?? 0),
        freq,
        gain: eq.gains_db[i] ?? 0,
        index: i,
    }));

    // ─── Path da curva (Catmull-Rom suavizado) ────────────────
    const buildSmoothPath = () => {
        if (points.length === 0) return '';
        let d = `M ${points[0].x} ${points[0].y}`;
        for (let i = 0; i < points.length - 1; i++) {
            const p0 = points[i];
            const p1 = points[i + 1];
            const cx = (p0.x + p1.x) / 2;
            d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
        }
        return d;
    };

    // ─── Path preenchido (para gradiente) ─────────────────────
    const buildFillPath = () => {
        if (points.length === 0) return '';
        const zeroY = gainToY(0);
        let d = `M ${points[0].x} ${zeroY}`;
        d += ` L ${points[0].x} ${points[0].y}`;
        for (let i = 0; i < points.length - 1; i++) {
            const p0 = points[i];
            const p1 = points[i + 1];
            const cx = (p0.x + p1.x) / 2;
            d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
        }
        d += ` L ${points[points.length - 1].x} ${zeroY} Z`;
        return d;
    };

    // ─── Interação: clique + drag ─────────────────────────────
    const getEventPosition = (e: React.MouseEvent | MouseEvent | React.TouchEvent | TouchEvent) => {
        if (!svgRef.current) return null;
        const rect = svgRef.current.getBoundingClientRect();
        let clientX: number, clientY: number;

        if ('touches' in e && e.touches.length > 0) {
            clientX = e.touches[0].clientX;
            clientY = e.touches[0].clientY;
        } else if ('changedTouches' in e && e.changedTouches.length > 0) {
            clientX = e.changedTouches[0].clientX;
            clientY = e.changedTouches[0].clientY;
        } else {
            clientX = (e as React.MouseEvent).clientX;
            clientY = (e as React.MouseEvent).clientY;
        }

        return {
            x: clientX - rect.left,
            y: clientY - rect.top,
        };
    };

    const findNearestPoint = (x: number, y: number) => {
        let nearest = -1;
        let minDist = POINT_HIT_RADIUS;
        points.forEach((p, i) => {
            const dist = Math.hypot(p.x - x, p.y - y);
            if (dist < minDist) {
                minDist = dist;
                nearest = i;
            }
        });
        return nearest;
    };

    const handleStart = (e: React.MouseEvent | React.TouchEvent) => {
        if (!eq.enabled) return;
        const pos = getEventPosition(e);
        if (!pos) return;
        const idx = findNearestPoint(pos.x, pos.y);
        if (idx >= 0) {
            e.preventDefault();
            setDraggingIndex(idx);
        }
    };

    const handleMove = useCallback((e: MouseEvent | TouchEvent) => {
        if (draggingIndex === null || !svgRef.current) return;
        const pos = getEventPosition(e);
        if (!pos) return;

        const t = (pos.y - PADDING.top) / graphHeight;
        const gain = eq.gain_max - t * (eq.gain_max - eq.gain_min);
        const clamped = Math.max(eq.gain_min, Math.min(eq.gain_max, gain));

        // Arredondar a 0.5 dB
        const rounded = Math.round(clamped * 2) / 2;

        if (rounded !== eq.gains_db[draggingIndex]) {
            onGainChange(draggingIndex, rounded);
        }
    }, [draggingIndex, graphHeight, eq.gain_max, eq.gain_min, eq.gains_db, onGainChange]);

    const handleEnd = useCallback(() => {
        setDraggingIndex(null);
    }, []);

    useEffect(() => {
        if (draggingIndex === null) return;
        window.addEventListener('mousemove', handleMove);
        window.addEventListener('mouseup', handleEnd);
        window.addEventListener('touchmove', handleMove, { passive: false });
        window.addEventListener('touchend', handleEnd);
        return () => {
            window.removeEventListener('mousemove', handleMove);
            window.removeEventListener('mouseup', handleEnd);
            window.removeEventListener('touchmove', handleMove);
            window.removeEventListener('touchend', handleEnd);
        };
    }, [draggingIndex, handleMove, handleEnd]);

    // ─── Grid: linhas de ganho ────────────────────────────────
    const gainLines = [-12, -6, 0, 6, 12];
    const freqLines = [
        { f: 31, label: '31' },
        { f: 125, label: '125' },
        { f: 500, label: '500' },
        { f: 2000, label: '2k' },
        { f: 8000, label: '8k' },
        { f: 16000, label: '16k' },
    ];

    return (
        <div
            ref={containerRef}
            className={`bg-slate-900/80 border border-slate-800 rounded-2xl shadow-lg transition-all ${
                eq.enabled ? 'p-2.5 space-y-1.5' : 'p-2 space-y-0'
            }`}
        >
            {/* Header */}
            <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-slate-200 tracking-wide uppercase font-mono">
                    {title}
                </h3>

                <div className="flex items-center gap-1.5">
                    {/* Power (toggle on/off) */}
                    <button
                        onClick={() => onToggleEnabled(!eq.enabled)}
                        title={eq.enabled ? enabledLabel : disabledLabel}
                        className={`p-1.5 rounded-lg transition-all cursor-pointer border ${
                            eq.enabled
                                ? 'bg-amber-500/20 border-amber-500/50 text-amber-300 hover:bg-amber-500/30'
                                : 'bg-slate-800/80 border-slate-700/60 text-slate-500 hover:text-white hover:border-slate-500'
                        }`}
                    >
                        <Power className="w-3.5 h-3.5" />
                    </button>

                    {/* Reset */}
                    <button
                        onClick={onReset}
                        className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer border border-slate-700"
                        title={resetLabel}
                    >
                        <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                </div>
            </div>

            {/* Gráfico SVG — só visível quando EQ está ligado */}
            {eq.enabled && (
            <div className="relative">
                <svg
                    ref={svgRef}
                    width={width}
                    height={HEIGHT}
                    className={`select-none ${eq.enabled ? 'cursor-crosshair' : 'cursor-not-allowed opacity-50'}`}
                    onMouseDown={handleStart}
                    onTouchStart={handleStart}
                >
                    <defs>
                        <linearGradient id="eqFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="rgb(251, 191, 36)" stopOpacity="0.35" />
                            <stop offset="100%" stopColor="rgb(251, 191, 36)" stopOpacity="0.02" />
                        </linearGradient>
                        <linearGradient id="eqStroke" x1="0" y1="0" x2="1" y2="0">
                            <stop offset="0%" stopColor="rgb(244, 114, 182)" />
                            <stop offset="50%" stopColor="rgb(251, 191, 36)" />
                            <stop offset="100%" stopColor="rgb(56, 189, 248)" />
                        </linearGradient>
                    </defs>

                    {/* Grid: linhas horizontais (dB) */}
                    {gainLines.map((g) => {
                        const y = gainToY(g);
                        const isZero = g === 0;
                        return (
                            <g key={`g-${g}`}>
                                <line
                                    x1={PADDING.left}
                                    y1={y}
                                    x2={PADDING.left + graphWidth}
                                    y2={y}
                                    stroke={isZero ? 'rgb(71, 85, 105)' : 'rgb(30, 41, 59)'}
                                    strokeWidth={isZero ? 1.2 : 1}
                                    strokeDasharray={isZero ? '' : '3 4'}
                                />
                                <text
                                    x={PADDING.left - 6}
                                    y={y + 3}
                                    textAnchor="end"
                                    className="fill-slate-500 font-mono"
                                    fontSize="9"
                                >
                                    {g > 0 ? `+${g}` : g}
                                </text>
                            </g>
                        );
                    })}

                    {/* Grid: linhas verticais (freq) */}
                    {freqLines.map(({ f, label }) => {
                        const x = freqToX(f);
                        return (
                            <g key={`f-${f}`}>
                                <line
                                    x1={x}
                                    y1={PADDING.top}
                                    x2={x}
                                    y2={PADDING.top + graphHeight}
                                    stroke="rgb(30, 41, 59)"
                                    strokeWidth="1"
                                    strokeDasharray="2 4"
                                />
                                <text
                                    x={x}
                                    y={HEIGHT - 8}
                                    textAnchor="middle"
                                    className="fill-slate-500 font-mono"
                                    fontSize="9"
                                >
                                    {label}
                                </text>
                            </g>
                        );
                    })}

                    {/* Área preenchida */}
                    <path
                        d={buildFillPath()}
                        fill="url(#eqFill)"
                        className="transition-all duration-150"
                    />

                    {/* Curva principal */}
                    <path
                        d={buildSmoothPath()}
                        fill="none"
                        stroke="url(#eqStroke)"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="transition-all duration-150"
                    />

                    {/* Pontos interativos */}
                    {points.map((p) => {
                        const isActive = draggingIndex === p.index || hoverIndex === p.index;
                        return (
                            <g key={p.index}>
                                {/* Área invisível maior para hit-test */}
                                <circle
                                    cx={p.x}
                                    cy={p.y}
                                    r={POINT_HIT_RADIUS}
                                    fill="transparent"
                                    className="cursor-grab"
                                    onMouseEnter={() => setHoverIndex(p.index)}
                                    onMouseLeave={() => setHoverIndex(null)}
                                />
                                {/* Halo */}
                                {isActive && (
                                    <circle
                                        cx={p.x}
                                        cy={p.y}
                                        r={POINT_RADIUS + 4}
                                        fill="rgb(251, 191, 36)"
                                        opacity="0.25"
                                    />
                                )}
                                {/* Ponto */}
                                <circle
                                    cx={p.x}
                                    cy={p.y}
                                    r={POINT_RADIUS}
                                    fill={isActive ? 'rgb(251, 191, 36)' : 'rgb(15, 23, 42)'}
                                    stroke={isActive ? 'rgb(251, 191, 36)' : 'rgb(148, 163, 184)'}
                                    strokeWidth="2"
                                    className="pointer-events-none transition-all"
                                />
                            </g>
                        );
                    })}
                </svg>

                {/* Tooltip flutuante */}
                {hoverIndex !== null && !draggingIndex && (
                    <div
                        className="absolute pointer-events-none bg-slate-950/95 border border-amber-500/40 rounded-md px-2 py-1 text-[10px] font-mono text-amber-200 shadow-lg z-10 whitespace-nowrap"
                        style={{
                            left: `${points[hoverIndex].x}px`,
                            top: `${points[hoverIndex].y - 36}px`,
                            transform: 'translateX(-50%)',
                        }}
                    >
                        {tooltipFormat(points[hoverIndex].freq, points[hoverIndex].gain)}
                    </div>
                )}
            </div>
            )}

            {/* Rodapé: dB atuais — só visível quando EQ está ligado */}
            {eq.enabled && (
                <div className="grid grid-cols-10 gap-1 text-[9px] font-mono text-slate-500">
                    {eq.gains_db.map((g, i) => (
                        <div key={i} className="text-center">
                            <div className={g > 0 ? 'text-emerald-400' : g < 0 ? 'text-rose-400' : 'text-slate-500'}>
                                {g > 0 ? `+${g.toFixed(1)}` : g.toFixed(1)}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* (removido — o card fica só com o header quando OFF) */}
        </div>
    );
};