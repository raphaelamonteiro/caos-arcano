"use client";

import { useEffect, useState } from "react";
import {
    Eye,
    EyeOff,
    Lock,
    Maximize2,
    Pencil,
    Plus,
    ScrollText,
    Users,
    X,
} from "lucide-react";
import AuthGuard, { useAuthContext } from "@/components/AuthGuard";
import GameHud from "@/components/GameHud";
import { ArcanoBackground, ArcanoCard } from "@/components/ArcanoFrame";
import { supabase } from "@/lib/supabase";
import type { DocumentRecord } from "@/lib/types";

type DocsTab = "grupo" | "secretos";

interface SimpleCharacter {
    id: string;
    name: string;
}

function isImageUrl(url: string): boolean {
    return /\.(png|jpe?g|gif|webp|avif|svg)(\?.*)?$/i.test(url);
}

function DocumentosContent() {
    const { user, role } = useAuthContext();
    const isDm = role === "dm";

    const [activeTab, setActiveTab] = useState<DocsTab>("grupo");
    const [handouts, setHandouts] = useState<DocumentRecord[]>([]);
    const [characters, setCharacters] = useState<SimpleCharacter[]>([]);
    const [myCharacterId, setMyCharacterId] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    // Formulário da DM (criar / editar)
    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [targetCharacterId, setTargetCharacterId] = useState("");
    const [isUnlocked, setIsUnlocked] = useState(true);
    const [existingFileUrl, setExistingFileUrl] = useState<string | null>(null);
    const [file, setFile] = useState<File | null>(null);
    const [saving, setSaving] = useState(false);
    const [feedback, setFeedback] = useState<string | null>(null);
    const [togglingId, setTogglingId] = useState<string | null>(null);

    // Modo leitura em tela cheia limpa com botão Esconder/Mostrar tela
    const [readerDoc, setReaderDoc] = useState<DocumentRecord | null>(null);
    const [privacyHidden, setPrivacyHidden] = useState(false);

    useEffect(() => {
        let isMounted = true;

        async function fetchData() {
            setLoading(true);
            setErrorMsg(null);

            let docsQuery = supabase
                .from("handouts")
                .select("*")
                .order("created_at", { ascending: false });

            if (!isDm) {
                docsQuery = docsQuery.eq("is_unlocked", true);
            }

            if (isDm) {
                const [docsRes, charsRes] = await Promise.all([
                    docsQuery,
                    supabase
                        .from("characters")
                        .select("id, name")
                        .order("name", { ascending: true }),
                ]);

                if (!isMounted) return;

                if (docsRes.error) {
                    setErrorMsg(`Não foi possível carregar os documentos: ${docsRes.error.message}`);
                    setHandouts([]);
                } else {
                    setHandouts((docsRes.data ?? []) as DocumentRecord[]);
                }

                if (!charsRes.error) {
                    setCharacters((charsRes.data ?? []) as SimpleCharacter[]);
                }
            } else {
                const [docsRes, myCharRes] = await Promise.all([
                    docsQuery,
                    supabase
                        .from("characters")
                        .select("id")
                        .eq("owner_id", user.id)
                        .maybeSingle(),
                ]);

                if (!isMounted) return;

                if (docsRes.error) {
                    setErrorMsg(`Não foi possível carregar os documentos: ${docsRes.error.message}`);
                    setHandouts([]);
                } else {
                    setHandouts((docsRes.data ?? []) as DocumentRecord[]);
                }

                setMyCharacterId(myCharRes.data?.id ?? null);
            }

            setLoading(false);
        }

        fetchData();
        return () => {
            isMounted = false;
        };
    }, [isDm, user.id]);

    const characterNameById = new Map(characters.map((c) => [c.id, c.name]));

    const groupDocs = handouts.filter((doc) => !doc.target_character_id);
    const secretDocs = handouts.filter((doc) => {
        if (!doc.target_character_id) return false;
        if (isDm) return true;
        return myCharacterId ? doc.target_character_id === myCharacterId : false;
    });

    const displayedDocs = activeTab === "grupo" ? groupDocs : secretDocs;

    function resetForm() {
        setEditingId(null);
        setTitle("");
        setDescription("");
        setTargetCharacterId("");
        setIsUnlocked(true);
        setExistingFileUrl(null);
        setFile(null);
        setErrorMsg(null);
    }

    function startEdit(doc: DocumentRecord) {
        setEditingId(doc.id);
        setTitle(doc.title ?? "");
        setDescription(doc.description ?? "");
        setTargetCharacterId(doc.target_character_id ?? "");
        setIsUnlocked(Boolean(doc.is_unlocked));
        setExistingFileUrl(doc.file_url ?? null);
        setFile(null);
        setErrorMsg(null);
        setFeedback(null);
        setShowForm(true);
    }

    async function handleSaveDocument(e: React.FormEvent) {
        e.preventDefault();
        if (!isDm) return;

        const trimmedTitle = title.trim();
        if (!trimmedTitle) {
            setErrorMsg("Informe o título do documento.");
            return;
        }

        if (!editingId && !file) {
            setErrorMsg("Selecione uma imagem ou arquivo PDF para enviar.");
            return;
        }

        setSaving(true);
        setErrorMsg(null);
        setFeedback(null);

        let finalFileUrl = existingFileUrl ?? "";

        if (file) {
            const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
            const filePath = `${Date.now()}_${safeName}`;

            const { error: uploadError } = await supabase.storage
                .from("documents")
                .upload(filePath, file, { upsert: false });

            if (uploadError) {
                setSaving(false);
                setErrorMsg(`Erro no upload (bucket documents): ${uploadError.message}`);
                return;
            }

            const {
                data: { publicUrl },
            } = supabase.storage.from("documents").getPublicUrl(filePath);
            finalFileUrl = publicUrl;
        }

        const payload = {
            title: trimmedTitle,
            description: description.trim() || null,
            file_url: finalFileUrl,
            is_unlocked: isUnlocked,
            target_character_id: targetCharacterId || null,
        };

        if (editingId) {
            const { data, error } = await supabase
                .from("handouts")
                .update(payload)
                .eq("id", editingId)
                .select("*")
                .single();

            setSaving(false);

            if (error) {
                setErrorMsg(`Erro ao atualizar documento: ${error.message}`);
                return;
            }

            const updated = data as DocumentRecord;
            setHandouts((prev) => prev.map((d) => (d.id === editingId ? updated : d)));
            resetForm();
            setShowForm(false);
            setFeedback(`Documento "${updated.title}" atualizado.`);
        } else {
            const { data, error } = await supabase
                .from("handouts")
                .insert(payload)
                .select("*")
                .single();

            setSaving(false);

            if (error) {
                setErrorMsg(`Erro ao salvar documento: ${error.message}`);
                return;
            }

            const created = data as DocumentRecord;
            setHandouts((prev) => [created, ...prev]);
            resetForm();
            setShowForm(false);
            setFeedback(`Documento "${created.title}" criado.`);
        }
    }

    async function handleToggleUnlock(doc: DocumentRecord) {
        if (!isDm) return;
        setTogglingId(doc.id);
        setErrorMsg(null);

        const { data, error } = await supabase
            .from("handouts")
            .update({ is_unlocked: !doc.is_unlocked })
            .eq("id", doc.id)
            .select("*")
            .single();

        setTogglingId(null);

        if (error) {
            setErrorMsg(`Erro ao alterar visibilidade: ${error.message}`);
            return;
        }

        const updated = data as DocumentRecord;
        setHandouts((prev) => prev.map((d) => (d.id === doc.id ? updated : d)));
    }

    function openReader(doc: DocumentRecord) {
        setPrivacyHidden(false);
        setReaderDoc(doc);
    }

    return (
        <ArcanoBackground>
            <GameHud />

            <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-10 space-y-6">
                {/* CABEÇALHO + ABAS */}
                <ArcanoCard className="p-5 sm:p-7 space-y-5">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="space-y-1">
                            <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-arcano-gold">
                                <ScrollText className="h-3.5 w-3.5" />
                                Arquivo da Campanha
                            </p>
                            <h1 className="font-display text-3xl sm:text-4xl font-bold text-arcano-cream">
                                Cartas & Documentos
                            </h1>
                            <p className="text-sm sm:text-base text-arcano-muted">
                                Pergaminhos públicos do grupo e pistas secretas entregues em
                                particular.
                            </p>
                        </div>

                        {isDm && (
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
                                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-arcano-purple hover:bg-arcano-violet px-5 py-2.5 text-sm font-bold text-arcano-cream transition-colors"
                            >
                                <Plus className="h-4 w-4" />
                                <span>{showForm ? "Fechar Formulário" : "Novo Documento"}</span>
                            </button>
                        )}
                    </div>

                    {/* Abas Grupo / Secretos */}
                    <div className="grid grid-cols-2 gap-2">
                        <button
                            type="button"
                            onClick={() => setActiveTab("grupo")}
                            className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-colors ${
                                activeTab === "grupo"
                                    ? "bg-arcano-purple text-arcano-cream shadow-lg shadow-arcano-mystic/40"
                                    : "border border-arcano-mystic/60 bg-arcano-obsidian text-arcano-muted hover:text-arcano-cream"
                            }`}
                        >
                            <Users className="h-4 w-4 shrink-0" />
                            <span>Documentos do Grupo ({groupDocs.length})</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setActiveTab("secretos")}
                            className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-colors ${
                                activeTab === "secretos"
                                    ? "bg-arcano-purple text-arcano-cream shadow-lg shadow-arcano-mystic/40"
                                    : "border border-arcano-mystic/60 bg-arcano-obsidian text-arcano-muted hover:text-arcano-cream"
                            }`}
                        >
                            <Lock className="h-4 w-4 shrink-0 text-arcano-gold" />
                            <span>
                                {isDm
                                    ? `Documentos Secretos (${secretDocs.length})`
                                    : `Seus Documentos Secretos (${secretDocs.length})`}
                            </span>
                        </button>
                    </div>
                </ArcanoCard>

                {/* FORMULÁRIO DA DM */}
                {isDm && showForm && (
                    <ArcanoCard className="p-5 sm:p-7 space-y-4">
                        <div className="space-y-1">
                            <span className="inline-block rounded-full border border-arcano-gold/40 bg-arcano-bark px-3 py-0.5 text-xs font-semibold uppercase tracking-wider text-arcano-lavender">
                                Escudo da Mestra
                            </span>
                            <h2 className="font-display text-2xl font-bold text-arcano-cream">
                                {editingId ? "Editar Documento" : "Enviar Novo Documento"}
                            </h2>
                        </div>

                        <form onSubmit={handleSaveDocument} className="space-y-4">
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <label
                                        htmlFor="doc-title"
                                        className="block text-sm font-medium text-arcano-parchment"
                                    >
                                        Título
                                    </label>
                                    <input
                                        id="doc-title"
                                        type="text"
                                        required
                                        value={title}
                                        onChange={(e) => setTitle(e.target.value)}
                                        placeholder="Ex: Carta Lacrada, Bilhete do Ladrão..."
                                        className="w-full min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian/80 px-3.5 py-2.5 text-base text-arcano-cream focus:border-arcano-gold focus:outline-none"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <label
                                        htmlFor="doc-target"
                                        className="block text-sm font-medium text-arcano-parchment"
                                    >
                                        Destinatário
                                    </label>
                                    <select
                                        id="doc-target"
                                        value={targetCharacterId}
                                        onChange={(e) => setTargetCharacterId(e.target.value)}
                                        className="w-full min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian/80 px-3.5 py-2.5 text-base text-arcano-cream focus:border-arcano-gold focus:outline-none"
                                    >
                                        <option value="">Todo o grupo (público)</option>
                                        {characters.map((char) => (
                                            <option key={char.id} value={char.id}>
                                                {char.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label
                                    htmlFor="doc-desc"
                                    className="block text-sm font-medium text-arcano-parchment"
                                >
                                    Descrição (opcional)
                                </label>
                                <textarea
                                    id="doc-desc"
                                    rows={2}
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                    placeholder="Contexto ou pista sobre o documento..."
                                    className="w-full rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian/80 px-3.5 py-2.5 text-base text-arcano-cream focus:border-arcano-gold focus:outline-none"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <label
                                    htmlFor="doc-file"
                                    className="block text-sm font-medium text-arcano-parchment"
                                >
                                    Arquivo (Imagem ou PDF{editingId ? " · opcional para manter atual" : ""})
                                </label>
                                <input
                                    id="doc-file"
                                    type="file"
                                    accept="image/*,application/pdf"
                                    required={!editingId}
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
                                    Liberar para visualização (is_unlocked)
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
                                          ? "Atualizar Documento"
                                          : "Enviar Documento"}
                                </button>
                            </div>
                        </form>
                    </ArcanoCard>
                )}

                {feedback && (
                    <ArcanoCard className="p-4 border-arcano-gold/60 animate-arcano-feedback">
                        <p className="text-sm sm:text-base font-semibold text-arcano-lavender">
                            {feedback}
                        </p>
                    </ArcanoCard>
                )}

                {loading && (
                    <ArcanoCard className="p-8 text-center space-y-3">
                        <div className="mx-auto h-8 w-8 rounded-full border-2 border-arcano-mystic border-t-arcano-gold animate-spin" />
                        <p className="text-base text-arcano-muted">Desenrolando pergaminhos...</p>
                    </ArcanoCard>
                )}

                {!loading && errorMsg && (
                    <ArcanoCard className="p-6 text-center">
                        <p className="text-base font-semibold text-arcano-lavender">{errorMsg}</p>
                    </ArcanoCard>
                )}

                {!loading && !errorMsg && displayedDocs.length === 0 && (
                    <ArcanoCard className="p-8 text-center space-y-2">
                        <h2 className="font-display text-2xl font-bold text-arcano-cream">
                            {activeTab === "grupo"
                                ? "Nenhum documento do grupo liberado"
                                : "Nenhum documento secreto recebido"}
                        </h2>
                        <p className="text-base text-arcano-muted">
                            {activeTab === "grupo"
                                ? "Quando a Mestra revelar cartas ou mapas públicos, eles aparecerão aqui."
                                : "Documentos entregues exclusivamente ao seu personagem aparecerão aqui."}
                        </p>
                    </ArcanoCard>
                )}

                {!loading && !errorMsg && displayedDocs.length > 0 && (
                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                        {displayedDocs.map((item) => {
                            const targetName = item.target_character_id
                                ? characterNameById.get(item.target_character_id) || "Personagem"
                                : null;

                            return (
                                <ArcanoCard
                                    key={item.id}
                                    className="p-5 sm:p-6 flex flex-col justify-between gap-4"
                                >
                                    <div className="space-y-3">
                                        <div className="flex flex-wrap items-start justify-between gap-2">
                                            <h2 className="font-display text-2xl font-bold text-arcano-cream">
                                                {item.title}
                                            </h2>

                                            <div className="flex flex-wrap items-center gap-1.5">
                                                {/* Selo de destinatário */}
                                                {isDm ? (
                                                    <span
                                                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                                            targetName
                                                                ? "border border-arcano-gold/60 bg-arcano-bark text-arcano-gold"
                                                                : "border border-arcano-mystic/60 bg-arcano-obsidian text-arcano-lavender"
                                                        }`}
                                                    >
                                                        {targetName
                                                            ? `Entregue para ${targetName}`
                                                            : "Público"}
                                                    </span>
                                                ) : (
                                                    item.target_character_id && (
                                                        <span className="inline-flex items-center gap-1 rounded-full border border-arcano-gold/60 bg-arcano-bark/80 px-2.5 py-0.5 text-xs font-semibold text-arcano-gold">
                                                            <Lock className="h-3 w-3" />
                                                            Particular — só você vê
                                                        </span>
                                                    )
                                                )}

                                                {isDm && (
                                                    <span
                                                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                                            item.is_unlocked
                                                                ? "border border-arcano-gold/50 bg-arcano-mystic/40 text-arcano-lavender"
                                                                : "border border-arcano-border bg-arcano-obsidian text-arcano-muted"
                                                        }`}
                                                    >
                                                        {item.is_unlocked ? "Liberado" : "Oculto"}
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        {item.description && (
                                            <p className="text-sm sm:text-base text-arcano-muted leading-relaxed">
                                                {item.description}
                                            </p>
                                        )}

                                        {isImageUrl(item.file_url) && (
                                            <button
                                                type="button"
                                                onClick={() => openReader(item)}
                                                className="block w-full overflow-hidden rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian group text-left"
                                            >
                                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                                <img
                                                    src={item.file_url}
                                                    alt={item.title}
                                                    className="max-h-64 w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                                                />
                                            </button>
                                        )}
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => openReader(item)}
                                            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-arcano-purple hover:bg-arcano-violet px-4 py-2.5 text-sm font-bold text-arcano-cream transition-colors"
                                        >
                                            <Maximize2 className="h-4 w-4" />
                                            <span>Modo Leitura</span>
                                        </button>

                                        {isDm && (
                                            <>
                                                <button
                                                    type="button"
                                                    onClick={() => startEdit(item)}
                                                    aria-label={`Editar ${item.title}`}
                                                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian px-3 py-2 text-arcano-parchment hover:border-arcano-gold/60"
                                                >
                                                    <Pencil className="h-4 w-4" />
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={togglingId === item.id}
                                                    onClick={() => handleToggleUnlock(item)}
                                                    className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian px-3.5 py-2 text-xs font-semibold text-arcano-lavender hover:border-arcano-gold/60 disabled:opacity-50"
                                                >
                                                    {item.is_unlocked ? "Ocultar" : "Liberar"}
                                                </button>
                                            </>
                                        )}
                                    </div>
                                </ArcanoCard>
                            );
                        })}
                    </div>
                )}
            </main>

            {/* MODO LEITURA EM TELA CHEIA LIMPA COM BOTÃO ESCONDER / MOSTRAR TELA */}
            {readerDoc && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label={readerDoc.title}
                    className="fixed inset-0 z-50 flex flex-col bg-arcano-obsidian/98 backdrop-blur-md"
                >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-arcano-mystic/60 bg-arcano-void/95 px-4 py-3 sm:px-6">
                        <div className="min-w-0">
                            <h2 className="font-display text-xl sm:text-2xl font-bold text-arcano-cream truncate">
                                {privacyHidden ? "Documento Oculto" : readerDoc.title}
                            </h2>
                        </div>

                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setPrivacyHidden((prev) => !prev)}
                                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-arcano-gold/60 bg-arcano-bark/80 px-4 py-2 text-xs sm:text-sm font-bold text-arcano-cream hover:bg-arcano-mystic/60 transition-colors"
                            >
                                {privacyHidden ? (
                                    <>
                                        <Eye className="h-4 w-4 text-arcano-gold" />
                                        <span>Mostrar tela</span>
                                    </>
                                ) : (
                                    <>
                                        <EyeOff className="h-4 w-4 text-arcano-gold" />
                                        <span>Esconder tela</span>
                                    </>
                                )}
                            </button>

                            <button
                                type="button"
                                onClick={() => setReaderDoc(null)}
                                aria-label="Fechar modo leitura"
                                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian px-3 py-2 text-arcano-parchment hover:border-arcano-gold/60"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 sm:p-8 flex items-center justify-center">
                        {privacyHidden ? (
                            <ArcanoCard className="w-full max-w-md p-8 text-center space-y-4">
                                <Lock className="mx-auto h-10 w-10 text-arcano-gold" />
                                <p className="font-display text-2xl font-bold text-arcano-cream">
                                    Tela Protegida
                                </p>
                                <p className="text-sm text-arcano-muted">
                                    O conteúdo do documento está oculto para evitar que outros
                                    jogadores vejam sua tela.
                                </p>
                                <button
                                    type="button"
                                    onClick={() => setPrivacyHidden(false)}
                                    className="min-h-[44px] w-full rounded-xl bg-arcano-purple hover:bg-arcano-violet px-5 py-2.5 text-sm font-bold text-arcano-cream"
                                >
                                    Mostrar tela novamente
                                </button>
                            </ArcanoCard>
                        ) : (
                            <div className="w-full max-w-4xl space-y-5 text-center">
                                {readerDoc.description && (
                                    <p className="mx-auto max-w-2xl text-base text-arcano-parchment whitespace-pre-line">
                                        {readerDoc.description}
                                    </p>
                                )}

                                {isImageUrl(readerDoc.file_url) ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                        src={readerDoc.file_url}
                                        alt={readerDoc.title}
                                        className="mx-auto max-h-[72vh] w-auto rounded-2xl border border-arcano-gold/50 object-contain shadow-2xl"
                                    />
                                ) : (
                                    <ArcanoCard className="mx-auto max-w-md p-6 space-y-4">
                                        <p className="text-sm text-arcano-muted">
                                            Este documento está em formato PDF ou arquivo externo.
                                        </p>
                                        <a
                                            href={readerDoc.file_url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-arcano-purple hover:bg-arcano-violet px-5 py-2.5 text-sm font-bold text-arcano-cream"
                                        >
                                            Abrir arquivo em nova aba
                                        </a>
                                    </ArcanoCard>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </ArcanoBackground>
    );
}

export default function DocumentosPage() {
    return (
        <AuthGuard>
            <DocumentosContent />
        </AuthGuard>
    );
}
