import Link from "next/link";
import Navbar from "@/components/Navbar";
import { ArcanoBackground, ArcanoCard } from "@/components/ArcanoFrame";

const DESTINOS = [
    {
        href: "/portal",
        tag: "Ficha Privada",
        title: "Portal do Aventureiro",
        description:
            "Acesse seus pontos de vida, classe de armadura, atributos com modificadores e bolsa de moedas.",
    },
    {
        href: "/taverna",
        tag: "Âncora Torta",
        title: "Taverna & Suprimentos",
        description:
            "Confira o cardápio da estalagem e adquira bebidas, refeições e poções com suas moedas.",
    },
    {
        href: "/documentos",
        tag: "Handouts",
        title: "Cartas & Documentos",
        description:
            "Examine pergaminhos, mapas e pistas liberadas pela Mestra ao longo da jornada.",
    },
    {
        href: "/sessoes",
        tag: "Crônicas",
        title: "Diário de Sessões",
        description:
            "Relembre cada capítulo da campanha, decisões do grupo e eventos marcantes.",
    },
];

export default function Home() {
    return (
        <ArcanoBackground>
            <Navbar />

            <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-16 space-y-12">
                {/* HERO */}
                <ArcanoCard className="p-7 sm:p-12 md:p-16 text-center space-y-6">
                    <p className="inline-block rounded-full border border-arcano-gold/40 bg-arcano-bark/70 px-4 py-1 text-xs sm:text-sm font-semibold uppercase tracking-widest text-arcano-lavender">
                        Campanha D&D 5e · Nível 3
                    </p>

                    <h1 className="font-display text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight text-arcano-cream max-w-3xl mx-auto leading-tight">
                        Toda grande aventura começa no limiar do caos.
                    </h1>

                    <p className="mx-auto max-w-2xl text-base sm:text-lg text-arcano-muted leading-relaxed">
                        Um grimório digital para a mesa: fichas individuais protegidas, cardápio
                        da taverna Âncora Torta, pergaminhos revelados e o diário vivo da nossa
                        campanha.
                    </p>

                    <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                        <Link
                            href="/portal"
                            className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center rounded-xl bg-arcano-purple hover:bg-arcano-violet px-7 py-3.5 text-base font-bold text-arcano-cream shadow-lg shadow-arcano-mystic/40 transition-all active:scale-[0.98]"
                        >
                            Acessar Portal
                        </Link>
                        <Link
                            href="/login"
                            className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian/80 hover:border-arcano-gold/60 px-7 py-3.5 text-base font-semibold text-arcano-parchment hover:text-arcano-cream transition-colors"
                        >
                            Identificar-se
                        </Link>
                    </div>
                </ArcanoCard>

                {/* ATALHOS DA MESA */}
                <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {DESTINOS.map((item) => (
                        <Link key={item.href} href={item.href} className="group block">
                            <ArcanoCard className="h-full p-6 space-y-3 transition-all duration-200 group-hover:border-arcano-gold/70">
                                <span className="inline-block text-xs font-bold uppercase tracking-widest text-arcano-gold">
                                    {item.tag}
                                </span>
                                <h2 className="font-display text-2xl font-bold text-arcano-cream group-hover:text-arcano-lavender transition-colors">
                                    {item.title}
                                </h2>
                                <p className="text-sm sm:text-base text-arcano-muted leading-relaxed">
                                    {item.description}
                                </p>
                            </ArcanoCard>
                        </Link>
                    ))}
                </section>
            </main>
        </ArcanoBackground>
    );
}
