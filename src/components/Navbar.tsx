"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

interface NavbarProps {
    role?: "dm" | "player" | null;
    onSignOut?: () => Promise<void> | void;
    showAuthLinks?: boolean;
}

const NAV_LINKS = [
    { href: "/", label: "Início" },
    { href: "/portal", label: "Portal" },
    { href: "/taverna", label: "Taverna" },
    { href: "/documentos", label: "Documentos" },
    { href: "/sessoes", label: "Sessões" },
];

export default function Navbar({ role, onSignOut, showAuthLinks = false }: NavbarProps) {
    const pathname = usePathname();
    const [menuOpen, setMenuOpen] = useState(false);

    return (
        <nav className="sticky top-0 z-30 w-full border-b border-arcano-mystic/60 bg-arcano-void/90 backdrop-blur-md">
            <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
                <Link
                    href="/"
                    className="inline-flex min-h-[44px] items-center gap-2 font-display text-xl sm:text-2xl font-bold tracking-wide text-arcano-cream hover:text-arcano-lavender transition-colors"
                >
                    <span className="inline-block h-2.5 w-2.5 rounded-full bg-arcano-gold shadow-[0_0_10px_rgba(167,139,250,0.8)]" />
                    Caos Arcano
                </Link>

                {/* Desktop links */}
                <div className="hidden md:flex items-center gap-2">
                    {NAV_LINKS.map((link) => {
                        const isActive = pathname === link.href;
                        return (
                            <Link
                                key={link.href}
                                href={link.href}
                                className={`inline-flex min-h-[44px] items-center rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors ${
                                    isActive
                                        ? "bg-arcano-mystic/40 text-arcano-cream border border-arcano-gold/50"
                                        : "text-arcano-muted hover:text-arcano-cream hover:bg-arcano-mystic/20"
                                }`}
                            >
                                {link.label}
                            </Link>
                        );
                    })}
                </div>

                <div className="flex items-center gap-2">
                    {showAuthLinks && onSignOut ? (
                        <div className="hidden sm:flex items-center gap-2">
                            {role && (
                                <span className="rounded-full border border-arcano-gold/40 bg-arcano-bark/70 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-arcano-lavender">
                                    {role === "dm" ? "Mestra" : "Jogador"}
                                </span>
                            )}
                            <button
                                type="button"
                                onClick={onSignOut}
                                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian px-4 py-2 text-sm font-semibold text-arcano-lavender hover:bg-arcano-bark hover:text-arcano-cream transition-colors"
                            >
                                Sair
                            </button>
                        </div>
                    ) : (
                        <Link
                            href="/login"
                            className="hidden sm:inline-flex min-h-[44px] items-center justify-center rounded-xl bg-arcano-purple hover:bg-arcano-violet px-5 py-2 text-sm font-bold text-arcano-cream shadow-lg shadow-arcano-mystic/30 transition-colors"
                        >
                            Entrar
                        </Link>
                    )}

                    {/* Botão menu mobile */}
                    <button
                        type="button"
                        onClick={() => setMenuOpen((prev) => !prev)}
                        aria-label="Alternar menu"
                        aria-expanded={menuOpen}
                        className="inline-flex md:hidden min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian px-3 text-arcano-parchment hover:border-arcano-gold/60 transition-colors"
                    >
                        {menuOpen ? "✕" : "☰"}
                    </button>
                </div>
            </div>

            {/* Menu mobile */}
            {menuOpen && (
                <div className="md:hidden border-t border-arcano-mystic/50 bg-arcano-void/95 px-4 py-3 space-y-2">
                    {NAV_LINKS.map((link) => {
                        const isActive = pathname === link.href;
                        return (
                            <Link
                                key={link.href}
                                href={link.href}
                                onClick={() => setMenuOpen(false)}
                                className={`flex min-h-[44px] w-full items-center rounded-xl px-4 py-2 text-base font-semibold transition-colors ${
                                    isActive
                                        ? "bg-arcano-mystic/40 text-arcano-cream border border-arcano-gold/50"
                                        : "text-arcano-parchment hover:bg-arcano-mystic/20"
                                }`}
                            >
                                {link.label}
                            </Link>
                        );
                    })}

                    <div className="pt-2 border-t border-arcano-mystic/40">
                        {showAuthLinks && onSignOut ? (
                            <button
                                type="button"
                                onClick={() => {
                                    setMenuOpen(false);
                                    onSignOut();
                                }}
                                className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian px-4 py-2 text-base font-semibold text-arcano-lavender hover:bg-arcano-bark transition-colors"
                            >
                                Sair da sessão
                            </button>
                        ) : (
                            <Link
                                href="/login"
                                onClick={() => setMenuOpen(false)}
                                className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-arcano-purple hover:bg-arcano-violet px-4 py-2 text-base font-bold text-arcano-cream transition-colors"
                            >
                                Entrar no Portal
                            </Link>
                        )}
                    </div>
                </div>
            )}
        </nav>
    );
}
