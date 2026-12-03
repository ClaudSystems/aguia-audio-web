import React, { useState } from 'react';
import {
    Play,
    Pause,
    Trash2,
    Search,
    Download,
    Edit2,
    Check,
    X,
    Clock,
    HardDrive,
    Sparkles,
    ArrowUpDown,
    Music4,
    Folder,
    Filter,
    Upload,
} from 'lucide-react';
import { Track, Folder as FolderType } from '../types';

interface TrackListProps {
    tracks: Track[];
    folders: FolderType[];
    currentTrack: Track | null;
    isPlayingAudio: boolean;
    onPlay: (track: Track) => void;
    onDelete: (id: string) => void;
    onRename: (id: string, newName: string) => void;
    onChangeFolder: (trackId: string, folderName: string) => void;
    onDeleteAll: () => void;
    /** Importar um ficheiro de áudio de outra pasta (para editar). */
    onImport?: () => void;
    importLabel?: string;
    importTitle?: string;
    lastRecording: Track | null;
    title: string;
    noRecordingsLabel: string;
    noRecordingsDesc: string;
    searchPlaceholder: string;
    deleteAllLabel: string;
    lastTrackLabel: string;
    listenLabel: string;
    pauseLabel: string;
    playLabel: string;
    newestLabel: string;
    oldestLabel: string;
    longestLabel: string;
    nameLabel: string;
    mainFolderLabel: string;
    deleteAllTitle: string;
    renameTitle: string;
    downloadTitle: string;
    deleteTitle: string;
    moveFolderTitle: string;
    allSizesLabel: string;
    smallSizeLabel: string;
    mediumSizeLabel: string;
    largeSizeLabel: string;
    largestSizeLabel: string;
}

