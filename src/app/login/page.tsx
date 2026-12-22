
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function LoginPage() {
    const router = useRouter();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    async function handleLogin(e: React.FormEvent) {
        e.preventDefault();
        setError("");
        setLoading(true);

        const { error } = await supabase.auth.signInWithPassword({
            email,
            password,
        });

        setLoading(false);

        if (error) {
            setError("E-mail ou senha inválidos.");
            return;
        }

        router.push("/portal");
    }

    return (
        <main className="
            min-h-screen
            bg-arcano-void text-arcano-parchment
            flex items-center justify-center
            px-4 sm:px-6 py-10
        ">

            <div className="
                w-full max-w-md sm:max-w-lg
                rounded-2xl
                border border-arcano-border
                bg-arcano-panel/90
                p-7 sm:p-10 md:p-12
                shadow-2xl shadow-arcano-obsidian/60
                space-y-8 sm:space-y-10
            ">

                {/* BOTÃO VOLTAR */}
                <div className="flex justify-start">
                    <button
                        type="button"
                        onClick={() => router.push("/")}
                        className="
                            inline-flex items-center gap-2
                            rounded-lg px-2 py-1
                            text-sm sm:text-base
                            text-arcano-muted
                            hover:text-arcano-lavender
                            hover:bg-arcano-mystic/10
                            transition-all duration-200
                            group">
                        <span className="text-xl
                            transition-transform duration-200
                            group-hover:-translate-x-1 ">
                            ←
                        </span>
                        Voltar
                    </button>
                </div>

                {/* CABEÇALHO */}
                <div className="text-center space-y-4">

                    <h1 className="
                        font-display
                        text-3xl sm:text-4xl md:text-5xl
                        font-bold tracking-tight
                        text-arcano-cream">
                        Identifique-se, aventureiro.
                    </h1>

                </div>

                {/* FORMULÁRIO */}
                <form onSubmit={handleLogin} className="space-y-6">

                    {/* E-MAIL */}
                    <div className="space-y-2">
                        <label className="
                            block text-sm sm:text-base
                            font-medium text-arcano-parchment
                        ">
                            E-mail
                        </label>

                        <input
                            type="email"
                            required
                            autoComplete="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="bardo@caosarcano.local"
                            className="
                                w-full rounded-xl
                                border border-arcano-border
                                bg-arcano-obsidian/70
                                px-4 py-3.5 sm:py-4
                                text-base text-arcano-cream
                                placeholder:text-arcano-muted/50
                                focus:border-arcano-violet
                                focus:ring-1 focus:ring-arcano-violet
                                focus:outline-none
                                transition-colors
                            "
                        />
                    </div>

                    {/* SENHA */}
                    <div className="space-y-2">
                        <label className="
                            block text-sm sm:text-base
                            font-medium text-arcano-parchment
                        ">
                            Senha
                        </label>

                        <input
                            type="password"
                            required
                            autoComplete="current-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="••••••••"
                            className="
                                w-full rounded-xl
                                border border-arcano-border
                                bg-arcano-obsidian/70
                                px-4 py-3.5 sm:py-4
                                text-base text-arcano-cream
                                placeholder:text-arcano-muted/50
                                focus:border-arcano-violet
                                focus:ring-1 focus:ring-arcano-violet
                                focus:outline-none
                                transition-colors
                            "
                        />
                    </div>

                    {/* ERRO */}
                    {error && (
                        <p className="
                            text-sm text-center
                            text-red-400
                            bg-red-950/30
                            border border-red-900/50
                            rounded-lg p-3
                        ">
                            {error}
                        </p>
                    )}

                    {/* BOTÃO ENTRAR */}
                    <button
                        type="submit"
                        disabled={loading}
                        className="
                            w-full rounded-xl
                            bg-arcano-purple
                            hover:bg-arcano-violet
                            active:scale-[0.98]
                            text-white font-bold
                            py-4 text-base sm:text-lg
                            transition-all duration-200
                            shadow-lg shadow-arcano-mystic/30
                            disabled:opacity-50
                            disabled:cursor-not-allowed
                        "
                    >
                        {loading ? "Abrindo portal..." : "Entrar"}
                    </button>

                </form>

                {/* RODAPÉ */}
                <div className="
                    text-center
                    border-t border-arcano-border/60
                    pt-5
                ">
                    <p className="
                        text-xs sm:text-sm
                        text-arcano-muted
                    ">
                        Caos Arcano · D&D 5e
                    </p>
                </div>

            </div>

        </main>
    );
}
