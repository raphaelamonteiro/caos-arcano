"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { SessionLogRecord } from "@/lib/types";
import { ArcanoCard } from "@/components/ArcanoFrame";

export default function DmSessionsPanel() {
    const [sessions, setSessions] = useState<SessionLogRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [feedback, setFeedback] = useState<string | null>(null);

    const [editingId, setEditingId] = useState<string | null>(null);
    const [sessionNumber, setSessionNumber] = useState("1");
    const [title, setTitle] = useState("");
    const [sessionDate, setSessionDate] = useState("");
    const [summary, setSummary] = useState("");
    const [dmNotes, setDmNotes] = useState("");
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        let isMounted = true;

        async function loadSessions() {
            setLoading(true);
            setErrorMsg(null);

            const { data, error } = await supabase
                .from("sessions_log")
                .select("*")
                .order("session_number", { ascending: true });

            if (!isMounted) return;

            if (error) {
                setErrorMsg(`Erro ao carregar sessões: ${error.message}`);
                setSessions([]);
            } else {
                const list = (data ?? []) as SessionLogRecord[];
                setSessions(list);
                if (list.length > 0) {
                    const maxNum = Math.max(...list.map((s) => s.session_number));
                    setSessionNumber(String(maxNum + 1));
                }
            }

            setLoading(false);
        }

        loadSessions();
        return () => {
            isMounted = false;
        };
    }, []);

    function startEdit(s: SessionLogRecord) {
        setEditingId(s.id);
        setSessionNumber(String(s.session_number));
        setTitle(s.title ?? "");
        setSessionDate(s.session_date ? s.session_date.slice(0, 10) : "");
        setSummary(s.summary ?? "");
        setDmNotes(s.dm_notes ?? "");
        setErrorMsg(null);
        setFeedback(null);
    }

    function resetForm(list: SessionLogRecord[]) {
        setEditingId(null);
        const maxNum =
            list.length > 0 ? Math.max(...list.map((item) => item.session_number)) : 0;
        setSessionNumber(String(maxNum + 1));
        setTitle("");
        setSessionDate("");
        setSummary("");
        setDmNotes("");
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        const parsedNumber = Number(sessionNumber);
        if (!Number.isInteger(parsedNumber) || parsedNumber < 0) {
            setErrorMsg("Informe um número de sessão válido.");
            return;
        }
        if (!summary.trim()) {
            setErrorMsg("O resumo da sessão é obrigatório.");
            return;
        }

        setSaving(true);
        setErrorMsg(null);
        setFeedback(null);

        const payload = {
            session_number: parsedNumber,
            title: title.trim() || null,
            session_date: sessionDate || null,
            summary: summary.trim(),
            dm_notes: dmNotes.trim() || null,
        };

        if (editingId) {
            const { data, error } = await supabase
                .from("sessions_log")
                .update(payload)
                .eq("id", editingId)
                .select("*")
                .single();

            setSaving(false);

            if (error) {
                setErrorMsg(`Erro ao atualizar sessão: ${error.message}`);
                return;
            }

            const updated = data as SessionLogRecord;
            const updatedList = sessions
                .map((s) => (s.id === editingId ? updated : s))
                .sort((a, b) => a.session_number - b.session_number);
            setSessions(updatedList);
            resetForm(updatedList);
            setFeedback(`Sessão #${updated.session_number} atualizada.`);
        } else {
            const { data, error } = await supabase
                .from("sessions_log")
                .insert(payload)
                .select("*")
                .single();

            setSaving(false);

            if (error) {
                setErrorMsg(`Erro ao registrar sessão: ${error.message}`);
                return;
            }

            const created = data as SessionLogRecord;
            const updatedList = [...sessions, created].sort(
                (a, b) => a.session_number - b.session_number
            );
            setSessions(updatedList);
            resetForm(updatedList);
            setFeedback(`Sessão #${created.session_number} registrada.`);
        }
    }

    return (
        <div className="space-y-6">
            <ArcanoCard className="p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-2xl font-bold text-arcano-cream">
                        {editingId ? "Editar Sessão" : "Registrar Nova Sessão"}
                    </h3>
                    {editingId && (
                        <button
                            type="button"
                            onClick={() => resetForm(sessions)}
                            className="min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian px-4 py-2 text-sm font-semibold text-arcano-muted hover:text-arcano-cream"
                        >
                            Cancelar edição
                        </button>
                    )}
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <div className="space-y-1.5">
                            <label className="block text-sm font-medium text-arcano-parchment">
                                Nº da Sessão
                            </label>
                            <input
                                type="number"
                                min={0}
                                required
                                value={sessionNumber}
                                onChange={(e) => setSessionNumber(e.target.value)}
                                className="w-full min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian/80 px-3.5 py-2.5 text-base text-arcano-cream focus:border-arcano-gold focus:outline-none"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label className="block text-sm font-medium text-arcano-parchment">
                                Título
                            </label>
                            <input
                                type="text"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                placeholder="Ex: A Taverna da Âncora Torta"
                                className="w-full min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian/80 px-3.5 py-2.5 text-base text-arcano-cream placeholder:text-arcano-muted/60 focus:border-arcano-gold focus:outline-none"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label className="block text-sm font-medium text-arcano-parchment">
                                Data da Sessão
                            </label>
                            <input
                                type="date"
                                value={sessionDate}
                                onChange={(e) => setSessionDate(e.target.value)}
                                className="w-full min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian/80 px-3.5 py-2.5 text-base text-arcano-cream focus:border-arcano-gold focus:outline-none"
                            />
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <label className="block text-sm font-medium text-arcano-parchment">
                            Resumo Público
                        </label>
                        <textarea
                            rows={3}
                            required
                            value={summary}
                            onChange={(e) => setSummary(e.target.value)}
                            placeholder="Acontecimentos principais da sessão..."
                            className="w-full rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian/80 px-3.5 py-2.5 text-base text-arcano-cream placeholder:text-arcano-muted/60 focus:border-arcano-gold focus:outline-none"
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label className="block text-sm font-medium text-arcano-lavender">
                            Notas da Mestra (Privado)
                        </label>
                        <textarea
                            rows={3}
                            value={dmNotes}
                            onChange={(e) => setDmNotes(e.target.value)}
                            placeholder="Segredos, ganchos e consequências..."
                            className="w-full rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian/80 px-3.5 py-2.5 text-base text-arcano-cream placeholder:text-arcano-muted/60 focus:border-arcano-gold focus:outline-none"
                        />
                    </div>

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
                        disabled={saving}
                        className="w-full sm:w-auto min-h-[44px] rounded-xl bg-arcano-purple hover:bg-arcano-violet px-6 py-3 text-base font-bold text-arcano-cream transition-colors disabled:opacity-50"
                    >
                        {saving
                            ? "Salvando..."
                            : editingId
                              ? "Atualizar Sessão"
                              : "Salvar Sessão"}
                    </button>
                </form>
            </ArcanoCard>

            {/* Lista rápida de sessões */}
            {loading ? (
                <ArcanoCard className="p-8 text-center text-arcano-muted">
                    Carregando sessões...
                </ArcanoCard>
            ) : sessions.length === 0 ? (
                <ArcanoCard className="p-8 text-center text-arcano-muted">
                    Nenhuma sessão registrada ainda.
                </ArcanoCard>
            ) : (
                <div className="space-y-4">
                    {sessions.map((s) => (
                        <ArcanoCard key={s.id} className="p-5 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <h4 className="font-display text-xl font-bold text-arcano-cream">
                                        Sessão #{s.session_number}
                                        {s.title ? ` — ${s.title}` : ""}
                                    </h4>
                                    {s.session_date && (
                                        <p className="text-xs text-arcano-muted">
                                            {new Date(s.session_date).toLocaleDateString("pt-BR")}
                                        </p>
                                    )}
                                </div>
                                <button
                                    type="button"
                                    onClick={() => startEdit(s)}
                                    className="min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian px-4 py-2 text-sm font-semibold text-arcano-parchment hover:border-arcano-gold/60"
                                >
                                    Editar
                                </button>
                            </div>
                            <p className="whitespace-pre-line text-sm sm:text-base text-arcano-parchment">
                                {s.summary}
                            </p>
                            {s.dm_notes && (
                                <p className="rounded-xl border border-arcano-gold/30 bg-arcano-bark/40 p-3 text-sm text-arcano-lavender whitespace-pre-line">
                                    <strong className="text-arcano-gold">Notas da Mestra: </strong>
                                    {s.dm_notes}
                                </p>
                            )}
                        </ArcanoCard>
                    ))}
                </div>
            )}
        </div>
    );
}
