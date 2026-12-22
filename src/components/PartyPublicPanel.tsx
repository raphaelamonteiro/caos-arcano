"use client";

import { useEffect, useState } from "react";
import { HeartPulse, ShieldAlert, Skull, Sparkles } from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { PartyPublicRecord } from "@/lib/types";
import { ArcanoCard } from "@/components/ArcanoFrame";

function getStatusBadge(status?: string | null) {
    const normalized = (status ?? "Saudável").trim().toLowerCase();

    if (normalized.includes("caído") || normalized.includes("caido") || normalized === "down") {
        return {
            label: status || "Caído",
            icon: Skull,
            style: "border-arcano-violet/70 bg-arcano-bark text-arcano-cream",
        };
    }

    if (
        normalized.includes("machucado") ||
        normalized.includes("ferido") ||
        normalized === "injured"
    ) {
        return {
            label: status || "Machucado",
            icon: ShieldAlert,
            style: "border-arcano-gold/60 bg-arcano-mystic/40 text-arcano-lavender",
        };
    }

    return {
        label: status || "Saudável",
        icon: HeartPulse,
        style: "border-arcano-gold/40 bg-arcano-obsidian text-arcano-gold",
    };
}

export default function PartyPublicPanel() {
    const [members, setMembers] = useState<PartyPublicRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    useEffect(() => {
        let isMounted = true;

        async function loadParty() {
            setLoading(true);
            setErrorMsg(null);

            const { data, error } = await supabase
                .from("party_public")
                .select("id, name, race, class_subclass, level, public_bio, avatar_url, status")
                .order("name", { ascending: true });

            if (!isMounted) return;

            if (error) {
                setErrorMsg(`Não foi possível consultar o grupo (party_public): ${error.message}`);
                setMembers([]);
            } else {
                setMembers((data ?? []) as PartyPublicRecord[]);
            }

            setLoading(false);
        }

        loadParty();
        return () => {
            isMounted = false;
        };
    }, []);

    if (loading) {
        return (
            <ArcanoCard className="p-8 text-center space-y-3">
                <div className="mx-auto h-8 w-8 rounded-full border-2 border-arcano-mystic border-t-arcano-gold animate-spin" />
                <p className="text-base text-arcano-muted">Reunindo os companheiros de viagem...</p>
            </ArcanoCard>
        );
    }

    if (errorMsg) {
        return (
            <ArcanoCard className="p-6 text-center space-y-2">
                <p className="text-base font-semibold text-arcano-lavender">{errorMsg}</p>
            </ArcanoCard>
        );
    }

    if (members.length === 0) {
        return (
            <ArcanoCard className="p-8 text-center space-y-2">
                <h3 className="font-display text-2xl font-bold text-arcano-cream">
                    Nenhum aventureiro visível no grupo
                </h3>
                <p className="text-base text-arcano-muted">
                    Assim que os personagens forem registrados, eles aparecerão aqui.
                </p>
            </ArcanoCard>
        );
    }

    return (
        <div className="space-y-4">
            <ArcanoCard className="p-5 sm:p-6 flex items-center justify-between gap-3">
                <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-arcano-gold">
                        Visão Pública do Grupo
                    </p>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-arcano-cream">
                        Companheiros de Campanha
                    </h2>
                </div>
                <Sparkles className="h-6 w-6 text-arcano-gold shrink-0" />
            </ArcanoCard>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {members.map((member) => {
                    const badge = getStatusBadge(member.status);
                    const StatusIcon = badge.icon;

                    return (
                        <ArcanoCard key={member.id} className="p-5 space-y-4">
                            <div className="flex items-start gap-4">
                                {member.avatar_url ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                        src={member.avatar_url}
                                        alt={member.name}
                                        className="h-16 w-16 shrink-0 rounded-xl object-cover border border-arcano-gold/60"
                                    />
                                ) : (
                                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-arcano-mystic/60 bg-gradient-to-br from-arcano-bark to-arcano-obsidian font-display text-2xl font-bold text-arcano-lavender">
                                        {member.name?.charAt(0)?.toUpperCase() || "?"}
                                    </div>
                                )}

                                <div className="min-w-0 flex-1 space-y-1.5">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <h3 className="font-display text-2xl font-bold text-arcano-cream truncate">
                                            {member.name}
                                        </h3>
                                        <span
                                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold ${badge.style}`}
                                        >
                                            <StatusIcon className="h-3.5 w-3.5" />
                                            {badge.label}
                                        </span>
                                    </div>

                                    <p className="text-sm sm:text-base text-arcano-lavender">
                                        {member.race} · {member.class_subclass}
                                        {member.level ? ` · Nível ${member.level}` : ""}
                                    </p>
                                </div>
                            </div>

                            {member.public_bio ? (
                                <p className="rounded-xl border border-arcano-mystic/40 bg-arcano-obsidian/60 p-3.5 text-sm text-arcano-parchment whitespace-pre-line leading-relaxed">
                                    {member.public_bio}
                                </p>
                            ) : (
                                <p className="text-xs italic text-arcano-moss">
                                    Nenhuma biografia pública informada.
                                </p>
                            )}
                        </ArcanoCard>
                    );
                })}
            </div>
        </div>
    );
}
