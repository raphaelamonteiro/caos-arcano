import React from "react";

interface ArcanoBackgroundProps {
    children: React.ReactNode;
    className?: string;
}

/**
 * Fundo padrão Caos Arcano com glows difusos sutis (mystic & forest).
 */
export function ArcanoBackground({ children, className = "" }: ArcanoBackgroundProps) {
    return (
        <div
            className={`relative min-h-screen bg-arcano-obsidian text-arcano-parchment overflow-x-hidden ${className}`}
        >
            {/* Glows difusos sutis com pulso arcano */}
            <div
                aria-hidden="true"
                className="pointer-events-none fixed inset-0 overflow-hidden z-0"
            >
                <div className="animate-arcano-glow absolute -top-32 -left-24 h-80 w-80 sm:h-[28rem] sm:w-[28rem] rounded-full bg-arcano-mystic/25 blur-3xl" />
                <div className="animate-arcano-glow absolute top-1/3 -right-28 h-80 w-80 sm:h-[26rem] sm:w-[26rem] rounded-full bg-arcano-forest/35 blur-3xl [animation-delay:3s]" />
                <div className="animate-arcano-glow absolute -bottom-32 left-1/4 h-72 w-72 sm:h-96 sm:w-96 rounded-full bg-arcano-mystic/20 blur-3xl [animation-delay:6s]" />
            </div>

            <div className="relative z-10">{children}</div>
        </div>
    );
}

interface ArcanoCardProps {
    children: React.ReactNode;
    className?: string;
}

/**
 * Card padrão Caos Arcano: bg-arcano-void/90, borda border-arcano-mystic/60 e cantoneiras border-arcano-gold/60.
 */
export function ArcanoCard({ children, className = "" }: ArcanoCardProps) {
    return (
        <div
            className={`group/card animate-arcano-seal relative rounded-2xl border border-arcano-mystic/60 bg-arcano-void/90 shadow-2xl shadow-arcano-obsidian/80 backdrop-blur-sm transition-colors duration-300 ${className}`}
        >
            {/* Cantoneiras decorativas com brilho espectral no hover */}
            <span
                aria-hidden="true"
                className="pointer-events-none absolute top-2 left-2 h-3 w-3 rounded-tl border-t-2 border-l-2 border-arcano-gold/60 transition-all duration-300 group-hover/card:border-arcano-gold group-hover/card:shadow-[0_0_8px_rgba(167,139,250,0.45)]"
            />
            <span
                aria-hidden="true"
                className="pointer-events-none absolute top-2 right-2 h-3 w-3 rounded-tr border-t-2 border-r-2 border-arcano-gold/60 transition-all duration-300 group-hover/card:border-arcano-gold group-hover/card:shadow-[0_0_8px_rgba(167,139,250,0.45)]"
            />
            <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-2 left-2 h-3 w-3 rounded-bl border-b-2 border-l-2 border-arcano-gold/60 transition-all duration-300 group-hover/card:border-arcano-gold group-hover/card:shadow-[0_0_8px_rgba(167,139,250,0.45)]"
            />
            <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-2 right-2 h-3 w-3 rounded-br border-b-2 border-r-2 border-arcano-gold/60 transition-all duration-300 group-hover/card:border-arcano-gold group-hover/card:shadow-[0_0_8px_rgba(167,139,250,0.45)]"
            />
            {children}
        </div>
    );
}
