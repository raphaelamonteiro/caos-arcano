"use client";

import { useEffect, useState } from "react";
import AuthGuard, { useAuthContext } from "@/components/AuthGuard";
import GameHud from "@/components/GameHud";
import { ArcanoBackground, ArcanoCard } from "@/components/ArcanoFrame";
import { supabase } from "@/lib/supabase";
import type { HandoutRecord } from "@/lib/types";

function isImageUrl(url: string): boolean {
    return /\.(png|jpe?g|gif|webp|avif|svg)(\?.*)?$/i.test(url);
}

function DocumentosContent() {
    const { role } = useAuthContext();
    const isDm = role === "dm";

    const [handouts, setHandouts] = useState<HandoutRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    useEffect(() => {
        let isMounted = true;

        async function fetchHandouts() {
            setLoading(true);
            setErrorMsg(null);

            let query = supabase
                .from("handouts")
                .select("*")
                .order("created_at", { ascending: false });

            if (!isDm) {
                query = query.eq("is_unlocked", true);
            }

            const { data, error } = await query;

            if (!isMounted) return;

            if (error) {
                setErrorMsg(`Não foi possível carregar os documentos: ${error.message}`);
                setHandouts([]);
            } else {
                setHandouts((data ?? []) as HandoutRecord[]);
            }

            setLoading(false);
        }

        fetchHandouts();
        return () => {
            isMounted = false;
        };
    }, [isDm]);

    return (
        <ArcanoBackground>
            <GameHud />

            <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-10 space-y-6">
                <ArcanoCard className="p-5 sm:p-7 space-y-2">
                    <p className="text-xs font-bold uppercase tracking-widest text-arcano-gold">
                        Arquivo Secreto
                    </p>
                    <h1 className="font-display text-3xl sm:text-4xl font-bold text-arcano-cream">
                        Cartas & Documentos
                    </h1>
                    <p className="text-sm sm:text-base text-arcano-muted">
                        Pergaminhos, mapas e pistas liberadas pela Mestra durante a campanha.
                    </p>
                </ArcanoCard>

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

                {!loading && !errorMsg && handouts.length === 0 && (
                    <ArcanoCard className="p-8 text-center space-y-2">
                        <h2 className="font-display text-2xl font-bold text-arcano-cream">
                            Nenhum documento liberado ainda
                        </h2>
                        <p className="text-base text-arcano-muted">
                            Quando a Mestra revelar cartas ou mapas, eles aparecerão aqui.
                        </p>
                    </ArcanoCard>
                )}

                {!loading && !errorMsg && handouts.length > 0 && (
                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                        {handouts.map((item) => (
                            <ArcanoCard
                                key={item.id}
                                className="p-5 sm:p-6 flex flex-col justify-between gap-4"
                            >
                                <div className="space-y-3">
                                    <div className="flex items-start justify-between gap-2">
                                        <h2 className="font-display text-2xl font-bold text-arcano-cream">
                                            {item.title}
                                        </h2>
                                        {isDm && (
                                            <span
                                                className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                                    item.is_unlocked
                                                        ? "border border-arcano-gold/50 bg-arcano-mystic/40 text-arcano-lavender"
                                                        : "border border-arcano-border bg-arcano-obsidian text-arcano-muted"
                                                }`}
                                            >
                                                {item.is_unlocked ? "Liberado" : "Oculto"}
                                            </span>
                                        )}
                                    </div>

                                    {item.description && (
                                        <p className="text-sm sm:text-base text-arcano-muted leading-relaxed">
                                            {item.description}
                                        </p>
                                    )}

                                    {isImageUrl(item.file_url) && (
                                        <div className="overflow-hidden rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian">
                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                            <img
                                                src={item.file_url}
                                                alt={item.title}
                                                className="max-h-64 w-full object-cover"
                                            />
                                        </div>
                                    )}
                                </div>

                                <a
                                    href={item.file_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-arcano-purple hover:bg-arcano-violet px-5 py-2.5 text-sm font-bold text-arcano-cream transition-colors"
                                >
                                    Abrir documento completo
                                </a>
                            </ArcanoCard>
                        ))}
                    </div>
                )}
            </main>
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
