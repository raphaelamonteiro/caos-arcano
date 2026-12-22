"use client";

import { useEffect, useState } from "react";
import { HeartPulse, ShieldAlert, Skull, Sparkles, UserCheck, Users } from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { NpcRecord, PartyPublicRecord } from "@/lib/types";
import { ArcanoCard } from "@/components/ArcanoFrame";

type GroupSubTab = "party" | "npcs";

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
    const [subTab, setSubTab] = useState<GroupSubTab>("party");

    const [members, setMembers] = useState<PartyPublicRecord[]>([]);
    const [npcs, setNpcs] = useState<NpcRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    useEffect(() => {
        let isMounted = true;

        async function loadGroupData() {
            setLoading(true);
            setErrorMsg(null);

            const [partyRes, npcsRes] = await Promise.all([
                supabase
                    .from("party_public")
                    .select("id, name, race, class_subclass, level, public_bio, avatar_url, status")
                    .order("name", { ascending: true }),
                supabase
                    .from("npcs")
                    .select("id, name, role_title, traits, description, avatar_url, is_visible")
                    .eq("is_visible", true)
                    .order("name", { ascending: true }),
            ]);

            if (!isMounted) return;

            if (partyRes.error) {
                setErrorMsg(
                    `Não foi possível consultar o grupo (party_public): ${partyRes.error.message}`
                );
                setMembers([]);
            } else {
                setMembers((partyRes.data ?? []) as PartyPublicRecord[]);
            }

            if (!npcsRes.error) {
                setNpcs((npcsRes.data ?? []) as NpcRecord[]);
            } else if (!partyRes.error) {
                setErrorMsg(`Não foi possível consultar os NPCs: ${npcsRes.error.message}`);
            }

            setLoading(false);
        }

        loadGroupData();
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

    return (
        <div className="space-y-4">
            <ArcanoCard className="p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-3">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-widest text-arcano-gold">
                            Visão Pública da Campanha
                        </p>
                        <h2 className="font-display text-2xl sm:text-3xl font-bold text-arcano-cream">
                            {subTab === "party"
                                ? "Companheiros de Campanha"
                                : "Personagens Conhecidos (NPCs)"}
                        </h2>
                    </div>
                    <Sparkles className="h-6 w-6 text-arcano-gold shrink-0" />
                </div>

                {/* Sub-abas Aventureiros / NPCs */}
                <div className="grid grid-cols-2 gap-2">
                    <button
                        type="button"
                        onClick={() => setSubTab("party")}
                        className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-colors ${
                            subTab === "party"
                                ? "bg-arcano-purple text-arcano-cream shadow-lg shadow-arcano-mystic/40"
                                : "border border-arcano-mystic/60 bg-arcano-obsidian text-arcano-muted hover:text-arcano-cream"
                        }`}
                    >
                        <Users className="h-4 w-4 shrink-0" />
                        <span>Aventureiros ({members.length})</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setSubTab("npcs")}
                        className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-colors ${
                            subTab === "npcs"
                                ? "bg-arcano-purple text-arcano-cream shadow-lg shadow-arcano-mystic/40"
                                : "border border-arcano-mystic/60 bg-arcano-obsidian text-arcano-muted hover:text-arcano-cream"
                        }`}
                    >
                        <UserCheck className="h-4 w-4 shrink-0" />
                        <span>NPCs ({npcs.length})</span>
                    </button>
                </div>
            </ArcanoCard>

            {errorMsg && (
                <ArcanoCard className="p-6 text-center space-y-2">
                    <p className="text-base font-semibold text-arcano-lavender">{errorMsg}</p>
                </ArcanoCard>
            )}

            {subTab === "party" ? (
                members.length === 0 ? (
                    <ArcanoCard className="p-8 text-center space-y-2">
                        <h3 className="font-display text-2xl font-bold text-arcano-cream">
                            Nenhum aventureiro visível no grupo
                        </h3>
                        <p className="text-base text-arcano-muted">
                            Assim que os personagens forem registrados, eles aparecerão aqui.
                        </p>
                    </ArcanoCard>
                ) : (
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
                                                {member.race} ·{" "}
                                                {member.class_subclass || member.class}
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
                )
            ) : npcs.length === 0 ? (
                <ArcanoCard className="p-8 text-center space-y-2">
                    <h3 className="font-display text-2xl font-bold text-arcano-cream">
                        Nenhum NPC revelado ainda
                    </h3>
                    <p className="text-base text-arcano-muted">
                        Quando a Mestra revelar aliados, rivais ou figurantes importantes, eles
                        aparecerão aqui.
                    </p>
                </ArcanoCard>
            ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {npcs.map((npc) => (
                        <ArcanoCard key={npc.id} className="p-5 space-y-4">
                            <div className="flex items-start gap-4">
                                {npc.avatar_url ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                        src={npc.avatar_url}
                                        alt={npc.name}
                                        className="h-16 w-16 shrink-0 rounded-xl object-cover border border-arcano-gold/60"
                                    />
                                ) : (
                                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-arcano-mystic/60 bg-gradient-to-br from-arcano-bark to-arcano-obsidian font-display text-2xl font-bold text-arcano-lavender">
                                        {npc.name?.charAt(0)?.toUpperCase() || "?"}
                                    </div>
                                )}

                                <div className="min-w-0 flex-1 space-y-1">
                                    <h3 className="font-display text-2xl font-bold text-arcano-cream truncate">
                                        {npc.name}
                                    </h3>
                                    {npc.role_title && (
                                        <p className="text-sm font-semibold text-arcano-gold">
                                            {npc.role_title}
                                        </p>
                                    )}
                                </div>
                            </div>

                            {npc.traits && (
                                <p className="rounded-lg border border-arcano-gold/30 bg-arcano-bark/50 px-3 py-2 text-xs sm:text-sm font-semibold text-arcano-lavender">
                                    {npc.traits}
                                </p>
                            )}

                            {npc.description && (
                                <p className="rounded-xl border border-arcano-mystic/40 bg-arcano-obsidian/60 p-3.5 text-sm text-arcano-parchment whitespace-pre-line leading-relaxed">
                                    {npc.description}
                                </p>
                            )}
                        </ArcanoCard>
                    ))}
                </div>
            )}
        </div>
    );
}
