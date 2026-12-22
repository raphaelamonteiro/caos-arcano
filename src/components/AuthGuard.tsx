"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { useAuth, type UserProfile, type UserRole } from "@/hooks/useAuth";
import { supabase } from "@/lib/supabase";
import { ArcanoBackground, ArcanoCard } from "@/components/ArcanoFrame";

interface AuthContextValue {
    user: User;
    profile: UserProfile | null;
    role: UserRole;
    profileError: string | null;
    walletPp: number | null;
    refreshWallet: () => Promise<void>;
    signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Acessa o usuário autenticado, perfil e saldo da bolsa carregados pelo AuthGuard.
 */
export function useAuthContext(): AuthContextValue {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error("useAuthContext deve ser usado dentro de um AuthGuard.");
    }
    return context;
}

interface AuthGuardProps {
    children: React.ReactNode;
}

/**
 * Protege rotas no cliente: redireciona para /login caso não haja sessão ativa.
 */
export default function AuthGuard({ children }: AuthGuardProps) {
    const { user, profile, role, loading, profileError, signOut } = useAuth({
        redirectIfUnauthenticated: true,
    });
    const [walletPp, setWalletPp] = useState<number | null>(null);

    const refreshWallet = useCallback(async () => {
        if (!user) {
            setWalletPp(null);
            return;
        }
        const { data } = await supabase
            .from("characters")
            .select("wallet_pp")
            .eq("owner_id", user.id)
            .maybeSingle();

        if (data && typeof data.wallet_pp === "number") {
            setWalletPp(data.wallet_pp);
        } else {
            setWalletPp(null);
        }
    }, [user]);

    useEffect(() => {
        if (user) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            refreshWallet();
        }
    }, [user, refreshWallet]);

    if (loading || !user) {
        return (
            <ArcanoBackground className="flex items-center justify-center px-4">
                <ArcanoCard className="w-full max-w-sm p-8 text-center space-y-4">
                    <div className="mx-auto h-10 w-10 rounded-full border-2 border-arcano-mystic border-t-arcano-gold animate-spin" />
                    <p className="font-display text-xl font-semibold text-arcano-cream">
                        Consultando os arcanos...
                    </p>
                    <p className="text-sm text-arcano-muted">
                        Verificando sua identidade no grimório.
                    </p>
                </ArcanoCard>
            </ArcanoBackground>
        );
    }

    return (
        <AuthContext.Provider
            value={{ user, profile, role, profileError, walletPp, refreshWallet, signOut }}
        >
            {children}
        </AuthContext.Provider>
    );
}
