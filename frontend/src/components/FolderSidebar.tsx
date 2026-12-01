import React, { useState, useEffect } from 'react';
import {
    Folder,
    FolderOpen,
    FolderPlus,
    Check,
    Pin,
    ListMusic,
    Trash2,
    AlertTriangle,
    X,
    Eye,
    EyeOff,
} from 'lucide-react';
import { Folder as FolderType } from '../types';

interface FolderSidebarProps {
    folders: FolderType[];
    activeFolder: string;
    selectedFolder: string | null;
    totalTrackCount: number;
    onSelectFolder: (folderName: string | null) => void;
    onSetActiveFolder: (folderName: string) => void;
    onCreateFolder: (name: string) => void;
    onDeleteFolder: (name: string) => void;
    foldersLabel: string;
    newFolderLabel: string;
    folderPlaceholder: string;
    allTracksLabel: string;
    activeTargetLabel: string;
    setActiveLabel: string;
    rootDirectory: string;
    deleteFolderLabel: string;
    deleteFolderConfirmTitle: string;
    deleteFolderConfirmMsg: string;
    cancelLabel: string;
    confirmLabel: string;
    hideFoldersLabel: string;
    showFoldersLabel: string;
}

export const FolderSidebar: React.FC<FolderSidebarProps> = ({
                                                                folders,
                                                                activeFolder,
                                                                selectedFolder,
                                                                totalTrackCount,
                                                                onSelectFolder,
                                                                onSetActiveFolder,
                                                                onCreateFolder,
                                                                onDeleteFolder,
                                                                foldersLabel,
                                                                newFolderLabel,
                                                                folderPlaceholder,
                                                                allTracksLabel,
                                                                activeTargetLabel,
                                                                setActiveLabel,
                                                                rootDirectory,
                                                                deleteFolderLabel,
                                                                deleteFolderConfirmTitle,
                                                                deleteFolderConfirmMsg,
                                                                cancelLabel,
                                                                confirmLabel,
                                                                hideFoldersLabel,
                                                                showFoldersLabel,
                                                            }) => {
    const [isCreating, setIsCreating] = useState(false);
    const [newFolderName, setNewFolderName] = useState('');
    const [deletingFolder, setDeletingFolder] = useState<FolderType | null>(null);

    // Estado "hidden" persistido em localStorage (default: aberto)
    const STORAGE_KEY = 'aguia_folder_sidebar_hidden';
    const [isHidden, setIsHidden] = useState<boolean>(() => {
        try {
            return localStorage.getItem(STORAGE_KEY) === 'true';
        } catch {
            return false;
        }
    });

    useEffect(() => {
        try {
            localStorage.setItem(STORAGE_KEY, String(isHidden));
        } catch {}
    }, [isHidden]);

    const handleCreate = (e: React.FormEvent) => {
        e.preventDefault();
        if (newFolderName.trim()) {
            onCreateFolder(newFolderName.trim());
            setNewFolderName('');
            setIsCreating(false);
        }
    };

    return (
        <div
            className={`bg-slate-900/80 border border-slate-800 rounded-2xl shadow-xl flex flex-col transition-all ${
                isHidden ? 'p-2 gap-0' : 'p-4 sm:p-5 gap-4'
            }`}
        >
            {/* Header */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <FolderOpen className="w-4 h-4 text-emerald-400" />
                    <h3 className="text-xs font-bold text-slate-200 tracking-wide uppercase font-mono">
                        {foldersLabel}
                    </h3>
                </div>
                <div className="flex items-center gap-2">
                    {!isHidden && (
                        <button
                            id="btn-create-folder"
                            onClick={() => setIsCreating(!isCreating)}
                            className="flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300 transition-colors cursor-pointer"
                        >
                            <FolderPlus className="w-3.5 h-3.5" />
                            <span>{newFolderLabel}</span>
                        </button>
                    )}
                    {/* Botão olho (só ícone) */}
                    <button
                        onClick={() => setIsHidden((v) => !v)}
                        title={isHidden ? showFoldersLabel : hideFoldersLabel}
                        className="p-1 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer border border-slate-700/50"
                    >
                        {isHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    </button>
                </div>
            </div>

            {!isHidden && (
                <>
            {/* New Folder Inline Form */}
            {isCreating && (
                <form onSubmit={handleCreate} className="flex items-center gap-2 animate-in fade-in">
                    <input
                        type="text"
                        placeholder={folderPlaceholder}
                        value={newFolderName}
                        onChange={(e) => setNewFolderName(e.target.value)}
                        autoFocus
                        className="flex-1 bg-slate-950/80 border border-emerald-500/50 rounded-lg px-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                    <button
                        type="submit"
                        className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition-colors cursor-pointer"
                    >
                        <Check className="w-3.5 h-3.5" />
                    </button>
                </form>
            )}

            {/* Folder Items List */}
            <div className="space-y-1.5">
                {/* All Tracks Item */}
                <div
                    onClick={() => onSelectFolder(null)}
                    className={`w-full flex items-center justify-between p-2.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                        selectedFolder === null
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-semibold'
                            : 'text-slate-300 hover:bg-slate-800/60'
                    }`}
                >
                    <div className="flex items-center gap-2.5">
                        <ListMusic className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>{allTracksLabel}</span>
                    </div>
                    <span className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-400">
                        {totalTrackCount}
                    </span>
                </div>

                {/* Custom Folders */}
                {folders.map((folder) => {
                    const isSelected = selectedFolder === folder.name;
                    const isActiveDestination = activeFolder === folder.name;

                    return (
                        <div
                            key={folder.name}
                            onClick={() => onSelectFolder(folder.name)}
                            className={`w-full flex items-center justify-between p-2.5 rounded-xl text-xs transition-all cursor-pointer group ${
                                isSelected
                                    ? 'bg-slate-800 text-white border border-slate-700 font-semibold'
                                    : 'text-slate-300 hover:bg-slate-800/50'
                            }`}
                        >
                            <div className="flex items-center gap-2.5 truncate">
                                {isSelected ? (
                                    <FolderOpen className="w-4 h-4 text-cyan-400 shrink-0" />
                                ) : (
                                    <Folder className="w-4 h-4 text-slate-400 group-hover:text-slate-300 shrink-0" />
                                )}
                                <span className="truncate" title={rootDirectory}>
                                    {folder.name === 'main' ? rootDirectory : folder.name}
                                </span>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                                {/* Active Destination Beacon */}
                                {isActiveDestination ? (
                                    <span
                                        className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-mono font-bold"
                                        title="As novas gravações serão salvas nesta pasta automaticamente"
                                    >
                                        <Pin className="w-3 h-3 text-emerald-400" />
                                        <span>{activeTargetLabel}</span>
                                    </span>
                                ) : (
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onSetActiveFolder(folder.name);
                                        }}
                                        className="opacity-0 group-hover:opacity-100 text-[10px] px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200 border border-slate-700 transition-all font-mono"
                                        title="Definir como pasta de destino para gravações"
                                    >
                                        {setActiveLabel}
                                    </button>
                                )}

                                <span className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-slate-800/80 text-slate-400">
                                    {folder.track_count}
                                </span>

                                {/* Botão apagar (não aparece para 'main') */}
                                {folder.name !== 'main' && (
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setDeletingFolder(folder);
                                        }}
                                        className="opacity-0 group-hover:opacity-100 p-1 rounded text-slate-500 hover:text-rose-400 hover:bg-rose-950/40 transition-all"
                                        title={deleteFolderLabel}
                                    >
                                        <Trash2 className="w-3 h-3" />
                                    </button>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
                </>
            )}

            {/* Modal de confirmação de apagar pasta */}
            {deletingFolder && (
                <div
                    className="fixed inset-0 z-[180] bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-4"
                    onClick={() => setDeletingFolder(null)}
                >
                    <div
                        className="bg-slate-900 border border-rose-500/40 rounded-2xl p-5 max-w-sm w-full shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center gap-3 mb-3">
                            <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400">
                                <AlertTriangle className="w-4 h-4" />
                            </div>
                            <h3 className="text-sm font-bold text-rose-300">
                                {deleteFolderConfirmTitle}
                            </h3>
                        </div>

                        <p className="text-xs text-slate-400 leading-relaxed mb-4">
                            {deleteFolderConfirmMsg
                                .replace('{name}', deletingFolder.name)
                                .replace('{count}', String(deletingFolder.track_count))}
                        </p>

                        <div className="flex items-center gap-2">
                            <button
                                onClick={() => setDeletingFolder(null)}
                                className="flex-1 py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                            >
                                <X className="w-3.5 h-3.5" />
                                {cancelLabel}
                            </button>
                            <button
                                onClick={() => {
                                    onDeleteFolder(deletingFolder.name);
                                    setDeletingFolder(null);
                                }}
                                className="flex-1 py-2 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                            >
                                <Trash2 className="w-3.5 h-3.5" />
                                {confirmLabel}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};