"use client";

import { useEffect, useMemo, useState } from "react";
import { Beer, Pencil, Sparkles, Store } from "lucide-react";
import AuthGuard, { useAuthContext } from "@/components/AuthGuard";
import GameHud from "@/components/GameHud";
import { ArcanoBackground, ArcanoCard } from "@/components/ArcanoFrame";
import { supabase } from "@/lib/supabase";
import { splitCurrency } from "@/lib/dnd";
import type { EffectStat, ItemEffect, TavernMenuItem } from "@/lib/types";

type TavernTab = "taverna" | "mercador" | "todos";

const STAT_LABELS: Record<EffectStat, string> = {
    for: "FOR (Força)",
    des: "DES (Destreza)",
    con: "CON (Constituição)",
    int: "INT (Inteligência)",
    sab: "SAB (Sabedoria)",
    car: "CAR (Carisma)",
};

function formatPriceLabel(pricePp: number): string {
    const { po, pp } = splitCurrency(pricePp);
    const parts: string[] = [];
    if (po > 0) parts.push(`${po} PO`);
    if (pp > 0 || parts.length === 0) parts.push(`${pp} PP`);
    return parts.join(" · ");
}

function formatEffectSummary(effect?: ItemEffect | null): string | null {
    if (!effect) return null;
    const parts: string[] = [];
    if (typeof effect.heal_fixed === "number" && effect.heal_fixed > 0) {
        parts.push(`Cura +${effect.heal_fixed} PV`);
    }
    if (effect.stat && typeof effect.bonus === "number" && effect.bonus !== 0) {
        const sign = effect.bonus >= 0 ? "+" : "";
        parts.push(`${effect.stat.toUpperCase()} ${sign}${effect.bonus}`);
    }
    if (effect.status) {
        parts.push(effect.status);
    }
    if (typeof effect.duration_minutes === "number" && effect.duration_minutes > 0) {
        parts.push(`${effect.duration_minutes} min`);
    }
    return parts.length > 0 ? parts.join(" · ") : null;
}

function isMercadorCategory(category?: string | null): boolean {
    if (!category) return false;
    const norm = category
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
    return (
        norm.includes("bugiganga") ||
        norm.includes("pocao") ||
        norm.includes("pocoes") ||
        norm.includes("mercador") ||
        norm.includes("item") ||
        norm.includes("equipamento")
    );
}

