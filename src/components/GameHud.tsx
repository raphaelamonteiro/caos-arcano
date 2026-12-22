"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
    Beer,
    BookOpen,
    Coins,
    LogOut,
    ScrollText,
    Shield,
    Store,
    Users,
} from "lucide-react";
import { useAuthContext } from "@/components/AuthGuard";
import { splitCurrency } from "@/lib/dnd";

interface GameHudProps {
    activePortalTab?: "ficha" | "grupo" | "characters" | "npcs" | "handouts" | "sessions";
    onSelectPortalTab?: (tab: "ficha" | "grupo") => void;
    activeTavernTab?: "taverna" | "mercador" | "todos";
    onSelectTavernTab?: (tab: "taverna" | "mercador") => void;
}

/**
 * HUD compacto estilo RPG fixo no topo, com moedas (PO/PP) e atalhos rápidos com ícones.
 */
export default function GameHud({
    activePortalTab,
    onSelectPortalTab,
    activeTavernTab,
    onSelectTavernTab,
}: GameHudProps) {
    const pathname = usePathname();
    const { role, walletPp, signOut } = useAuthContext();
    const wallet = splitCurrency(walletPp ?? 0);

    const isPortal = pathname === "/portal";
    const isTaverna = pathname === "/taverna";

    const isFichaActive = isPortal && activePortalTab !== "grupo";
    const isGrupoActive = isPortal && activePortalTab === "grupo";
    const isDiarioActive = pathname === "/sessoes";
    const isTavernaActive = isTaverna && activeTavernTab !== "mercador";
    const isMercadorActive = isTaverna && activeTavernTab === "mercador";
    const isDocsActive = pathname === "/documentos";

    const itemBaseClass =
        "inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold transition-all";
    const activeClass =
        "border border-arcano-gold/70 bg-arcano-mystic/50 text-arcano-cream shadow-[0_0_12px_rgba(167,139,250,0.25)]";
    const idleClass =
        "border border-arcano-mystic/50 bg-arcano-obsidian/80 text-arcano-muted hover:border-arcano-gold/50 hover:text-arcano-cream";

    return (
        <header className="sticky top-0 z-40 w-full border-b border-arcano-mystic/60 bg-arcano-void/95 backdrop-blur-md shadow-lg shadow-arcano-obsidian/80">
            <div className="mx-auto max-w-6xl px-3 py-2.5 sm:px-6 space-y-2">
                {/* Linha superior: Marca + Moedinhas no canto + Sair */}
                <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <Link
                            href="/"
                            className="inline-flex min-h-[44px] items-center gap-2 font-display text-lg sm:text-xl font-bold text-arcano-cream hover:text-arcano-lavender transition-colors truncate"
                        >
                            <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-arcano-gold shadow-[0_0_10px_rgba(167,139,250,0.9)]" />
                            <span className="truncate">Caos Arcano</span>
                        </Link>
                        <span className="hidden xs:inline-block rounded-full border border-arcano-gold/40 bg-arcano-bark/80 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-arcano-lavender">
                            {role === "dm" ? "Mestra" : "Jogador"}
                        </span>
                    </div>

                    <div className="flex items-center gap-2">
                        {/* Moedinhas no canto */}
                        {walletPp !== null && (
                            <div
                                title="Saldo da bolsa"
                                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-arcano-gold/60 bg-arcano-obsidian/90 px-3 py-1.5 shadow-inner"
                            >
                                <Coins className="h-4 w-4 text-arcano-gold shrink-0" />
                                <div className="flex items-baseline gap-1.5 text-xs sm:text-sm font-bold">
                                    <span className="text-arcano-gold">{wallet.po} PO</span>
                                    <span className="text-arcano-mystic">·</span>
                                    <span className="text-arcano-cream">{wallet.pp} PP</span>
                                </div>
                            </div>
                        )}

                        <button
                            type="button"
                            onClick={signOut}
                            title="Sair da sessão"
                            aria-label="Sair da sessão"
                            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian px-3 py-2 text-xs sm:text-sm font-semibold text-arcano-lavender hover:bg-arcano-bark hover:text-arcano-cream transition-colors"
                        >
                            <LogOut className="h-4 w-4" />
                            <span className="hidden sm:inline">Sair</span>
                        </button>
                    </div>
                </div>

                {/* Barra de atalhos rápidos estilo RPG */}
                <nav
                    aria-label="Atalhos do HUD"
                    className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar"
                >
                    {isPortal && onSelectPortalTab ? (
                        <button
                            type="button"
                            onClick={() => onSelectPortalTab("ficha")}
                            className={`${itemBaseClass} ${isFichaActive ? activeClass : idleClass}`}
                        >
                            <Shield className="h-4 w-4 shrink-0" />
                            <span>{role === "dm" ? "Painel" : "Ficha"}</span>
                        </button>
                    ) : (
                        <Link
                            href="/portal"
                            className={`${itemBaseClass} ${isFichaActive ? activeClass : idleClass}`}
                        >
                            <Shield className="h-4 w-4 shrink-0" />
                            <span>{role === "dm" ? "Painel" : "Ficha"}</span>
                        </Link>
                    )}

                    {isPortal && onSelectPortalTab ? (
                        <button
                            type="button"
                            onClick={() => onSelectPortalTab("grupo")}
                            className={`${itemBaseClass} ${isGrupoActive ? activeClass : idleClass}`}
                        >
                            <Users className="h-4 w-4 shrink-0" />
                            <span>Grupo</span>
                        </button>
                    ) : (
                        <Link
                            href="/portal?tab=grupo"
                            className={`${itemBaseClass} ${isGrupoActive ? activeClass : idleClass}`}
                        >
                            <Users className="h-4 w-4 shrink-0" />
                            <span>Grupo</span>
                        </Link>
                    )}

                    <Link
                        href="/sessoes"
                        className={`${itemBaseClass} ${isDiarioActive ? activeClass : idleClass}`}
                    >
                        <BookOpen className="h-4 w-4 shrink-0" />
                        <span>Diário</span>
                    </Link>

                    {isTaverna && onSelectTavernTab ? (
                        <button
                            type="button"
                            onClick={() => onSelectTavernTab("taverna")}
                            className={`${itemBaseClass} ${isTavernaActive ? activeClass : idleClass}`}
                        >
                            <Beer className="h-4 w-4 shrink-0 text-taverna-lantern" />
                            <span>Taverna</span>
                        </button>
                    ) : (
                        <Link
                            href="/taverna"
                            className={`${itemBaseClass} ${isTavernaActive ? activeClass : idleClass}`}
                        >
                            <Beer className="h-4 w-4 shrink-0 text-taverna-lantern" />
                            <span>Taverna</span>
                        </Link>
                    )}

                    {isTaverna && onSelectTavernTab ? (
                        <button
                            type="button"
                            onClick={() => onSelectTavernTab("mercador")}
                            className={`${itemBaseClass} ${isMercadorActive ? activeClass : idleClass}`}
                        >
                            <Store className="h-4 w-4 shrink-0 text-arcano-gold" />
                            <span>Mercador</span>
                        </button>
                    ) : (
                        <Link
                            href="/taverna?aba=mercador"
                            className={`${itemBaseClass} ${isMercadorActive ? activeClass : idleClass}`}
                        >
                            <Store className="h-4 w-4 shrink-0 text-arcano-gold" />
                            <span>Mercador</span>
                        </Link>
                    )}

                    <Link
                        href="/documentos"
                        className={`${itemBaseClass} ${isDocsActive ? activeClass : idleClass}`}
                    >
                        <ScrollText className="h-4 w-4 shrink-0" />
                        <span>Documentos</span>
                    </Link>
                </nav>
            </div>
        </header>
    );
}
