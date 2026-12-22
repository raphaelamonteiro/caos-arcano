"use client";

import { useEffect, useState } from "react";
import { BookOpen, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import AuthGuard, { useAuthContext } from "@/components/AuthGuard";
import GameHud from "@/components/GameHud";
import { ArcanoBackground, ArcanoCard } from "@/components/ArcanoFrame";
import { supabase } from "@/lib/supabase";
import type { SessionLogRecord } from "@/lib/types";

function getNextSessionNumber(list: SessionLogRecord[]): string {
    if (list.length === 0) return "1";
    const maxNum = Math.max(...list.map((item) => item.session_number));
    return String(maxNum + 1);
}

function SessoesContent() {
    const { role } = useAuthContext();
    const isDm = role === "dm";

    const [sessions, setSessions] = useState<SessionLogRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);

    // Formulário da DM (criar / editar)
    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [sessionNumber, setSessionNumber] = useState("1");
    const [title, setTitle] = useState("");
    const [sessionDate, setSessionDate] = useState("");
    const [summary, setSummary] = useState("");
    const [highlights, setHighlights] = useState("");
    const [dmNotes, setDmNotes] = useState("");
    const [existingImageUrl, setExistingImageUrl] = useState<string | null>(null);
    const [imageFile, setImageFile] = useState<File | null>(null);

    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

    // Confirmação inline de exclusão
    const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
    const [deletingId, setDeletingId] = useState<string | null>(null);

    useEffect(() => {
        let isMounted = true;

        async function fetchSessions() {
            setLoading(true);
            setLoadError(null);

            const columns = isDm
                ? "id, session_number, title, session_date, summary, highlights, image_url, dm_notes, created_at"
                : "id, session_number, title, session_date, summary, highlights, image_url, created_at";

            const { data, error } = await supabase
                .from("sessions_log")
                .select(columns)
                .order("session_number", { ascending: true });

            if (!isMounted) return;

            if (error) {
                setLoadError(`Não foi possível carregar o diário de sessões: ${error.message}`);
                setSessions([]);
            } else {
                const list = (data ?? []) as unknown as SessionLogRecord[];
                setSessions(list);
                setSessionNumber(getNextSessionNumber(list));
            }

            setLoading(false);
        }

        fetchSessions();
        return () => {
            isMounted = false;
        };
    }, [isDm]);

    function resetForm(list: SessionLogRecord[]) {
        setEditingId(null);
        setSessionNumber(getNextSessionNumber(list));
        setTitle("");
        setSessionDate("");
        setSummary("");
        setHighlights("");
        setDmNotes("");
        setExistingImageUrl(null);
        setImageFile(null);
        setSubmitError(null);
    }

    function startEdit(s: SessionLogRecord) {
        setEditingId(s.id);
        setSessionNumber(String(s.session_number));
        setTitle(s.title ?? "");
        setSessionDate(s.session_date ? s.session_date.slice(0, 10) : "");
        setSummary(s.summary ?? "");
        setHighlights(s.highlights ?? "");
        setDmNotes(s.dm_notes ?? "");
        setExistingImageUrl(s.image_url ?? null);
        setImageFile(null);
        setSubmitError(null);
        setSubmitSuccess(null);
        setShowForm(true);
    }

    async function handleSaveSession(e: React.FormEvent) {
        e.preventDefault();
        if (!isDm) return;

        const parsedNumber = Number(sessionNumber);
        const trimmedSummary = summary.trim();

        if (!Number.isInteger(parsedNumber) || parsedNumber < 0) {
            setSubmitError("Informe um número de sessão válido (0 ou maior).");
            return;
        }

        if (!trimmedSummary) {
            setSubmitError("O resumo da sessão é obrigatório.");
            return;
        }

        setSubmitting(true);
        setSubmitError(null);
        setSubmitSuccess(null);

        let finalImageUrl = existingImageUrl;

        if (imageFile) {
            const rawExt = imageFile.name.split(".").pop()?.toLowerCase() || "png";
            const ext = rawExt.replace(/[^a-z0-9]/g, "") || "png";
            const filePath = `sessions/${Date.now()}.${ext}`;

            const { error: uploadError } = await supabase.storage
                .from("documents")
                .upload(filePath, imageFile, { upsert: false });

            if (uploadError) {
                setSubmitting(false);
                setSubmitError(`Erro ao enviar foto: ${uploadError.message}`);
                return;
            }

            const {
                data: { publicUrl },
            } = supabase.storage.from("documents").getPublicUrl(filePath);
            finalImageUrl = publicUrl;
        }

        const payload = {
            session_number: parsedNumber,
            title: title.trim() || null,
            session_date: sessionDate || null,
            summary: trimmedSummary,
            highlights: highlights.trim() || null,
            image_url: finalImageUrl,
            dm_notes: dmNotes.trim() || null,
        };

        if (editingId) {
            const { data, error } = await supabase
                .from("sessions_log")
                .update(payload)
                .eq("id", editingId)
                .select(
                    "id, session_number, title, session_date, summary, highlights, image_url, dm_notes, created_at"
                )
                .single();

            setSubmitting(false);

            if (error) {
                setSubmitError(`Não foi possível atualizar a sessão: ${error.message}`);
                return;
            }

            const updated = data as SessionLogRecord;
            const updatedList = sessions
                .map((s) => (s.id === editingId ? updated : s))
                .sort((a, b) => a.session_number - b.session_number);

            setSessions(updatedList);
            resetForm(updatedList);
            setShowForm(false);
            setSubmitSuccess(`Sessão #${updated.session_number} atualizada.`);
        } else {
            const { data, error } = await supabase
                .from("sessions_log")
                .insert(payload)
                .select(
                    "id, session_number, title, session_date, summary, highlights, image_url, dm_notes, created_at"
                )
                .single();

            setSubmitting(false);

            if (error) {
                setSubmitError(`Não foi possível registrar a sessão: ${error.message}`);
                return;
            }

            const created = data as SessionLogRecord;
            const updatedList = [...sessions, created].sort(
                (a, b) => a.session_number - b.session_number
            );

            setSessions(updatedList);
            resetForm(updatedList);
            setShowForm(false);
            setSubmitSuccess(`Sessão #${created.session_number} registrada no diário.`);
        }
    }

    async function handleDeleteSession(id: string) {
        if (!isDm) return;

        setDeletingId(id);
        setSubmitError(null);
        setSubmitSuccess(null);

        const { error } = await supabase.from("sessions_log").delete().eq("id", id);

        setDeletingId(null);
        setConfirmDeleteId(null);

        if (error) {
            setSubmitError(`Erro ao apagar sessão: ${error.message}`);
            return;
        }

        const updatedList = sessions.filter((s) => s.id !== id);
        setSessions(updatedList);
        if (editingId === id) {
            resetForm(updatedList);
            setShowForm(false);
        }
        setSubmitSuccess("Sessão removida do diário.");
    }

    return (
        <ArcanoBackground>
            <GameHud />

            <main className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 sm:py-10 space-y-6">
                {/* CABEÇALHO DO DIÁRIO */}
                <ArcanoCard className="p-5 sm:p-7 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1">
                        <p className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest text-arcano-gold font-bold">
                            <BookOpen className="h-3.5 w-3.5" />
                            Crônicas da Campanha
                        </p>
                        <h1 className="font-display text-3xl sm:text-4xl font-bold text-arcano-cream">
                            Diário de Sessões
                        </h1>
                        <p className="text-sm sm:text-base text-arcano-muted">
                            Capítulos, marcos e memórias da mesa.
                        </p>
                    </div>

                    {isDm && (
                        <button
                            type="button"
                            onClick={() => {
                                if (showForm) {
                                    resetForm(sessions);
                                    setShowForm(false);
                                } else {
                                    resetForm(sessions);
                                    setShowForm(true);
                                }
                            }}
                            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-arcano-purple hover:bg-arcano-violet px-5 py-2.5 text-sm font-bold text-arcano-cream transition-colors"
                        >
                            <Plus className="h-4 w-4" />
                            <span>{showForm ? "Fechar Formulário" : "Nova Sessão"}</span>
                        </button>
                    )}
                </ArcanoCard>

                {/* FORMULÁRIO SIMPLES DA DM */}
                {isDm && showForm && (
                    <ArcanoCard className="p-5 sm:p-7 space-y-5">
                        <div className="space-y-1">
                            <span className="inline-block rounded-full border border-arcano-gold/40 bg-arcano-bark px-3 py-0.5 text-xs font-semibold uppercase tracking-wider text-arcano-lavender">
                                Escudo da Mestra
                            </span>
                            <h2 className="font-display text-2xl font-bold text-arcano-cream">
                                {editingId ? "Editar Sessão" : "Registrar Nova Sessão"}
                            </h2>
                        </div>

                        <form onSubmit={handleSaveSession} className="space-y-4">
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                                <div className="space-y-1.5">
                                    <label
                                        htmlFor="session-number"
                                        className="block text-sm font-medium text-arcano-parchment"
                                    >
                                        Nº da Sessão
                                    </label>
                                    <input
                                        id="session-number"
                                        type="number"
                                        min={0}
                                        required
                                        value={sessionNumber}
                                        onChange={(e) => setSessionNumber(e.target.value)}
                                        className="w-full min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian/80 px-3.5 py-2.5 text-base text-arcano-cream focus:border-arcano-gold focus:outline-none"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <label
                                        htmlFor="session-title"
                                        className="block text-sm font-medium text-arcano-parchment"
                                    >
                                        Título
                                    </label>
                                    <input
                                        id="session-title"
                                        type="text"
                                        value={title}
                                        onChange={(e) => setTitle(e.target.value)}
                                        placeholder="Ex: Sombras no Porto"
                                        className="w-full min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian/80 px-3.5 py-2.5 text-base text-arcano-cream placeholder:text-arcano-muted/60 focus:border-arcano-gold focus:outline-none"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <label
                                        htmlFor="session-date"
                                        className="block text-sm font-medium text-arcano-parchment"
                                    >
                                        Data
                                    </label>
                                    <input
                                        id="session-date"
                                        type="date"
                                        value={sessionDate}
                                        onChange={(e) => setSessionDate(e.target.value)}
                                        className="w-full min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian/80 px-3.5 py-2.5 text-base text-arcano-cream focus:border-arcano-gold focus:outline-none"
                                    />
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label
                                    htmlFor="session-summary"
                                    className="block text-sm font-medium text-arcano-parchment"
                                >
                                    Resumo Curto
                                </label>
                                <textarea
                                    id="session-summary"
                                    rows={3}
                                    required
                                    value={summary}
                                    onChange={(e) => setSummary(e.target.value)}
                                    placeholder="O que aconteceu na sessão..."
                                    className="w-full rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian/80 px-3.5 py-3 text-base text-arcano-cream placeholder:text-arcano-muted/60 focus:border-arcano-gold focus:outline-none"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <label
                                    htmlFor="session-highlights"
                                    className="block text-sm font-medium text-arcano-parchment"
                                >
                                    Informações Importantes (opcional)
                                </label>
                                <textarea
                                    id="session-highlights"
                                    rows={2}
                                    value={highlights}
                                    onChange={(e) => setHighlights(e.target.value)}
                                    placeholder="NPCs conhecidos, pistas descobertas, itens chave..."
                                    className="w-full rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian/80 px-3.5 py-3 text-base text-arcano-cream placeholder:text-arcano-muted/60 focus:border-arcano-gold focus:outline-none"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <label
                                    htmlFor="session-dm-notes"
                                    className="block text-sm font-medium text-arcano-lavender"
                                >
                                    Notas Secretas da Mestra (oculto para jogadores)
                                </label>
                                <textarea
                                    id="session-dm-notes"
                                    rows={2}
                                    value={dmNotes}
                                    onChange={(e) => setDmNotes(e.target.value)}
                                    placeholder="Ganchos futuros, segredos de NPCs..."
                                    className="w-full rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian/80 px-3.5 py-3 text-base text-arcano-cream placeholder:text-arcano-muted/60 focus:border-arcano-gold focus:outline-none"
                                />
                            </div>

                            <div className="space-y-2">
                                <label
                                    htmlFor="session-photo"
                                    className="block text-sm font-medium text-arcano-parchment"
                                >
                                    Foto da Sessão (opcional)
                                </label>
                                <input
                                    id="session-photo"
                                    type="file"
                                    accept="image/*"
                                    onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
                                    className="w-full min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian/80 px-3 py-2 text-base text-arcano-parchment file:mr-3 file:rounded-lg file:border-0 file:bg-arcano-purple file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-arcano-cream"
                                />
                                {existingImageUrl && !imageFile && (
                                    <div className="flex items-center justify-between gap-3 rounded-xl border border-arcano-mystic/50 bg-arcano-obsidian/60 p-2.5 text-xs text-arcano-muted">
                                        <span className="truncate">Foto atual vinculada</span>
                                        <button
                                            type="button"
                                            onClick={() => setExistingImageUrl(null)}
                                            className="min-h-[36px] shrink-0 rounded-lg border border-arcano-mystic/60 px-2.5 py-1 font-semibold text-arcano-lavender hover:text-arcano-cream"
                                        >
                                            Remover foto
                                        </button>
                                    </div>
                                )}
                            </div>

                            <div className="flex flex-col sm:flex-row sm:justify-end gap-2 pt-1">
                                <button
                                    type="button"
                                    onClick={() => {
                                        resetForm(sessions);
                                        setShowForm(false);
                                    }}
                                    disabled={submitting}
                                    className="min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian px-5 py-2.5 text-sm font-semibold text-arcano-muted hover:text-arcano-cream"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="min-h-[44px] rounded-xl bg-arcano-purple hover:bg-arcano-violet px-6 py-2.5 text-sm font-bold text-arcano-cream transition-colors disabled:opacity-50"
                                >
                                    {submitting
                                        ? "Salvando..."
                                        : editingId
                                          ? "Atualizar Sessão"
                                          : "Salvar Sessão"}
                                </button>
                            </div>
                        </form>
                    </ArcanoCard>
                )}

                {submitError && (
                    <ArcanoCard className="p-4 border-arcano-violet/60">
                        <p className="text-sm sm:text-base text-arcano-cream">{submitError}</p>
                    </ArcanoCard>
                )}

                {submitSuccess && (
                    <ArcanoCard className="p-4 border-arcano-gold/60">
                        <p className="text-sm sm:text-base font-semibold text-arcano-lavender">
                            {submitSuccess}
                        </p>
                    </ArcanoCard>
                )}

                {/* LISTA EM FORMATO DE CARTÕES DE DIÁRIO */}
                <section className="space-y-5">
                    {loading && (
                        <ArcanoCard className="p-8 text-center space-y-3">
                            <div className="mx-auto h-8 w-8 rounded-full border-2 border-arcano-mystic border-t-arcano-gold animate-spin" />
                            <p className="text-base text-arcano-muted">
                                Folheando os registros...
                            </p>
                        </ArcanoCard>
                    )}

                    {!loading && loadError && (
                        <ArcanoCard className="p-6 text-center">
                            <p className="text-base font-semibold text-arcano-lavender">
                                {loadError}
                            </p>
                        </ArcanoCard>
                    )}

                    {!loading && !loadError && sessions.length === 0 && (
                        <ArcanoCard className="p-8 text-center space-y-2">
                            <h2 className="font-display text-2xl font-bold text-arcano-cream">
                                Nenhuma sessão registrada ainda
                            </h2>
                            <p className="text-base text-arcano-muted">
                                {isDm
                                    ? "Clique em Nova Sessão para registrar o primeiro capítulo."
                                    : "A Mestra ainda não publicou o diário das sessões."}
                            </p>
                        </ArcanoCard>
                    )}

                    {!loading &&
                        !loadError &&
                        sessions.map((session) => {
                            const displayDate = session.session_date || session.created_at;
                            const isConfirmingDelete = confirmDeleteId === session.id;

                            return (
                                <ArcanoCard key={session.id} className="p-5 sm:p-6 space-y-4">
                                    {/* Cabeçalho do cartão */}
                                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between border-b border-arcano-mystic/50 pb-3">
                                        <div className="space-y-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="rounded-full border border-arcano-gold/50 bg-arcano-bark/70 px-3 py-0.5 text-xs font-bold uppercase tracking-wider text-arcano-gold">
                                                    Sessão #{session.session_number}
                                                </span>
                                                {displayDate && (
                                                    <span className="text-xs uppercase tracking-wider text-arcano-muted">
                                                        {new Date(displayDate).toLocaleDateString(
                                                            "pt-BR"
                                                        )}
                                                    </span>
                                                )}
                                            </div>
                                            {session.title && (
                                                <h2 className="font-display text-2xl sm:text-3xl font-bold text-arcano-cream">
                                                    {session.title}
                                                </h2>
                                            )}
                                        </div>

                                        {isDm && (
                                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                                                <button
                                                    type="button"
                                                    onClick={() => startEdit(session)}
                                                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian px-3.5 py-2 text-xs sm:text-sm font-semibold text-arcano-parchment hover:border-arcano-gold/60 hover:text-arcano-cream transition-colors"
                                                >
                                                    <Pencil className="h-4 w-4" />
                                                    <span>Editar</span>
                                                </button>

                                                {!isConfirmingDelete ? (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setConfirmDeleteId(session.id)
                                                        }
                                                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian px-3.5 py-2 text-xs sm:text-sm font-semibold text-arcano-muted hover:border-arcano-violet hover:text-arcano-cream transition-colors"
                                                    >
                                                        <Trash2 className="h-4 w-4" />
                                                        <span>Apagar</span>
                                                    </button>
                                                ) : (
                                                    <div className="flex items-center gap-1.5">
                                                        <button
                                                            type="button"
                                                            disabled={deletingId === session.id}
                                                            onClick={() =>
                                                                handleDeleteSession(session.id)
                                                            }
                                                            className="min-h-[44px] rounded-xl bg-arcano-purple hover:bg-arcano-violet px-3.5 py-2 text-xs sm:text-sm font-bold text-arcano-cream disabled:opacity-50"
                                                        >
                                                            {deletingId === session.id
                                                                ? "Apagando..."
                                                                : "Confirmar"}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setConfirmDeleteId(null)}
                                                            className="min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian px-3 py-2 text-xs sm:text-sm font-semibold text-arcano-muted hover:text-arcano-cream"
                                                        >
                                                            Cancelar
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>

                                    {/* Foto opcional com preview */}
                                    {session.image_url && (
                                        <a
                                            href={session.image_url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="block overflow-hidden rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian group"
                                        >
                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                            <img
                                                src={session.image_url}
                                                alt={
                                                    session.title
                                                        ? `Foto da sessão: ${session.title}`
                                                        : `Foto da Sessão #${session.session_number}`
                                                }
                                                className="max-h-72 w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                                            />
                                        </a>
                                    )}

                                    {/* Resumo */}
                                    <p className="whitespace-pre-line text-base leading-relaxed text-arcano-parchment">
                                        {session.summary}
                                    </p>

                                    {/* Informações Importantes (Highlights) */}
                                    {session.highlights && (
                                        <div className="rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian/70 p-4 space-y-1.5">
                                            <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-arcano-lavender">
                                                <Sparkles className="h-3.5 w-3.5 text-arcano-gold" />
                                                Informações Importantes
                                            </p>
                                            <p className="whitespace-pre-line text-sm sm:text-base leading-relaxed text-arcano-parchment">
                                                {session.highlights}
                                            </p>
                                        </div>
                                    )}

                                    {/* Notas Secretas da DM */}
                                    {isDm && session.dm_notes && (
                                        <div className="rounded-xl border border-arcano-gold/40 bg-arcano-bark/50 p-4 space-y-1.5">
                                            <p className="text-xs font-bold uppercase tracking-widest text-arcano-gold">
                                                Notas Secretas da Mestra
                                            </p>
                                            <p className="whitespace-pre-line text-sm sm:text-base leading-relaxed text-arcano-cream">
                                                {session.dm_notes}
                                            </p>
                                        </div>
                                    )}
                                </ArcanoCard>
                            );
                        })}
                </section>
            </main>
        </ArcanoBackground>
    );
}

export default function SessoesPage() {
    return (
        <AuthGuard>
            <SessoesContent />
        </AuthGuard>
    );
}