function TavernaContent() {
    const { role, walletPp, refreshWallet } = useAuthContext();
    const isDm = role === "dm";

    const [activeTab, setActiveTab] = useState<TavernTab>("taverna");
    const [items, setItems] = useState<TavernMenuItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [buyingId, setBuyingId] = useState<string | null>(null);
    const [buyMessage, setBuyMessage] = useState<string | null>(null);

    // Estado do formulário da DM
    const [showDmForm, setShowDmForm] = useState(false);
    const [editingItemId, setEditingItemId] = useState<string | null>(null);
    const [itemName, setItemName] = useState("");
    const [itemDescription, setItemDescription] = useState("");
    const [itemCategory, setItemCategory] = useState("bebida");
    const [itemPricePp, setItemPricePp] = useState("10");
    const [itemWeightKg, setItemWeightKg] = useState("0.5");
    const [itemAvailable, setItemAvailable] = useState(true);

    // Campos opcionais de efeito
    const [effectStat, setEffectStat] = useState<EffectStat | "">("");
    const [effectBonus, setEffectBonus] = useState("");
    const [effectHealFixed, setEffectHealFixed] = useState("");
    const [effectStatus, setEffectStatus] = useState("");
    const [effectDuration, setEffectDuration] = useState("");
    const [savingItem, setSavingItem] = useState(false);
    const [dmFeedback, setDmFeedback] = useState<string | null>(null);

    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        if (params.get("aba") === "mercador") {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setActiveTab("mercador");
        }
    }, []);

    useEffect(() => {
        let isMounted = true;

        async function loadTavernData() {
            setLoading(true);
            setErrorMsg(null);

            const { data, error } = await supabase
                .from("tavern_menu")
                .select("*")
                .order("name", { ascending: true });

            if (!isMounted) return;

            if (error) {
                setErrorMsg(`Não foi possível carregar o cardápio: ${error.message}`);
                setItems([]);
            } else {
                setItems((data ?? []) as TavernMenuItem[]);
            }

            setLoading(false);
        }

        loadTavernData();
        return () => {
            isMounted = false;
        };
    }, []);

    const filteredItems = useMemo(() => {
        if (activeTab === "todos") return items;
        if (activeTab === "mercador") {
            return items.filter((item) => isMercadorCategory(item.category));
        }
        return items.filter((item) => !isMercadorCategory(item.category));
    }, [activeTab, items]);

    function resetDmForm() {
        setEditingItemId(null);
        setItemName("");
        setItemDescription("");
        setItemCategory("bebida");
        setItemPricePp("10");
        setItemWeightKg("0.5");
        setItemAvailable(true);
        setEffectStat("");
        setEffectBonus("");
        setEffectHealFixed("");
        setEffectStatus("");
        setEffectDuration("");
    }

    function startEditItem(item: TavernMenuItem) {
        setEditingItemId(item.id);
        setItemName(item.name ?? "");
        setItemDescription(item.description ?? "");
        setItemCategory(item.category ?? "bebida");
        setItemPricePp(String(item.price_pp ?? 0));
        setItemWeightKg(
            item.weight_kg !== undefined && item.weight_kg !== null
                ? String(item.weight_kg)
                : "0.5"
        );
        setItemAvailable(item.is_available !== false);

        const eff = item.effect;
        setEffectStat(eff?.stat ?? "");
        setEffectBonus(eff?.bonus !== undefined ? String(eff.bonus) : "");
        setEffectHealFixed(eff?.heal_fixed !== undefined ? String(eff.heal_fixed) : "");
        setEffectStatus(eff?.status ?? "");
        setEffectDuration(
            eff?.duration_minutes !== undefined ? String(eff.duration_minutes) : ""
        );
        setDmFeedback(null);
        setErrorMsg(null);
        setShowDmForm(true);
    }

    async function handleSaveItem(e: React.FormEvent) {
        e.preventDefault();
        if (!isDm) return;

        const trimmedName = itemName.trim();
        const parsedPrice = Math.max(0, Number.parseInt(itemPricePp, 10) || 0);
        const parsedWeight = Number.parseFloat(itemWeightKg.replace(",", "."));
        const finalWeightKg =
            !Number.isNaN(parsedWeight) && parsedWeight >= 0 ? parsedWeight : 0.5;

        if (!trimmedName) {
            setErrorMsg("Informe o nome do item.");
            return;
        }

        // Monta o objeto effect apenas se houver algum campo preenchido
        const builtEffect: ItemEffect = {};
        if (effectStat) builtEffect.stat = effectStat;
        if (effectBonus.trim() !== "") {
            const parsedBonus = Number.parseInt(effectBonus, 10);
            if (!Number.isNaN(parsedBonus)) builtEffect.bonus = parsedBonus;
        }
        if (effectHealFixed.trim() !== "") {
            const parsedHeal = Number.parseInt(effectHealFixed, 10);
            if (!Number.isNaN(parsedHeal) && parsedHeal > 0) {
                builtEffect.heal_fixed = parsedHeal;
            }
        }
        if (effectStatus.trim() !== "") {
            builtEffect.status = effectStatus.trim();
        }
        if (effectDuration.trim() !== "") {
            const parsedDur = Number.parseInt(effectDuration, 10);
            if (!Number.isNaN(parsedDur) && parsedDur > 0) {
                builtEffect.duration_minutes = parsedDur;
            }
        }

        const finalEffect = Object.keys(builtEffect).length > 0 ? builtEffect : null;

        setSavingItem(true);
        setErrorMsg(null);
        setDmFeedback(null);

        const payload = {
            name: trimmedName,
            description: itemDescription.trim() || null,
            category: itemCategory.trim() || null,
            price_pp: parsedPrice,
            weight_kg: finalWeightKg,
            is_available: itemAvailable,
            effect: finalEffect,
        };

        if (editingItemId) {
            const { data, error } = await supabase
                .from("tavern_menu")
                .update(payload)
                .eq("id", editingItemId)
                .select("*")
                .single();

            setSavingItem(false);

            if (error) {
                setErrorMsg(`Erro ao atualizar item: ${error.message}`);
                return;
            }

            const updated = data as TavernMenuItem;
            setItems((prev) =>
                prev
                    .map((it) => (it.id === editingItemId ? updated : it))
                    .sort((a, b) => a.name.localeCompare(b.name))
            );
            setDmFeedback(`Item "${updated.name}" atualizado no cardápio.`);
            resetDmForm();
            setShowDmForm(false);
        } else {
            const { data, error } = await supabase
                .from("tavern_menu")
                .insert(payload)
                .select("*")
                .single();

            setSavingItem(false);

            if (error) {
                setErrorMsg(`Erro ao criar item: ${error.message}`);
                return;
            }

            const created = data as TavernMenuItem;
            setItems((prev) =>
                [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
            );
            setDmFeedback(`Item "${created.name}" adicionado ao cardápio.`);
            resetDmForm();
            setShowDmForm(false);
        }
    }

    async function handleBuyItem(item: TavernMenuItem) {
        setBuyingId(item.id);
        setBuyMessage(null);
        setErrorMsg(null);

        const { error } = await supabase.rpc("buy_tavern_item", {
            p_item_id: item.id,
        });

        if (error) {
            setBuyingId(null);
            setErrorMsg(`Não foi possível comprar ${item.name}: ${error.message}`);
            return;
        }

        await refreshWallet();
        setBuyingId(null);
        setBuyMessage(`Você adquiriu "${item.name}"! Confira sua mochila no Portal.`);
    }

    const wallet = splitCurrency(walletPp ?? 0);

    return (
        <ArcanoBackground>
            <GameHud
                activeTavernTab={activeTab}
                onSelectTavernTab={(tab) => setActiveTab(tab)}
            />

            <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-10 space-y-6">
                <ArcanoCard className="p-5 sm:p-7 space-y-5">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="space-y-1">
                            <p className="text-xs font-bold uppercase tracking-widest text-taverna-lantern">
                                Estalagem & Comércio
                            </p>
                            <h1 className="font-display text-3xl sm:text-4xl font-bold text-taverna-linen">
                                {activeTab === "mercador"
                                    ? "Mercador Local"
                                    : "Taverna Âncora Torta"}
                            </h1>
                            <p className="text-sm sm:text-base text-taverna-sand">
                                {activeTab === "mercador"
                                    ? "Poções, bugigangas arcanas e suprimentos para a aventura."
                                    : "Bebidas, refeições quentes e descanso no porto."}
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                            {walletPp !== null && (
                                <div className="rounded-xl border border-arcano-gold/50 bg-arcano-obsidian/80 px-5 py-3 text-center sm:text-right shrink-0">
                                    <p className="text-xs uppercase tracking-widest text-arcano-muted">
                                        Sua Bolsa
                                    </p>
                                    <p className="font-display text-2xl font-bold text-arcano-gold">
                                        {wallet.po} PO{" "}
                                        <span className="text-lg text-taverna-linen">
                                            {wallet.pp} PP
                                        </span>
                                    </p>
                                </div>
                            )}

                            {isDm && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (showDmForm) {
                                            resetDmForm();
                                            setShowDmForm(false);
                                        } else {
                                            resetDmForm();
                                            setShowDmForm(true);
                                        }
                                    }}
                                    className="min-h-[44px] rounded-xl bg-arcano-purple hover:bg-arcano-violet px-4 py-2.5 text-sm font-bold text-arcano-cream transition-colors"
                                >
                                    {showDmForm ? "Fechar Formulário" : "+ Novo Item (DM)"}
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Filtros Taverna / Mercador Local / Todos */}
                    <div className="grid grid-cols-3 gap-2">
                        <button
                            type="button"
                            onClick={() => setActiveTab("taverna")}
                            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs sm:text-sm font-bold transition-colors ${
                                activeTab === "taverna"
                                    ? "bg-taverna-slate text-taverna-linen border border-taverna-lantern"
                                    : "border border-arcano-mystic/60 bg-arcano-obsidian text-arcano-muted hover:text-taverna-linen"
                            }`}
                        >
                            <Beer className="h-4 w-4 shrink-0 text-taverna-lantern" />
                            <span>Taverna</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setActiveTab("mercador")}
                            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs sm:text-sm font-bold transition-colors ${
                                activeTab === "mercador"
                                    ? "bg-arcano-purple text-arcano-cream shadow-lg shadow-arcano-mystic/40"
                                    : "border border-arcano-mystic/60 bg-arcano-obsidian text-arcano-muted hover:text-arcano-cream"
                            }`}
                        >
                            <Store className="h-4 w-4 shrink-0 text-arcano-gold" />
                            <span>Mercador</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setActiveTab("todos")}
                            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs sm:text-sm font-bold transition-colors ${
                                activeTab === "todos"
                                    ? "bg-taverna-slate text-taverna-seafoam border border-arcano-gold/60"
                                    : "border border-arcano-mystic/60 bg-arcano-obsidian text-arcano-muted hover:text-taverna-linen"
                            }`}
                        >
                            <Sparkles className="h-4 w-4 shrink-0" />
                            <span>Todos</span>
                        </button>
                    </div>
                </ArcanoCard>

                {/* FORMULÁRIO DA DM PARA CRIAR / EDITAR ITEM E EFEITO */}
                {isDm && showDmForm && (
                    <ArcanoCard className="p-5 sm:p-7 space-y-5">
                        <div className="space-y-1">
                            <span className="inline-block rounded-full border border-arcano-gold/40 bg-arcano-bark px-3 py-0.5 text-xs font-semibold uppercase tracking-wider text-arcano-lavender">
                                Escudo da Mestra
                            </span>
                            <h2 className="font-display text-2xl font-bold text-arcano-cream">
                                {editingItemId
                                    ? "Editar Item do Cardápio"
                                    : "Adicionar Item à Taverna / Mercador"}
                            </h2>
                        </div>

                        <form onSubmit={handleSaveItem} className="space-y-4">
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                                <div className="space-y-1.5">
                                    <label className="block text-sm font-medium text-arcano-parchment">
                                        Nome do Item
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={itemName}
                                        onChange={(e) => setItemName(e.target.value)}
                                        placeholder="Ex: Hidromel Anão, Poção de Cura..."
                                        className="w-full min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian/80 px-3.5 py-2.5 text-base text-arcano-cream focus:border-arcano-gold focus:outline-none"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <label className="block text-sm font-medium text-arcano-parchment">
                                        Categoria
                                    </label>
                                    <input
                                        type="text"
                                        list="tavern-categories"
                                        value={itemCategory}
                                        onChange={(e) => setItemCategory(e.target.value)}
                                        placeholder="bebida, comida, pocao, bugiganga"
                                        className="w-full min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian/80 px-3.5 py-2.5 text-base text-arcano-cream focus:border-arcano-gold focus:outline-none"
                                    />
                                    <datalist id="tavern-categories">
                                        <option value="bebida" />
                                        <option value="comida" />
                                        <option value="pocao" />
                                        <option value="bugiganga" />
                                        <option value="estalagem" />
                                    </datalist>
                                </div>

                                <div className="space-y-1.5">
                                    <label className="block text-sm font-medium text-arcano-parchment">
                                        Preço (em PP) — {formatPriceLabel(Number(itemPricePp) || 0)}
                                    </label>
                                    <input
                                        type="number"
                                        min={0}
                                        required
                                        value={itemPricePp}
                                        onChange={(e) => setItemPricePp(e.target.value)}
                                        className="w-full min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian/80 px-3.5 py-2.5 text-base text-arcano-cream focus:border-arcano-gold focus:outline-none"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                                <div className="space-y-1.5">
                                    <label className="block text-sm font-medium text-arcano-parchment">
                                        Peso (kg)
                                    </label>
                                    <input
                                        type="number"
                                        step="0.1"
                                        min={0}
                                        value={itemWeightKg}
                                        onChange={(e) => setItemWeightKg(e.target.value)}
                                        placeholder="0.5"
                                        className="w-full min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian/80 px-3.5 py-2.5 text-base text-arcano-cream focus:border-arcano-gold focus:outline-none"
                                    />
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label className="block text-sm font-medium text-arcano-parchment">
                                    Descrição (opcional)
                                </label>
                                <textarea
                                    rows={2}
                                    value={itemDescription}
                                    onChange={(e) => setItemDescription(e.target.value)}
                                    placeholder="Sabor, aparência ou detalhes..."
                                    className="w-full rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian/80 px-3.5 py-2.5 text-base text-arcano-cream focus:border-arcano-gold focus:outline-none"
                                />
                            </div>

                            {/* Efeito opcional */}
                            <div className="rounded-xl border border-arcano-gold/40 bg-arcano-obsidian/60 p-4 space-y-3">
                                <p className="text-xs font-bold uppercase tracking-widest text-arcano-gold">
                                    Efeito ao Consumir (opcional)
                                </p>

                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                    <div className="space-y-1">
                                        <label className="block text-xs text-arcano-muted">
                                            Atributo Afetado
                                        </label>
                                        <select
                                            value={effectStat}
                                            onChange={(e) =>
                                                setEffectStat(e.target.value as EffectStat | "")
                                            }
                                            className="w-full min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-void px-3 py-2 text-base text-arcano-cream focus:border-arcano-gold focus:outline-none"
                                        >
                                            <option value="">Nenhum</option>
                                            {(Object.keys(STAT_LABELS) as EffectStat[]).map(
                                                (st) => (
                                                    <option key={st} value={st}>
                                                        {STAT_LABELS[st]}
                                                    </option>
                                                )
                                            )}
                                        </select>
                                    </div>

                                    <div className="space-y-1">
                                        <label className="block text-xs text-arcano-muted">
                                            Bônus no Atributo (+1, +2, -1)
                                        </label>
                                        <input
                                            type="number"
                                            value={effectBonus}
                                            onChange={(e) => setEffectBonus(e.target.value)}
                                            placeholder="Ex: 2"
                                            className="w-full min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-void px-3 py-2 text-base text-arcano-cream focus:border-arcano-gold focus:outline-none"
                                        />
                                    </div>

                                    <div className="space-y-1">
                                        <label className="block text-xs text-arcano-muted">
                                            Cura Fixa (PV)
                                        </label>
                                        <input
                                            type="number"
                                            min={0}
                                            value={effectHealFixed}
                                            onChange={(e) => setEffectHealFixed(e.target.value)}
                                            placeholder="Ex: 8"
                                            className="w-full min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-void px-3 py-2 text-base text-arcano-cream focus:border-arcano-gold focus:outline-none"
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <div className="space-y-1">
                                        <label className="block text-xs text-arcano-muted">
                                            Status Livre
                                        </label>
                                        <input
                                            type="text"
                                            value={effectStatus}
                                            onChange={(e) => setEffectStatus(e.target.value)}
                                            placeholder="Ex: Levemente Bêbado, Inspirado..."
                                            className="w-full min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-void px-3 py-2 text-base text-arcano-cream focus:border-arcano-gold focus:outline-none"
                                        />
                                    </div>

                                    <div className="space-y-1">
                                        <label className="block text-xs text-arcano-muted">
                                            Duração (minutos)
                                        </label>
                                        <input
                                            type="number"
                                            min={1}
                                            value={effectDuration}
                                            onChange={(e) => setEffectDuration(e.target.value)}
                                            placeholder="Ex: 60"
                                            className="w-full min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-void px-3 py-2 text-base text-arcano-cream focus:border-arcano-gold focus:outline-none"
                                        />
                                    </div>
                                </div>
                            </div>

                            <label className="flex min-h-[44px] items-center gap-3 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={itemAvailable}
                                    onChange={(e) => setItemAvailable(e.target.checked)}
                                    className="h-5 w-5 accent-arcano-purple rounded"
                                />
                                <span className="text-sm sm:text-base text-arcano-parchment">
                                    Disponível para compra
                                </span>
                            </label>

                            <div className="flex flex-col sm:flex-row sm:justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        resetDmForm();
                                        setShowDmForm(false);
                                    }}
                                    className="min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian px-5 py-2.5 text-sm font-semibold text-arcano-muted hover:text-arcano-cream"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={savingItem}
                                    className="min-h-[44px] rounded-xl bg-arcano-purple hover:bg-arcano-violet px-6 py-2.5 text-sm font-bold text-arcano-cream disabled:opacity-50"
                                >
                                    {savingItem
                                        ? "Salvando..."
                                        : editingItemId
                                          ? "Atualizar Item"
                                          : "Criar Item"}
                                </button>
                            </div>
                        </form>
                    </ArcanoCard>
                )}

                {dmFeedback && (
                    <ArcanoCard className="p-4 border-arcano-gold/60">
                        <p className="text-sm sm:text-base font-semibold text-arcano-lavender">
                            {dmFeedback}
                        </p>
                    </ArcanoCard>
                )}

                {buyMessage && (
                    <ArcanoCard className="p-4 border-arcano-gold/70 animate-arcano-feedback">
                        <p className="text-sm sm:text-base font-semibold text-taverna-seafoam">
                            {buyMessage}
                        </p>
                    </ArcanoCard>
                )}

                {errorMsg && (
                    <ArcanoCard className="p-4 border-arcano-violet/60">
                        <p className="text-sm sm:text-base text-arcano-cream">{errorMsg}</p>
                    </ArcanoCard>
                )}

                {loading && (
                    <ArcanoCard className="p-8 text-center space-y-3">
                        <div className="mx-auto h-8 w-8 rounded-full border-2 border-arcano-mystic border-t-arcano-gold animate-spin" />
                        <p className="text-base text-arcano-muted">Consultando o estoque...</p>
                    </ArcanoCard>
                )}

                {!loading && filteredItems.length === 0 && !errorMsg && (
                    <ArcanoCard className="p-8 text-center space-y-2">
                        <h2 className="font-display text-2xl font-bold text-taverna-linen">
                            {activeTab === "mercador"
                                ? "Nenhuma bugiganga ou poção disponível"
                                : "Cardápio vazio no momento"}
                        </h2>
                        <p className="text-base text-taverna-sand">
                            {activeTab === "mercador"
                                ? "Experimente alternar para a aba Todos ou Taverna."
                                : "O taverneiro ainda está preparando os suprimentos de hoje."}
                        </p>
                    </ArcanoCard>
                )}

                {!loading && filteredItems.length > 0 && (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        {filteredItems.map((item) => {
                            const canAfford =
                                walletPp === null ? true : walletPp >= item.price_pp;
                            const available = item.is_available !== false;
                            const effectLabel = formatEffectSummary(item.effect);

                            return (
                                <ArcanoCard
                                    key={item.id}
                                    className="p-5 sm:p-6 flex flex-col justify-between gap-4"
                                >
                                    <div className="space-y-2.5">
                                        <div className="flex items-start justify-between gap-3">
                                            <div>
                                                {item.category && (
                                                    <span className="text-xs font-bold uppercase tracking-widest text-taverna-lantern">
                                                        {item.category}
                                                    </span>
                                                )}
                                                <h2 className="font-display text-2xl font-bold text-taverna-linen">
                                                    {item.name}
                                                </h2>
                                            </div>
                                            <span className="shrink-0 rounded-full border border-arcano-gold/50 bg-arcano-obsidian px-3 py-1 text-sm font-bold text-arcano-gold">
                                                {formatPriceLabel(item.price_pp)}
                                            </span>
                                        </div>

                                        {item.description && (
                                            <p className="text-sm sm:text-base text-taverna-sand leading-relaxed">
                                                {item.description}
                                            </p>
                                        )}

                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="inline-block rounded-lg border border-arcano-mystic/50 bg-arcano-obsidian/70 px-2.5 py-1 text-xs font-semibold text-taverna-sand">
                                                Peso:{" "}
                                                {(item.weight_kg ?? 0.5).toLocaleString("pt-BR", {
                                                    maximumFractionDigits: 2,
                                                })}{" "}
                                                kg
                                            </span>
                                            {effectLabel && (
                                                <p className="inline-block rounded-lg border border-arcano-gold/40 bg-arcano-bark/60 px-2.5 py-1 text-xs font-semibold text-arcano-lavender">
                                                    Efeito: {effectLabel}
                                                </p>
                                            )}
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            disabled={
                                                !available || !canAfford || buyingId === item.id
                                            }
                                            onClick={() => handleBuyItem(item)}
                                            className="min-h-[44px] flex-1 rounded-xl bg-arcano-purple hover:bg-arcano-violet hover:shadow-[0_0_20px_rgba(147,51,234,0.45)] px-5 py-2.5 text-sm font-bold text-arcano-cream transition-all disabled:opacity-45 disabled:cursor-not-allowed"
                                        >
                                            {buyingId === item.id
                                                ? "Comprando..."
                                                : !available
                                                  ? "Indisponível"
                                                  : !canAfford
                                                    ? "Saldo insuficiente"
                                                    : "Comprar item"}
                                        </button>

                                        {isDm && (
                                            <button
                                                type="button"
                                                onClick={() => startEditItem(item)}
                                                aria-label={`Editar ${item.name}`}
                                                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian px-3 py-2 text-arcano-parchment hover:border-arcano-gold/60 hover:text-arcano-cream transition-colors"
                                            >
                                                <Pencil className="h-4 w-4" />
                                            </button>
                                        )}
                                    </div>
                                </ArcanoCard>
                            );
                        })}
                    </div>
                )}
            </main>
        </ArcanoBackground>
    );
}

export default function TavernaPage() {
    return (
        <AuthGuard>
            <TavernaContent />
        </AuthGuard>
    );
}