export const TrackList: React.FC<TrackListProps> = ({
                                                        tracks,
                                                        folders,
                                                        currentTrack,
                                                        isPlayingAudio,
                                                        onPlay,
                                                        onDelete,
                                                        onRename,
                                                        onChangeFolder,
                                                        onDeleteAll,
                                                        onImport,
                                                        importLabel,
                                                        importTitle,
                                                        lastRecording,
                                                        title,
                                                        noRecordingsLabel,
                                                        noRecordingsDesc,
                                                        searchPlaceholder,
                                                        deleteAllLabel,
                                                        lastTrackLabel,
                                                        listenLabel,
                                                        pauseLabel,
                                                        playLabel,
                                                        newestLabel,
                                                        oldestLabel,
                                                        longestLabel,
                                                        nameLabel,
                                                        mainFolderLabel,
                                                        deleteAllTitle,
                                                        renameTitle,
                                                        downloadTitle,
                                                        deleteTitle,
                                                        moveFolderTitle,
                                                        allSizesLabel,
                                                        smallSizeLabel,
                                                        mediumSizeLabel,
                                                        largeSizeLabel,
                                                        largestSizeLabel,
                                                    }) => {
    const [searchQuery, setSearchQuery] = useState('');
    const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'name' | 'duration' | 'size'>('newest');
    const [sizeFilter, setSizeFilter] = useState<'all' | 'small' | 'medium' | 'large'>('all');
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editName, setEditName] = useState('');

    const formatBytes = (bytes: number) => {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
    };

    const formatDuration = (seconds: number) => {
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    };

    const formatDate = (isoString: string) => {
        try {
            const d = new Date(isoString);
            return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' • ' + d.toLocaleDateString([], { day: '2-digit', month: 'short' });
        } catch {
            return isoString;
        }
    };

    // Função para categorizar por tamanho
    const getSizeCategory = (bytes: number): 'small' | 'medium' | 'large' => {
        const mb = bytes / (1024 * 1024);
        if (mb < 1) return 'small';
        if (mb < 10) return 'medium';
        return 'large';
    };

    const filteredTracks = tracks
        .filter((t) => {
            const matchesSearch = t.filename.toLowerCase().includes(searchQuery.toLowerCase()) ||
                t.path.toLowerCase().includes(searchQuery.toLowerCase());
            const matchesSize = sizeFilter === 'all' || getSizeCategory(t.size) === sizeFilter;
            return matchesSearch && matchesSize;
        })
        .sort((a, b) => {
            if (sortBy === 'newest') return new Date(b.created).getTime() - new Date(a.created).getTime();
            if (sortBy === 'oldest') return new Date(a.created).getTime() - new Date(b.created).getTime();
            if (sortBy === 'name') return a.filename.localeCompare(b.filename);
            if (sortBy === 'duration') return b.duration - a.duration;
            if (sortBy === 'size') return b.size - a.size;
            return 0;
        });

    const handleStartRename = (track: Track) => {
        setEditingId(track.id);
        setEditName(track.filename.replace(/\.[^/.]+$/, ''));
    };

    const handleSaveRename = (trackId: string) => {
        if (editName.trim()) {
            onRename(trackId, editName.trim());
        }
        setEditingId(null);
    };

    const handleDownload = (track: Track) => {
        if (track.blobUrl) {
            const a = document.createElement('a');
            a.href = track.blobUrl;
            a.download = track.filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
        } else {
            const blob = new Blob(['Mock audio recording data'], { type: 'audio/mp3' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = track.filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
        }
    };

    return (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col gap-5">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
                <div className="flex items-center gap-2">
                    <Music4 className="w-5 h-5 text-emerald-400" />
                    <h2 className="text-sm font-bold text-white uppercase font-mono tracking-wider">
                        {title} ({filteredTracks.length})
                    </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {/* Search */}
                    <div className="relative flex items-center bg-slate-950/80 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-300 w-full sm:w-48 focus-within:border-emerald-500/60 transition-colors">
                        <Search className="w-3.5 h-3.5 text-slate-500 mr-2 shrink-0" />
                        <input
                            type="text"
                            placeholder={searchPlaceholder}
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="bg-transparent text-xs text-white placeholder-slate-500 focus:outline-none w-full"
                        />
                        {searchQuery && (
                            <button onClick={() => setSearchQuery('')} className="text-slate-500 hover:text-white ml-1">
                                <X className="w-3.5 h-3.5" />
                            </button>
                        )}
                    </div>

                    {/* Size Filter */}
                    <div className="flex items-center bg-slate-950/80 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-slate-300">
                        <Filter className="w-3.5 h-3.5 text-cyan-400 mr-1.5" />
                        <select
                            value={sizeFilter}
                            onChange={(e) => setSizeFilter(e.target.value as 'all' | 'small' | 'medium' | 'large')}
                            className="bg-transparent text-xs text-slate-200 focus:outline-none cursor-pointer"
                            title="Filtrar por tamanho"
                        >
                            <option value="all" className="bg-slate-900 text-slate-200">{allSizesLabel}</option>
                            <option value="small" className="bg-slate-900 text-slate-200">{smallSizeLabel}</option>
                            <option value="medium" className="bg-slate-900 text-slate-200">{mediumSizeLabel}</option>
                            <option value="large" className="bg-slate-900 text-slate-200">{largeSizeLabel}</option>
                        </select>
                    </div>

                    {/* Sort */}
                    <div className="flex items-center bg-slate-950/80 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-slate-300">
                        <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 mr-1.5" />
                        <select
                            value={sortBy}
                            onChange={(e) => setSortBy(e.target.value as 'newest' | 'oldest' | 'name' | 'duration' | 'size')}
                            className="bg-transparent text-xs text-slate-200 focus:outline-none cursor-pointer"
                        >
                            <option value="newest" className="bg-slate-900 text-slate-200">{newestLabel}</option>
                            <option value="oldest" className="bg-slate-900 text-slate-200">{oldestLabel}</option>
                            <option value="duration" className="bg-slate-900 text-slate-200">{longestLabel}</option>
                            <option value="size" className="bg-slate-900 text-slate-200">{largestSizeLabel}</option>
                            <option value="name" className="bg-slate-900 text-slate-200">{nameLabel}</option>
                        </select>
                    </div>

                    {onImport && (
                        <button
                            id="import-audio-btn"
                            onClick={onImport}
                            className="px-3 py-1.5 rounded-xl text-xs font-semibold text-amber-300 hover:text-amber-200 bg-amber-950/30 hover:bg-amber-950/50 border border-amber-700/40 transition-colors flex items-center gap-1.5 cursor-pointer"
                            title={importTitle}
                        >
                            <Upload className="w-3.5 h-3.5" />
                            <span>{importLabel}</span>
                        </button>
                    )}

                    {tracks.length > 0 && (
                        <button
                            id="delete-all-recordings-btn"
                            onClick={onDeleteAll}
                            className="px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-400 hover:text-rose-300 bg-rose-950/30 hover:bg-rose-950/50 border border-rose-800/40 transition-colors flex items-center gap-1.5 cursor-pointer ml-auto sm:ml-0"
                            title={deleteAllTitle}
                        >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">{deleteAllLabel}</span>
                        </button>
                    )}
                </div>
            </div>

            {/* Last Recording Banner */}
            {lastRecording && (
                <div className="bg-gradient-to-r from-emerald-950/40 via-slate-900 to-slate-950 border border-emerald-500/30 rounded-xl p-3 flex items-center justify-between gap-3 shadow-md animate-in fade-in">
                    <div className="flex items-center gap-3 overflow-hidden">
                        <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center shrink-0">
                            <Sparkles className="w-4 h-4 text-emerald-400" />
                        </div>
                        <div className="truncate">
                            <div className="text-[11px] font-mono uppercase text-emerald-400 font-bold tracking-wider">
                                {lastTrackLabel}
                            </div>
                            <div className="text-xs font-semibold text-white truncate font-mono">
                                {lastRecording.filename}
                            </div>
                        </div>
                    </div>

                    <button
                        onClick={() => onPlay(lastRecording)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-md shadow-emerald-600/30 shrink-0 cursor-pointer"
                    >
                        {currentTrack?.id === lastRecording.id && isPlayingAudio ? (
                            <>
                                <Pause className="w-3.5 h-3.5" />
                                <span>{pauseLabel}</span>
                            </>
                        ) : (
                            <>
                                <Play className="w-3.5 h-3.5 fill-white" />
                                <span>{listenLabel}</span>
                            </>
                        )}
                    </button>
                </div>
            )}

            {/* Tracks List */}
            {filteredTracks.length === 0 ? (
                <div className="py-12 flex flex-col items-center justify-center text-center px-4">
                    <div className="w-14 h-14 rounded-2xl bg-slate-800/60 border border-slate-700/60 flex items-center justify-center text-2xl text-slate-500 mb-3">
                        🎵
                    </div>
                    <h3 className="text-sm font-semibold text-slate-300">{noRecordingsLabel}</h3>
                    <p className="text-xs text-slate-500 max-w-sm mt-1">{noRecordingsDesc}</p>
                </div>
            ) : (
                <div className="space-y-2 max-h-[480px] overflow-y-auto pr-1">
                    {filteredTracks.map((track) => {
                        const isPlayingThis = currentTrack?.id === track.id && isPlayingAudio;
                        const isEditing = editingId === track.id;

                        return (
                            <div
                                key={track.id}
                                className={`p-3 sm:p-3.5 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 group ${
                                    currentTrack?.id === track.id
                                        ? 'bg-slate-800/90 border-emerald-500/50 shadow-md shadow-emerald-950/20'
                                        : 'bg-slate-950/50 hover:bg-slate-800/50 border-slate-800/80'
                                }`}
                            >
                                <div className="flex items-center gap-3 min-w-0 flex-1">
                                    <button
                                        onClick={() => onPlay(track)}
                                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                                            isPlayingThis
                                                ? 'bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/30'
                                                : 'bg-slate-800 text-slate-300 hover:bg-emerald-600 hover:text-white'
                                        }`}
                                        title={isPlayingThis ? pauseLabel : playLabel}
                                    >
                                        {isPlayingThis ? (
                                            <Pause className="w-4 h-4 fill-current" />
                                        ) : (
                                            <Play className="w-4 h-4 fill-current ml-0.5" />
                                        )}
                                    </button>

                                    <div className="min-w-0 flex-1">
                                        {isEditing ? (
                                            <div className="flex items-center gap-1.5 max-w-sm">
                                                <input
                                                    type="text"
                                                    value={editName}
                                                    onChange={(e) => setEditName(e.target.value)}
                                                    onKeyDown={(e) => {
                                                        if (e.key === 'Enter') handleSaveRename(track.id);
                                                        if (e.key === 'Escape') setEditingId(null);
                                                    }}
                                                    autoFocus
                                                    className="bg-slate-900 border border-emerald-500 text-xs text-white rounded px-2 py-1 font-mono focus:outline-none w-full"
                                                />
                                                <button onClick={() => handleSaveRename(track.id)} className="p-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer">
                                                    <Check className="w-3.5 h-3.5" />
                                                </button>
                                                <button onClick={() => setEditingId(null)} className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-400 cursor-pointer">
                                                    <X className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        ) : (
                                            <div className="flex items-center gap-2">
                                                <span
                                                    className={`text-xs font-semibold font-mono truncate cursor-pointer hover:underline ${
                                                        isPlayingThis ? 'text-emerald-300' : 'text-slate-100'
                                                    }`}
                                                    onClick={() => onPlay(track)}
                                                    title={track.filename}
                                                >
                                                    {track.filename}
                                                </span>
                                                <button
                                                    onClick={() => handleStartRename(track)}
                                                    className="opacity-0 group-hover:opacity-100 text-slate-500 hover:text-slate-300 p-0.5 transition-opacity"
                                                    title={renameTitle}
                                                >
                                                    <Edit2 className="w-3 h-3" />
                                                </button>
                                            </div>
                                        )}

                                        <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-[11px] text-slate-400 mt-1 font-mono">
                                            <span className="flex items-center gap-1">
                                                <Clock className="w-3 h-3 text-slate-500" />
                                                {formatDuration(track.duration)}
                                            </span>
                                            <span>•</span>
                                            <span className="flex items-center gap-1">
                                                <HardDrive className="w-3 h-3 text-slate-500" />
                                                {formatBytes(track.size)}
                                            </span>
                                            <span>•</span>
                                            <span className="text-slate-500">{formatDate(track.created)}</span>
                                            <span>•</span>
                                            <span className="flex items-center gap-1 text-slate-400">
                                                <Folder className="w-3 h-3 text-amber-400" />
                                                <select
                                                    value={track.path}
                                                    onChange={(e) => onChangeFolder(track.id, e.target.value)}
                                                    className="bg-transparent text-[11px] text-slate-300 focus:outline-none cursor-pointer"
                                                    title={moveFolderTitle}
                                                >
                                                    {folders.map((f) => (
                                                        <option key={f.name} value={f.name} className="bg-slate-900 text-slate-200">
                                                            {f.name === 'main' ? mainFolderLabel : f.name}
                                                        </option>
                                                    ))}
                                                </select>
                                            </span>
                                        </div>
                                    </div>

                                    <div className="hidden md:flex items-center gap-0.5 h-6 w-28 px-1">
                                        {(track.waveformPeaks || [0.4, 0.7, 0.3, 0.9, 0.5, 0.8, 0.6, 0.2, 0.8, 0.5, 0.7, 0.4]).map(
                                            (p, idx) => (
                                                <div
                                                    key={idx}
                                                    className={`w-1 rounded-full transition-all ${
                                                        isPlayingThis ? 'bg-emerald-400 animate-pulse' : 'bg-slate-700/80 group-hover:bg-slate-600'
                                                    }`}
                                                    style={{ height: `${Math.max(4, p * 24)}px` }}
                                                />
                                            )
                                        )}
                                    </div>
                                </div>

                                <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                                    <button
                                        onClick={() => handleDownload(track)}
                                        className="p-2 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
                                        title={downloadTitle}
                                    >
                                        <Download className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                        onClick={() => onDelete(track.id)}
                                        className="p-2 rounded-lg bg-rose-950/20 hover:bg-rose-900/40 text-rose-400 hover:text-rose-300 transition-colors cursor-pointer"
                                        title={deleteTitle}
                                    >
                                        <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};