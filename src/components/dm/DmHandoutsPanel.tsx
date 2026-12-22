"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { HandoutRecord } from "@/lib/types";
import { ArcanoCard } from "@/components/ArcanoFrame";

export default function DmHandoutsPanel() {
    const [handouts, setHandouts] = useState<HandoutRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [feedback, setFeedback] = useState<string | null>(null);

    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [file, setFile] = useState<File | null>(null);
    const [isUnlocked, setIsUnlocked] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [togglingId, setTogglingId] = useState<string | null>(null);

    useEffect(() => {
        let isMounted = true;

        async function loadHandouts() {
            setLoading(true);
            setErrorMsg(null);

            const { data, error } = await supabase
                .from("handouts")
                .select("*")
                .order("created_at", { ascending: false });

            if (!isMounted) return;

            if (error) {
                setErrorMsg(`Erro ao carregar handouts: ${error.message}`);
                setHandouts([]);
            } else {
                setHandouts((data ?? []) as HandoutRecord[]);
            }

            setLoading(false);
        }

        loadHandouts();
        return () => {
            isMounted = false;
        };
    }, []);

    async function handleUpload(e: React.FormEvent) {
        e.preventDefault();
        if (!file) {
            setErrorMsg("Selecione uma imagem ou arquivo PDF para enviar.");
            return;
        }
        if (!title.trim()) {
            setErrorMsg("Informe o título do documento.");
            return;
        }

        setUploading(true);
        setErrorMsg(null);
        setFeedback(null);

        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const filePath = `${Date.now()}_${safeName}`;

        const { error: uploadError } = await supabase.storage
            .from("documents")
            .upload(filePath, file, { upsert: false });

        if (uploadError) {
            setUploading(false);
            setErrorMsg(`Erro no upload para o bucket documents: ${uploadError.message}`);
            return;
        }

        const {
            data: { publicUrl },
        } = supabase.storage.from("documents").getPublicUrl(filePath);

        const { data: inserted, error: insertError } = await supabase
            .from("handouts")
            .insert({
                title: title.trim(),
                description: description.trim() || null,
                file_url: publicUrl,
                is_unlocked: isUnlocked,
            })
            .select("*")
            .single();

        setUploading(false);

        if (insertError) {
            setErrorMsg(`Arquivo enviado, mas erro ao salvar em handouts: ${insertError.message}`);
            return;
        }

        setHandouts((prev) => [inserted as HandoutRecord, ...prev]);
        setTitle("");
        setDescription("");
        setFile(null);
        setIsUnlocked(false);
        setFeedback("Documento enviado e registrado com sucesso.");
    }

    async function handleToggleUnlock(item: HandoutRecord) {
        setTogglingId(item.id);
        setErrorMsg(null);

        const { data, error } = await supabase
            .from("handouts")
            .update({ is_unlocked: !item.is_unlocked })
            .eq("id", item.id)
            .select("*")
            .single();

        setTogglingId(null);

        if (error) {
            setErrorMsg(`Erro ao alterar visibilidade: ${error.message}`);
            return;
        }

        const updated = data as HandoutRecord;
        setHandouts((prev) => prev.map((h) => (h.id === item.id ? updated : h)));
    }

    return (
        <div className="space-y-6">
            {/* Formulário de Upload */}
            <ArcanoCard className="p-5 sm:p-6 space-y-4">
                <h3 className="font-display text-2xl font-bold text-arcano-cream">
                    Enviar Novo Documento (Handout)
                </h3>

                <form onSubmit={handleUpload} className="space-y-4">
                    <div className="space-y-1.5">
                        <label
                            htmlFor="handout-title"
                            className="block text-sm font-medium text-arcano-parchment"
                        >
                            Título
                        </label>
                        <input
                            id="handout-title"
                            type="text"
                            required
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="Ex: Carta do Conde, Mapa da Taverna..."
                            className="w-full min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian/80 px-3.5 py-2.5 text-base text-arcano-cream placeholder:text-arcano-muted/60 focus:border-arcano-gold focus:outline-none"
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label
                            htmlFor="handout-desc"
                            className="block text-sm font-medium text-arcano-parchment"
                        >
                            Descrição (opcional)
                        </label>
                        <textarea
                            id="handout-desc"
                            rows={2}
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="Contexto ou pista sobre o documento..."
                            className="w-full rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian/80 px-3.5 py-2.5 text-base text-arcano-cream placeholder:text-arcano-muted/60 focus:border-arcano-gold focus:outline-none"
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label
                            htmlFor="handout-file"
                            className="block text-sm font-medium text-arcano-parchment"
                        >
                            Arquivo (Imagem ou PDF)
                        </label>
                        <input
                            id="handout-file"
                            type="file"
                            accept="image/*,application/pdf"
                            required
                            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                            className="w-full min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian/80 px-3 py-2 text-base text-arcano-parchment file:mr-3 file:rounded-lg file:border-0 file:bg-arcano-purple file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-arcano-cream"
                        />
                    </div>

                    <label className="flex min-h-[44px] items-center gap-3 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={isUnlocked}
                            onChange={(e) => setIsUnlocked(e.target.checked)}
                            className="h-5 w-5 accent-arcano-purple rounded"
                        />
                        <span className="text-sm sm:text-base text-arcano-parchment">
                            Liberar imediatamente para os jogadores
                        </span>
                    </label>

                    {errorMsg && (
                        <p className="rounded-xl border border-arcano-violet/50 bg-arcano-bark/70 px-4 py-2.5 text-sm text-arcano-cream">
                            {errorMsg}
                        </p>
                    )}

                    {feedback && (
                        <p className="rounded-xl border border-arcano-gold/50 bg-arcano-bark/60 px-4 py-2.5 text-sm text-arcano-lavender">
                            {feedback}
                        </p>
                    )}

                    <button
                        type="submit"
                        disabled={uploading}
                        className="w-full sm:w-auto min-h-[44px] rounded-xl bg-arcano-purple hover:bg-arcano-violet px-6 py-3 text-base font-bold text-arcano-cream transition-colors disabled:opacity-50"
                    >
                        {uploading ? "Enviando arquivo..." : "Enviar Handout"}
                    </button>
                </form>
            </ArcanoCard>

            {/* Lista de Handouts */}
            {loading ? (
                <ArcanoCard className="p-8 text-center text-arcano-muted">
                    Carregando documentos...
                </ArcanoCard>
            ) : handouts.length === 0 ? (
                <ArcanoCard className="p-8 text-center text-arcano-muted">
                    Nenhum documento enviado ainda.
                </ArcanoCard>
            ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {handouts.map((item) => (
                        <ArcanoCard key={item.id} className="p-5 flex flex-col justify-between gap-4">
                            <div className="space-y-2">
                                <div className="flex items-start justify-between gap-2">
                                    <h4 className="font-display text-xl font-bold text-arcano-cream">
                                        {item.title}
                                    </h4>
                                    <span
                                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                            item.is_unlocked
                                                ? "border border-arcano-gold/50 bg-arcano-mystic/40 text-arcano-lavender"
                                                : "border border-arcano-border bg-arcano-obsidian text-arcano-muted"
                                        }`}
                                    >
                                        {item.is_unlocked ? "Liberado" : "Oculto"}
                                    </span>
                                </div>

                                {item.description && (
                                    <p className="text-sm text-arcano-muted">{item.description}</p>
                                )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2 pt-2">
                                <a
                                    href={item.file_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian px-4 py-2 text-sm font-semibold text-arcano-parchment hover:border-arcano-gold/60"
                                >
                                    Abrir arquivo
                                </a>
                                <button
                                    type="button"
                                    disabled={togglingId === item.id}
                                    onClick={() => handleToggleUnlock(item)}
                                    className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-arcano-purple hover:bg-arcano-violet px-4 py-2 text-sm font-bold text-arcano-cream disabled:opacity-50"
                                >
                                    {togglingId === item.id
                                        ? "Atualizando..."
                                        : item.is_unlocked
                                          ? "Ocultar"
                                          : "Liberar"}
                                </button>
                            </div>
                        </ArcanoCard>
                    ))}
                </div>
            )}
        </div>
    );
}
