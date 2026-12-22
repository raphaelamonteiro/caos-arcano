"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff, Pencil, Plus, Trash2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { NpcRecord } from "@/lib/types";
import { ArcanoCard } from "@/components/ArcanoFrame";
import AvatarCropModal from "@/components/AvatarCropModal";

export default function DmNpcsPanel() {
    const [npcs, setNpcs] = useState<NpcRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [feedback, setFeedback] = useState<string | null>(null);

    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [name, setName] = useState("");
    const [roleTitle, setRoleTitle] = useState("");
    const [traits, setTraits] = useState("");
    const [description, setDescription] = useState("");
    const [dmNotes, setDmNotes] = useState("");
    const [isVisible, setIsVisible] = useState(true);
    const [existingAvatarUrl, setExistingAvatarUrl] = useState<string | null>(null);
    const [cropFile, setCropFile] = useState<File | null>(null);
    const [uploadingAvatar, setUploadingAvatar] = useState(false);
    const [cropError, setCropError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);

    const [togglingId, setTogglingId] = useState<string | null>(null);
    const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
    const [deletingId, setDeletingId] = useState<string | null>(null);

    useEffect(() => {
        let isMounted = true;

        async function loadNpcs() {
            setLoading(true);
            setErrorMsg(null);

            const { data, error } = await supabase
                .from("npcs")
                .select("*")
                .order("name", { ascending: true });

            if (!isMounted) return;

            if (error) {
                setErrorMsg(`Erro ao carregar NPCs: ${error.message}`);
                setNpcs([]);
            } else {
                setNpcs((data ?? []) as NpcRecord[]);
            }

            setLoading(false);
        }

        loadNpcs();
        return () => {
            isMounted = false;
        };
    }, []);

    function resetForm() {
        setEditingId(null);
        setName("");
        setRoleTitle("");
        setTraits("");
        setDescription("");
        setDmNotes("");
        setIsVisible(true);
        setExistingAvatarUrl(null);
        setCropFile(null);
        setCropError(null);
        setErrorMsg(null);
    }

    function startEdit(npc: NpcRecord) {
        setEditingId(npc.id);
        setName(npc.name ?? "");
        setRoleTitle(npc.role_title ?? "");
        setTraits(npc.traits ?? "");
        setDescription(npc.description ?? "");
        setDmNotes(npc.dm_notes ?? "");
        setIsVisible(Boolean(npc.is_visible));
        setExistingAvatarUrl(npc.avatar_url ?? null);
        setCropFile(null);
        setCropError(null);
        setErrorMsg(null);
        setFeedback(null);
        setShowForm(true);
    }

    async function handleConfirmAvatarCrop(croppedFile: File) {
        setUploadingAvatar(true);
        setCropError(null);

        const nowTs = Date.now();
        const filePath = `npcs/${editingId || nowTs}-${nowTs}.jpg`;

        const { error: uploadError } = await supabase.storage
            .from("avatars")
            .upload(filePath, croppedFile, { upsert: false, contentType: "image/jpeg" });

        if (uploadError) {
            setUploadingAvatar(false);
            setCropError(`Erro no upload da foto (bucket avatars): ${uploadError.message}`);
            return;
        }

        const {
            data: { publicUrl },
        } = supabase.storage.from("avatars").getPublicUrl(filePath);

        if (editingId) {
            const { data, error: updateError } = await supabase
                .from("npcs")
                .update({ avatar_url: publicUrl })
                .eq("id", editingId)
                .select("*")
                .single();

            if (updateError) {
                setUploadingAvatar(false);
                setCropError(`Foto enviada, mas erro ao salvar: ${updateError.message}`);
                return;
            }

            const updated = data as NpcRecord;
            setNpcs((prev) => prev.map((n) => (n.id === editingId ? updated : n)));
        }

        setUploadingAvatar(false);
        setExistingAvatarUrl(publicUrl);
        setCropFile(null);
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();

        const trimmedName = name.trim();
        if (!trimmedName) {
            setErrorMsg("Informe o nome do NPC.");
            return;
        }

        setSaving(true);
        setErrorMsg(null);
        setFeedback(null);

        const payload = {
            name: trimmedName,
            role_title: roleTitle.trim() || null,
            traits: traits.trim() || null,
            description: description.trim() || null,
            dm_notes: dmNotes.trim() || null,
            is_visible: isVisible,
            avatar_url: existingAvatarUrl,
        };

        if (editingId) {
            const { data, error } = await supabase
                .from("npcs")
                .update(payload)
                .eq("id", editingId)
                .select("*")
                .single();

            setSaving(false);

            if (error) {
                setErrorMsg(`Erro ao atualizar NPC: ${error.message}`);
                return;
            }

            const updated = data as NpcRecord;
            setNpcs((prev) =>
                prev
                    .map((n) => (n.id === editingId ? updated : n))
                    .sort((a, b) => a.name.localeCompare(b.name))
            );
            resetForm();
            setShowForm(false);
            setFeedback(`NPC "${updated.name}" atualizado.`);
        } else {
            const { data, error } = await supabase
                .from("npcs")
                .insert(payload)
                .select("*")
                .single();

            setSaving(false);

            if (error) {
                setErrorMsg(`Erro ao criar NPC: ${error.message}`);
                return;
            }

            const created = data as NpcRecord;
            setNpcs((prev) =>
                [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
            );
            resetForm();
            setShowForm(false);
            setFeedback(`NPC "${created.name}" criado.`);
        }
    }

    async function handleToggleVisibility(npc: NpcRecord) {
        setTogglingId(npc.id);
        setErrorMsg(null);

        const { data, error } = await supabase
            .from("npcs")
            .update({ is_visible: !npc.is_visible })
            .eq("id", npc.id)
            .select("*")
            .single();

        setTogglingId(null);

        if (error) {
            setErrorMsg(`Erro ao alterar visibilidade: ${error.message}`);
            return;
        }

        const updated = data as NpcRecord;
        setNpcs((prev) => prev.map((n) => (n.id === npc.id ? updated : n)));
    }

    async function handleDelete(id: string) {
        setDeletingId(id);
        setErrorMsg(null);
        setFeedback(null);

        const { error } = await supabase.from("npcs").delete().eq("id", id);

        setDeletingId(null);
        setConfirmDeleteId(null);

        if (error) {
            setErrorMsg(`Erro ao excluir NPC: ${error.message}`);
            return;
        }

        setNpcs((prev) => prev.filter((n) => n.id !== id));
        if (editingId === id) {
            resetForm();
            setShowForm(false);
        }
        setFeedback("NPC removido.");
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-arcano-muted">
                    Gerencie aliados, mercadores e vilões da campanha.
                </p>
                <button
                    type="button"
                    onClick={() => {
                        if (showForm) {
                            resetForm();
                            setShowForm(false);
                        } else {
                            resetForm();
                            setShowForm(true);
                        }
                    }}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-arcano-purple hover:bg-arcano-violet px-5 py-2.5 text-sm font-bold text-arcano-cream transition-colors"
                >
                    <Plus className="h-4 w-4" />
                    <span>{showForm ? "Fechar Formulário" : "Novo NPC"}</span>
                </button>
            </div>

            {showForm && (
                <ArcanoCard className="p-5 sm:p-6 space-y-4">
                    <h3 className="font-display text-2xl font-bold text-arcano-cream">
                        {editingId ? "Editar NPC" : "Cadastrar Novo NPC"}
                    </h3>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <label className="block text-sm font-medium text-arcano-parchment">
                                    Nome
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    placeholder="Ex: Capitã Vespera"
                                    className="w-full min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian/80 px-3.5 py-2.5 text-base text-arcano-cream focus:border-arcano-gold focus:outline-none"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <label className="block text-sm font-medium text-arcano-parchment">
                                    Papel / Título
                                </label>
                                <input
                                    type="text"
                                    value={roleTitle}
                                    onChange={(e) => setRoleTitle(e.target.value)}
                                    placeholder="Ex: Taverneira da Âncora Torta"
                                    className="w-full min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian/80 px-3.5 py-2.5 text-base text-arcano-cream focus:border-arcano-gold focus:outline-none"
                                />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <label className="block text-sm font-medium text-arcano-parchment">
                                Características / Traços (traits)
                            </label>
                            <input
                                type="text"
                                value={traits}
                                onChange={(e) => setTraits(e.target.value)}
                                placeholder="Ex: Cicatriz no olho esquerdo, fala mansa, desconfiada"
                                className="w-full min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian/80 px-3.5 py-2.5 text-base text-arcano-cream focus:border-arcano-gold focus:outline-none"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label className="block text-sm font-medium text-arcano-parchment">
                                Descrição Pública
                            </label>
                            <textarea
                                rows={3}
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                placeholder="O que os jogadores sabem ou observam sobre esse NPC..."
                                className="w-full rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian/80 px-3.5 py-2.5 text-base text-arcano-cream focus:border-arcano-gold focus:outline-none"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label className="block text-sm font-medium text-arcano-lavender">
                                Notas Secretas da Mestra (dm_notes)
                            </label>
                            <textarea
                                rows={2}
                                value={dmNotes}
                                onChange={(e) => setDmNotes(e.target.value)}
                                placeholder="Segredos, motivações ocultas, estatísticas..."
                                className="w-full rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian/80 px-3.5 py-2.5 text-base text-arcano-cream focus:border-arcano-gold focus:outline-none"
                            />
                        </div>

                        <div className="space-y-2">
                            <label className="block text-sm font-medium text-arcano-parchment">
                                Foto do NPC (recorte 1:1 · opcional · bucket avatars)
                            </label>
                            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                                {existingAvatarUrl && (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                        src={existingAvatarUrl}
                                        alt="Preview do NPC"
                                        className="h-14 w-14 rounded-xl object-cover border border-arcano-gold/60 shrink-0"
                                    />
                                )}
                                <input
                                    type="file"
                                    accept="image/*"
                                    onChange={(e) => {
                                        const file = e.target.files?.[0] ?? null;
                                        e.target.value = "";
                                        if (file) {
                                            setCropError(null);
                                            setCropFile(file);
                                        }
                                    }}
                                    className="w-full min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian/80 px-3 py-2 text-base text-arcano-parchment file:mr-3 file:rounded-lg file:border-0 file:bg-arcano-purple file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-arcano-cream"
                                />
                            </div>
                            {existingAvatarUrl && (
                                <div className="flex items-center justify-between gap-2 rounded-xl border border-arcano-mystic/50 bg-arcano-obsidian/60 p-2.5 text-xs text-arcano-muted">
                                    <span>Foto recortada vinculada</span>
                                    <button
                                        type="button"
                                        onClick={() => setExistingAvatarUrl(null)}
                                        className="min-h-[36px] rounded-lg border border-arcano-mystic/60 px-2.5 py-1 font-semibold text-arcano-lavender hover:text-arcano-cream"
                                    >
                                        Remover foto
                                    </button>
                                </div>
                            )}
                        </div>

                        <label className="flex min-h-[44px] items-center gap-3 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={isVisible}
                                onChange={(e) => setIsVisible(e.target.checked)}
                                className="h-5 w-5 accent-arcano-purple rounded"
                            />
                            <span className="text-sm sm:text-base text-arcano-parchment">
                                Visível para os jogadores (is_visible)
                            </span>
                        </label>

                        <div className="flex flex-col sm:flex-row sm:justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => {
                                    resetForm();
                                    setShowForm(false);
                                }}
                                disabled={saving}
                                className="min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian px-5 py-2.5 text-sm font-semibold text-arcano-muted hover:text-arcano-cream"
                            >
                                Cancelar
                            </button>
                            <button
                                type="submit"
                                disabled={saving}
                                className="min-h-[44px] rounded-xl bg-arcano-purple hover:bg-arcano-violet px-6 py-2.5 text-sm font-bold text-arcano-cream disabled:opacity-50"
                            >
                                {saving
                                    ? "Salvando..."
                                    : editingId
                                      ? "Atualizar NPC"
                                      : "Criar NPC"}
                            </button>
                        </div>
                    </form>
                </ArcanoCard>
            )}

            {errorMsg && (
                <p className="rounded-xl border border-arcano-violet/50 bg-arcano-bark/70 px-4 py-3 text-sm text-arcano-cream">
                    {errorMsg}
                </p>
            )}

            {feedback && (
                <p className="rounded-xl border border-arcano-gold/50 bg-arcano-bark/60 px-4 py-3 text-sm text-arcano-lavender">
                    {feedback}
                </p>
            )}

            {loading ? (
                <ArcanoCard className="p-8 text-center text-arcano-muted">
                    Carregando NPCs...
                </ArcanoCard>
            ) : npcs.length === 0 ? (
                <ArcanoCard className="p-8 text-center text-arcano-muted">
                    Nenhum NPC cadastrado ainda.
                </ArcanoCard>
            ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {npcs.map((npc) => {
                        const isConfirmingDelete = confirmDeleteId === npc.id;
                        return (
                            <ArcanoCard
                                key={npc.id}
                                className="p-5 flex flex-col justify-between gap-4"
                            >
                                <div className="space-y-3">
                                    <div className="flex items-start gap-3.5">
                                        {npc.avatar_url ? (
                                            // eslint-disable-next-line @next/next/no-img-element
                                            <img
                                                src={npc.avatar_url}
                                                alt={npc.name}
                                                className="h-14 w-14 shrink-0 rounded-xl object-cover border border-arcano-gold/60"
                                            />
                                        ) : (
                                            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-arcano-mystic/60 bg-arcano-bark font-display text-2xl font-bold text-arcano-lavender">
                                                {npc.name?.charAt(0)?.toUpperCase() || "?"}
                                            </div>
                                        )}

                                        <div className="min-w-0 flex-1">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <h4 className="font-display text-xl font-bold text-arcano-cream truncate">
                                                    {npc.name}
                                                </h4>
                                                <span
                                                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                                        npc.is_visible
                                                            ? "border border-arcano-gold/50 bg-arcano-mystic/40 text-arcano-lavender"
                                                            : "border border-arcano-border bg-arcano-obsidian text-arcano-muted"
                                                    }`}
                                                >
                                                    {npc.is_visible ? "Visível" : "Oculto"}
                                                </span>
                                            </div>
                                            {npc.role_title && (
                                                <p className="text-sm font-semibold text-arcano-gold">
                                                    {npc.role_title}
                                                </p>
                                            )}
                                        </div>
                                    </div>

                                    {npc.traits && (
                                        <p className="text-xs font-semibold text-arcano-lavender">
                                            {npc.traits}
                                        </p>
                                    )}

                                    {npc.description && (
                                        <p className="text-sm text-arcano-parchment whitespace-pre-line">
                                            {npc.description}
                                        </p>
                                    )}

                                    {npc.dm_notes && (
                                        <div className="rounded-xl border border-arcano-gold/30 bg-arcano-bark/40 p-3 text-xs sm:text-sm text-arcano-cream whitespace-pre-line">
                                            <strong className="block text-[11px] uppercase tracking-wider text-arcano-gold mb-0.5">
                                                Notas da Mestra
                                            </strong>
                                            {npc.dm_notes}
                                        </div>
                                    )}
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                    <button
                                        type="button"
                                        disabled={togglingId === npc.id}
                                        onClick={() => handleToggleVisibility(npc)}
                                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian px-3.5 py-2 text-xs sm:text-sm font-semibold text-arcano-parchment hover:border-arcano-gold/60 disabled:opacity-50"
                                    >
                                        {npc.is_visible ? (
                                            <>
                                                <EyeOff className="h-4 w-4" />
                                                <span>Ocultar</span>
                                            </>
                                        ) : (
                                            <>
                                                <Eye className="h-4 w-4" />
                                                <span>Revelar</span>
                                            </>
                                        )}
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => startEdit(npc)}
                                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian px-3.5 py-2 text-xs sm:text-sm font-semibold text-arcano-parchment hover:border-arcano-gold/60"
                                    >
                                        <Pencil className="h-4 w-4" />
                                        <span>Editar</span>
                                    </button>

                                    {!isConfirmingDelete ? (
                                        <button
                                            type="button"
                                            onClick={() => setConfirmDeleteId(npc.id)}
                                            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian px-3.5 py-2 text-xs sm:text-sm font-semibold text-arcano-muted hover:border-arcano-violet hover:text-arcano-cream"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                            <span>Excluir</span>
                                        </button>
                                    ) : (
                                        <div className="flex items-center gap-1.5">
                                            <button
                                                type="button"
                                                disabled={deletingId === npc.id}
                                                onClick={() => handleDelete(npc.id)}
                                                className="min-h-[44px] rounded-xl bg-arcano-purple hover:bg-arcano-violet px-3.5 py-2 text-xs font-bold text-arcano-cream disabled:opacity-50"
                                            >
                                                {deletingId === npc.id ? "..." : "Confirmar"}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setConfirmDeleteId(null)}
                                                className="min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian px-3 py-2 text-xs font-semibold text-arcano-muted"
                                            >
                                                Cancelar
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </ArcanoCard>
                        );
                    })}
                </div>
            )}

            {cropFile && (
                <AvatarCropModal
                    file={cropFile}
                    uploading={uploadingAvatar}
                    errorMsg={cropError}
                    onCancel={() => {
                        setCropFile(null);
                        setCropError(null);
                    }}
                    onConfirm={handleConfirmAvatarCrop}
                />
            )}
        </div>
    );
}
