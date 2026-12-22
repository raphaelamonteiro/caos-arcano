"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { formatModifier, splitCurrency } from "@/lib/dnd";
import { DND_ATTRIBUTES, getCharacterStat, type CharacterRecord } from "@/lib/types";
import { ArcanoCard } from "@/components/ArcanoFrame";
import AvatarCropModal from "@/components/AvatarCropModal";

export default function DmCharactersPanel() {
    const [characters, setCharacters] = useState<CharacterRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    const [editingId, setEditingId] = useState<string | null>(null);
    const [hpCurrentInput, setHpCurrentInput] = useState("0");
    const [hpMaxInput, setHpMaxInput] = useState("0");
    const [walletPpInput, setWalletPpInput] = useState("0");
    const [notesInput, setNotesInput] = useState("");
    const [cropTarget, setCropTarget] = useState<{ char: CharacterRecord; file: File } | null>(
        null
    );
    const [uploadingAvatar, setUploadingAvatar] = useState(false);
    const [cropError, setCropError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const [feedback, setFeedback] = useState<string | null>(null);

    useEffect(() => {
        let isMounted = true;

        async function loadCharacters() {
            setLoading(true);
            setErrorMsg(null);

            const { data, error } = await supabase
                .from("characters")
                .select("*")
                .order("name", { ascending: true });

            if (!isMounted) return;

            if (error) {
                setErrorMsg(`Erro ao carregar personagens: ${error.message}`);
                setCharacters([]);
            } else {
                setCharacters((data ?? []) as CharacterRecord[]);
            }

            setLoading(false);
        }

        loadCharacters();
        return () => {
            isMounted = false;
        };
    }, []);

    function startEdit(char: CharacterRecord) {
        setEditingId(char.id);
        setHpCurrentInput(String(char.hp_current ?? 0));
        setHpMaxInput(String(char.hp_max ?? 0));
        setWalletPpInput(String(char.wallet_pp ?? 0));
        setNotesInput(char.notes ?? "");
        setFeedback(null);
        setErrorMsg(null);
    }

    async function handleConfirmAvatarCrop(croppedFile: File) {
        if (!cropTarget) return;
        const targetChar = cropTarget.char;

        setUploadingAvatar(true);
        setCropError(null);

        const filePath = `${targetChar.id}-${Date.now()}.jpg`;
        const { error: uploadError } = await supabase.storage
            .from("avatars")
            .upload(filePath, croppedFile, { upsert: false, contentType: "image/jpeg" });

        if (uploadError) {
            setUploadingAvatar(false);
            setCropError(`Erro no upload (bucket avatars): ${uploadError.message}`);
            return;
        }

        const {
            data: { publicUrl },
        } = supabase.storage.from("avatars").getPublicUrl(filePath);

        const { data, error: updateError } = await supabase
            .from("characters")
            .update({ avatar_url: publicUrl })
            .eq("id", targetChar.id)
            .select("*")
            .single();

        setUploadingAvatar(false);

        if (updateError) {
            setCropError(`Avatar enviado, mas erro ao salvar: ${updateError.message}`);
            return;
        }

        const updated = data as CharacterRecord;
        setCharacters((prev) => prev.map((c) => (c.id === targetChar.id ? updated : c)));
        setCropTarget(null);
        setFeedback(`Avatar de ${updated.name} atualizado.`);
    }

    async function handleSave(char: CharacterRecord) {
        setSaving(true);
        setErrorMsg(null);
        setFeedback(null);

        const hpCurrent = Math.max(0, Number.parseInt(hpCurrentInput, 10) || 0);
        const hpMax = Math.max(1, Number.parseInt(hpMaxInput, 10) || 1);
        const walletPp = Math.max(0, Number.parseInt(walletPpInput, 10) || 0);

        const { data, error } = await supabase
            .from("characters")
            .update({
                hp_current: hpCurrent,
                hp_max: hpMax,
                wallet_pp: walletPp,
                notes: notesInput.trim() || null,
            })
            .eq("id", char.id)
            .select("*")
            .single();

        setSaving(false);

        if (error) {
            setErrorMsg(`Erro ao atualizar personagem: ${error.message}`);
            return;
        }

        const updated = data as CharacterRecord;
        setCharacters((prev) => prev.map((c) => (c.id === char.id ? updated : c)));
        setEditingId(null);
        setFeedback(`Ficha de ${updated.name} atualizada.`);
    }

    if (loading) {
        return (
            <ArcanoCard className="p-8 text-center space-y-3">
                <div className="mx-auto h-8 w-8 rounded-full border-2 border-arcano-mystic border-t-arcano-gold animate-spin" />
                <p className="text-base text-arcano-muted">Carregando personagens da mesa...</p>
            </ArcanoCard>
        );
    }

    return (
        <div className="space-y-4">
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

            {characters.length === 0 ? (
                <ArcanoCard className="p-8 text-center space-y-2">
                    <h3 className="font-display text-2xl font-bold text-arcano-cream">
                        Nenhum personagem cadastrado
                    </h3>
                    <p className="text-base text-arcano-muted">
                        Os personagens criados na tabela characters aparecerão aqui.
                    </p>
                </ArcanoCard>
            ) : (
                <div className="grid grid-cols-1 gap-4">
                    {characters.map((char) => {
                        const wallet = splitCurrency(char.wallet_pp ?? 0);
                        const isEditing = editingId === char.id;

                        return (
                            <ArcanoCard key={char.id} className="p-5 sm:p-6 space-y-5">
                                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                                    <div className="flex items-center gap-4">
                                        {char.avatar_url ? (
                                            // eslint-disable-next-line @next/next/no-img-element
                                            <img
                                                src={char.avatar_url}
                                                alt={char.name}
                                                className="h-14 w-14 rounded-xl object-cover border border-arcano-gold/60"
                                            />
                                        ) : (
                                            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-arcano-mystic/60 bg-arcano-bark font-display text-2xl font-bold text-arcano-lavender">
                                                {char.name?.charAt(0)?.toUpperCase() || "?"}
                                            </div>
                                        )}

                                        <div>
                                            <h3 className="font-display text-2xl font-bold text-arcano-cream">
                                                {char.name}
                                            </h3>
                                            <p className="text-sm sm:text-base text-arcano-lavender">
                                                {char.race} · {char.class_subclass}
                                                {char.level ? ` · Nível ${char.level}` : ""}
                                            </p>
                                        </div>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() =>
                                            isEditing ? setEditingId(null) : startEdit(char)
                                        }
                                        className="min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian px-4 py-2 text-sm font-semibold text-arcano-parchment hover:border-arcano-gold/60 hover:text-arcano-cream transition-colors"
                                    >
                                        {isEditing ? "Fechar edição" : "Editar PV / Saldo / Notas"}
                                    </button>
                                </div>

                                {/* Resumo combate e bolsa */}
                                <div className="grid grid-cols-3 gap-3">
                                    <div className="rounded-xl border border-arcano-mystic/50 bg-arcano-obsidian/70 p-3 text-center">
                                        <p className="text-xs uppercase tracking-wider text-arcano-muted">
                                            PV
                                        </p>
                                        <p className="font-display text-xl font-bold text-arcano-cream">
                                            {char.hp_current} / {char.hp_max}
                                        </p>
                                    </div>
                                    <div className="rounded-xl border border-arcano-mystic/50 bg-arcano-obsidian/70 p-3 text-center">
                                        <p className="text-xs uppercase tracking-wider text-arcano-muted">
                                            CA
                                        </p>
                                        <p className="font-display text-xl font-bold text-arcano-cream">
                                            {char.ac}
                                        </p>
                                    </div>
                                    <div className="rounded-xl border border-arcano-mystic/50 bg-arcano-obsidian/70 p-3 text-center">
                                        <p className="text-xs uppercase tracking-wider text-arcano-muted">
                                            Bolsa
                                        </p>
                                        <p className="font-display text-xl font-bold text-arcano-gold">
                                            {wallet.po} PO{" "}
                                            <span className="text-sm text-arcano-parchment">
                                                {wallet.pp} PP
                                            </span>
                                        </p>
                                    </div>
                                </div>

                                {/* 6 atributos */}
                                <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                                    {DND_ATTRIBUTES.map((attr) => {
                                        const score = getCharacterStat(
                                            char,
                                            attr.effectStat,
                                            attr.key
                                        );
                                        return (
                                            <div
                                                key={attr.key}
                                                className="rounded-lg border border-arcano-mystic/40 bg-arcano-obsidian/50 px-2 py-2 text-center"
                                            >
                                                <p className="text-[11px] font-bold uppercase text-arcano-muted">
                                                    {attr.abbr}
                                                </p>
                                                <p className="font-display text-lg font-bold text-arcano-lavender">
                                                    {formatModifier(score)}
                                                </p>
                                                <p className="text-xs text-arcano-parchment">
                                                    {score}
                                                </p>
                                            </div>
                                        );
                                    })}
                                </div>

                                {char.notes && !isEditing && (
                                    <div className="rounded-xl border border-arcano-gold/30 bg-arcano-bark/40 p-3.5 text-sm text-arcano-parchment">
                                        <span className="block text-xs font-bold uppercase tracking-wider text-arcano-gold mb-1">
                                            Notas da Mestra
                                        </span>
                                        <p className="whitespace-pre-line">{char.notes}</p>
                                    </div>
                                )}

                                {/* Edição rápida */}
                                {isEditing && (
                                    <div className="rounded-xl border border-arcano-gold/50 bg-arcano-obsidian/80 p-4 space-y-4">
                                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                            <div className="space-y-1">
                                                <label className="block text-xs uppercase tracking-wider text-arcano-muted">
                                                    PV Atual
                                                </label>
                                                <input
                                                    type="number"
                                                    min={0}
                                                    value={hpCurrentInput}
                                                    onChange={(e) => setHpCurrentInput(e.target.value)}
                                                    className="w-full min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-void px-3 py-2 text-base text-arcano-cream focus:border-arcano-gold focus:outline-none"
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label className="block text-xs uppercase tracking-wider text-arcano-muted">
                                                    PV Máximo
                                                </label>
                                                <input
                                                    type="number"
                                                    min={1}
                                                    value={hpMaxInput}
                                                    onChange={(e) => setHpMaxInput(e.target.value)}
                                                    className="w-full min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-void px-3 py-2 text-base text-arcano-cream focus:border-arcano-gold focus:outline-none"
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label className="block text-xs uppercase tracking-wider text-arcano-muted">
                                                    Saldo Total (em PP)
                                                </label>
                                                <input
                                                    type="number"
                                                    min={0}
                                                    value={walletPpInput}
                                                    onChange={(e) => setWalletPpInput(e.target.value)}
                                                    className="w-full min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-void px-3 py-2 text-base text-arcano-cream focus:border-arcano-gold focus:outline-none"
                                                />
                                            </div>
                                        </div>

                                        <div className="space-y-2">
                                            <label className="block text-xs uppercase tracking-wider text-arcano-muted">
                                                Avatar do Personagem (recorte 1:1 · bucket avatars)
                                            </label>
                                            <input
                                                type="file"
                                                accept="image/*"
                                                onChange={(e) => {
                                                    const file = e.target.files?.[0] ?? null;
                                                    e.target.value = "";
                                                    if (file) {
                                                        setCropError(null);
                                                        setCropTarget({ char, file });
                                                    }
                                                }}
                                                className="w-full min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-void px-3 py-2 text-base text-arcano-parchment file:mr-3 file:rounded-lg file:border-0 file:bg-arcano-purple file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-arcano-cream"
                                            />
                                        </div>

                                        <div className="space-y-1">
                                            <label className="block text-xs uppercase tracking-wider text-arcano-muted">
                                                Notas sobre o Personagem
                                            </label>
                                            <textarea
                                                rows={3}
                                                value={notesInput}
                                                onChange={(e) => setNotesInput(e.target.value)}
                                                placeholder="Condições, maldições, ganchos..."
                                                className="w-full rounded-xl border border-arcano-mystic/60 bg-arcano-void px-3 py-2.5 text-base text-arcano-cream focus:border-arcano-gold focus:outline-none"
                                            />
                                        </div>

                                        <div className="flex flex-col sm:flex-row sm:justify-end gap-2">
                                            <button
                                                type="button"
                                                onClick={() => setEditingId(null)}
                                                disabled={saving}
                                                className="min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-void px-4 py-2 text-sm font-semibold text-arcano-muted hover:text-arcano-cream"
                                            >
                                                Cancelar
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleSave(char)}
                                                disabled={saving}
                                                className="min-h-[44px] rounded-xl bg-arcano-purple hover:bg-arcano-violet hover:shadow-[0_0_20px_rgba(147,51,234,0.45)] px-5 py-2 text-sm font-bold text-arcano-cream transition-all disabled:opacity-50"
                                            >
                                                {saving ? "Salvando..." : "Salvar alterações"}
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </ArcanoCard>
                        );
                    })}
                </div>
            )}

            {cropTarget && (
                <AvatarCropModal
                    file={cropTarget.file}
                    uploading={uploadingAvatar}
                    errorMsg={cropError}
                    onCancel={() => {
                        setCropTarget(null);
                        setCropError(null);
                    }}
                    onConfirm={handleConfirmAvatarCrop}
                />
            )}
        </div>
    );
}
