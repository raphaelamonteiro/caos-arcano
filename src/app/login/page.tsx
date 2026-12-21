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
        <main className="min-h-screen bg-[#0A0C09] text-[#EBD5AB] flex items-center justify-center px-6">
            <div className="w-full max-w-sm rounded-xl border border-[#463A5D] bg-[#09251C]/70 p-8 shadow-2xl space-y-6">
                <div className="text-center space-y-1">
                    <h1 className="text-3xl font-bold tracking-tight text-[#F9E6A8]">
                        caos<span className="text-[#F2A900]">-arcano</span>
                    </h1>
                    <p className="text-xs text-[#889063]">
                        Entre com o acesso do seu personagem
                    </p>
                </div>

                <form onSubmit={handleLogin} className="space-y-4">
                    <div className="space-y-1">
                        <label className="text-xs font-medium text-[#EBD5AB]">E-mail</label>
                        <input
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="bardo@caosarcano.local"
                            className="w-full rounded-lg border border-[#463A5D] bg-[#000000]/60 px-3 py-2 text-sm text-[#F9E6A8] placeholder:text-[#889063]/60 focus:border-[#F2A900] focus:outline-none"
                        />
                    </div>

                    <div className="space-y-1">
                        <label className="text-xs font-medium text-[#EBD5AB]">Senha</label>
                        <input
                            type="password"
                            required
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="••••••••"
                            className="w-full rounded-lg border border-[#463A5D] bg-[#000000]/60 px-3 py-2 text-sm text-[#F9E6A8] placeholder:text-[#889063]/60 focus:border-[#F2A900] focus:outline-none"
                        />
                    </div>

                    {error && (
                        <p className="text-xs text-[#E37434] text-center">{error}</p>
                    )}

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full rounded-lg bg-[#F2A900] hover:bg-[#F9E6A8] text-[#0A0C09] font-semibold py-2.5 text-sm transition-colors disabled:opacity-50"
                    >
                        {loading ? "Abrindo portal..." : "Entrar"}
                    </button>
                </form>
            </div>
        </main>
    );
}