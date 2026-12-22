"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

export type UserRole = "dm" | "player";

export interface UserProfile {
    id: string;
    role: UserRole;
    display_name?: string | null;
}

interface UseAuthOptions {
    /** Se true (padrão), redireciona para /login quando não houver sessão ativa. */
    redirectIfUnauthenticated?: boolean;
}

interface UseAuthState {
    user: User | null;
    profile: UserProfile | null;
    role: UserRole;
    loading: boolean;
    profileError: string | null;
    signOut: () => Promise<void>;
}

/**
 * Hook de autenticação no cliente.
 * Verifica `supabase.auth.getUser()` e carrega o perfil (`role: 'dm' | 'player'`).
 * Em caso de erro ou ausência de linha em `profiles`, expõe a mensagem real do Supabase sem travar.
 */
export function useAuth(options: UseAuthOptions = {}): UseAuthState {
    const { redirectIfUnauthenticated = true } = options;
    const router = useRouter();

    const [user, setUser] = useState<User | null>(null);
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [loading, setLoading] = useState(true);
    const [profileError, setProfileError] = useState<string | null>(null);

    useEffect(() => {
        let isMounted = true;

        async function loadSessionAndProfile() {
            setLoading(true);
            setProfileError(null);

            const {
                data: { user: currentUser },
                error: authError,
            } = await supabase.auth.getUser();

            if (!isMounted) return;

            if (authError || !currentUser) {
                setUser(null);
                setProfile(null);
                setLoading(false);

                if (redirectIfUnauthenticated) {
                    router.replace("/login");
                }
                return;
            }

            setUser(currentUser);

            const { data: profileData, error: queryError } = await supabase
                .from("profiles")
                .select("id, role")
                .eq("id", currentUser.id)
                .maybeSingle();

            if (!isMounted) return;

            if (queryError) {
                const details = [
                    queryError.message,
                    queryError.code ? `código: ${queryError.code}` : null,
                    queryError.details ? `detalhes: ${queryError.details}` : null,
                ]
                    .filter(Boolean)
                    .join(" | ");

                setProfileError(`Erro ao consultar profiles: ${details}`);
                setProfile(null);
            } else if (!profileData) {
                setProfileError(
                    `Nenhum registro encontrado na tabela profiles para o usuário (${currentUser.id}). Usando acesso padrão de jogador.`
                );
                setProfile(null);
            } else {
                setProfile(profileData as UserProfile);
                setProfileError(null);
            }

            setLoading(false);
        }

        loadSessionAndProfile();

        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange((event, session) => {
            if (!isMounted) return;

            if (event === "SIGNED_OUT" || !session?.user) {
                setUser(null);
                setProfile(null);
                setProfileError(null);
                if (redirectIfUnauthenticated) {
                    router.replace("/login");
                }
            }
        });

        return () => {
            isMounted = false;
            subscription.unsubscribe();
        };
    }, [redirectIfUnauthenticated, router]);

    async function signOut() {
        await supabase.auth.signOut();
        setUser(null);
        setProfile(null);
        setProfileError(null);
        router.replace("/login");
    }

    return {
        user,
        profile,
        role: profile?.role ?? "player",
        loading,
        profileError,
        signOut,
    };
}
