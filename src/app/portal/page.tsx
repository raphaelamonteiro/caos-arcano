"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
    AlertTriangle,
    Backpack,
    Clock,
    Coins,
    Eraser,
    Flame,
    Plus,
    Scale,
    Sparkles,
} from "lucide-react";
import AuthGuard, { useAuthContext } from "@/components/AuthGuard";
import GameHud from "@/components/GameHud";
import { ArcanoBackground, ArcanoCard } from "@/components/ArcanoFrame";
import AvatarCropModal from "@/components/AvatarCropModal";
import PartyPublicPanel from "@/components/PartyPublicPanel";
import DmCharactersPanel from "@/components/dm/DmCharactersPanel";
import DmHandoutsPanel from "@/components/dm/DmHandoutsPanel";
import DmNpcsPanel from "@/components/dm/DmNpcsPanel";
import DmSessionsPanel from "@/components/dm/DmSessionsPanel";
import { supabase } from "@/lib/supabase";
import { calcModifier, formatModifier, splitCurrency } from "@/lib/dnd";
import {
    DND_ATTRIBUTES,
    STANDARD_ARRAY,
    getCharacterStat,
    type ActiveEffect,
    type CharacterRecord,
    type CharacterStats,
    type EffectStat,
    type InventoryItem,
    type ItemEffect,
} from "@/lib/types";

type PlayerTab = "ficha" | "grupo";
type DmTab = "characters" | "grupo" | "npcs" | "handouts" | "sessions";
type StatsEditMode = "standard" | "free";
type EditableStats = Record<EffectStat, number | null>;

const EMPTY_STATS: EditableStats = {
    for: null,
    des: null,
    con: null,
    int: null,
    sab: null,
    car: null,
};

function hasConsumableEffect(effect?: ItemEffect | null): boolean {
    if (!effect) return false;
    return Boolean(
        (typeof effect.heal_fixed === "number" && effect.heal_fixed > 0) ||
            (effect.stat && typeof effect.bonus === "number" && effect.bonus !== 0) ||
            effect.status
    );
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

function formatSignedNumber(value: number): string {
    return value >= 0 ? `+${value}` : `${value}`;
}

function formatPpSummary(totalPp: number): string {
    const { po, pp } = splitCurrency(Math.max(0, totalPp));
    const parts: string[] = [];
    if (po > 0) parts.push(`${po} PO`);
    if (pp > 0 || parts.length === 0) parts.push(`${pp} PP`);
    return parts.join(" · ");
}

function getDefaultSellValuePp(item: InventoryItem): number {
    if (typeof item.sell_value_pp === "number" && item.sell_value_pp > 0) {
        return item.sell_value_pp;
    }
    if (typeof item.price_pp === "number" && item.price_pp > 0) {
        return Math.floor(item.price_pp / 2);
    }
    return 0;
}

function buildActiveEffectEntry(
    itemName: string,
    eff: ItemEffect,
    currentTime: number,
    existingCount: number
): ActiveEffect {
    const durationMinutes =
        eff.duration_minutes && eff.duration_minutes > 0 ? eff.duration_minutes : 60;
    return {
        id: `${currentTime}-${existingCount}`,
        source_name: itemName,
        stat: eff.stat,
        bonus: eff.bonus,
        status: eff.status,
        expires_at: new Date(currentTime + durationMinutes * 60_000).toISOString(),
    };
}

function getCurrentEpochMs(): number {
    return Date.now();
}

function extractCharacterStats(char: CharacterRecord): EditableStats {
    return {
        for: getCharacterStat(char, "for", "str"),
        des: getCharacterStat(char, "des", "dex"),
        con: getCharacterStat(char, "con", "con"),
        int: getCharacterStat(char, "int", "int"),
        sab: getCharacterStat(char, "sab", "wis"),
        car: getCharacterStat(char, "car", "cha"),
    };
}

function PlayerPortalView({
    activeTab,
    onChangeTab,
}: {
    activeTab: PlayerTab;
    onChangeTab: (tab: PlayerTab) => void;
}) {
    const { user, profileError, refreshWallet } = useAuthContext();

    const [character, setCharacter] = useState<CharacterRecord | null>(null);
    const [loadingChar, setLoadingChar] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);

    const [isEditing, setIsEditing] = useState(false);
    const [nameInput, setNameInput] = useState("");
    const [raceInput, setRaceInput] = useState("");
    const [classInput, setClassInput] = useState("");
    const [publicBioInput, setPublicBioInput] = useState("");

    // Avatar crop & upload
    const [cropFile, setCropFile] = useState<File | null>(null);
    const [uploadingAvatar, setUploadingAvatar] = useState(false);
    const [cropError, setCropError] = useState<string | null>(null);

    const [statsEditMode, setStatsEditMode] = useState<StatsEditMode>("standard");
    const [statsInput, setStatsInput] = useState<EditableStats>(EMPTY_STATS);

    const [saving, setSaving] = useState(false);
    const [saveMessage, setSaveMessage] = useState<string | null>(null);
    const [saveError, setSaveError] = useState<string | null>(null);

    // Mochila: consumir, adicionar item próprio e vender
    const [consumingIndex, setConsumingIndex] = useState<number | null>(null);
    const [inventoryFeedback, setInventoryFeedback] = useState<string | null>(null);
    const [inventoryError, setInventoryError] = useState<string | null>(null);

    const [showAddItemForm, setShowAddItemForm] = useState(false);
    const [newItemName, setNewItemName] = useState("");
    const [newItemCategory, setNewItemCategory] = useState("equipamento");
    const [newItemWeight, setNewItemWeight] = useState("0.5");
    const [newItemDesc, setNewItemDesc] = useState("");
    const [newItemPo, setNewItemPo] = useState("");
    const [newItemPp, setNewItemPp] = useState("");
    const [addingItem, setAddingItem] = useState(false);

    const [sellingIndex, setSellingIndex] = useState<number | null>(null);
    const [sellPpInput, setSellPpInput] = useState("0");
    const [sellingBusy, setSellingBusy] = useState(false);

    const [nowMs, setNowMs] = useState(() => Date.now());

    useEffect(() => {
        const timer = setInterval(() => setNowMs(Date.now()), 30000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        let isMounted = true;

        async function fetchCharacter() {
            setLoadingChar(true);
            setLoadError(null);

            const { data, error } = await supabase
                .from("characters")
                .select("*")
                .eq("owner_id", user.id)
                .maybeSingle();

            if (!isMounted) return;

            if (error) {
                setLoadError(`Não foi possível carregar sua ficha: ${error.message}`);
                setCharacter(null);
            } else if (data) {
                const char = data as CharacterRecord;
                setCharacter(char);
                setNameInput(char.name ?? "");
                setRaceInput(char.race ?? "");
                setClassInput(char.class_subclass ?? "");
                setPublicBioInput(char.public_bio ?? "");
                setStatsInput(extractCharacterStats(char));
            } else {
                setCharacter(null);
            }

            setLoadingChar(false);
        }

        fetchCharacter();
        return () => {
            isMounted = false;
        };
    }, [user.id]);

    const activeEffects = (
        Array.isArray(character?.active_effects) ? character.active_effects : []
    ).filter((eff) => {
        if (!eff?.expires_at) return false;
        return new Date(eff.expires_at).getTime() > nowMs;
    });

    const inventoryList: InventoryItem[] = Array.isArray(character?.inventory)
        ? character.inventory
        : [];

    async function handleConfirmAvatarCrop(croppedFile: File) {
        if (!character) return;

        setUploadingAvatar(true);
        setCropError(null);

        const filePath = `${character.id}-${Date.now()}.jpg`;
        const { error: uploadError } = await supabase.storage
            .from("avatars")
            .upload(filePath, croppedFile, { upsert: false, contentType: "image/jpeg" });

        if (uploadError) {
            setUploadingAvatar(false);
            setCropError(`Erro no upload (bucket avatars): ${uploadError.message}`);
            return;
        }

        const {
            data: { publicUrl },
        } = supabase.storage.from("avatars").getPublicUrl(filePath);

        const { data, error: updateError } = await supabase
            .from("characters")
            .update({ avatar_url: publicUrl })
            .eq("id", character.id)
            .eq("owner_id", user.id)
            .select("*")
            .single();

        setUploadingAvatar(false);

        if (updateError) {
            setCropError(`Avatar enviado, mas erro ao salvar: ${updateError.message}`);
            return;
        }

        setCharacter(data as CharacterRecord);
        setCropFile(null);
        setSaveMessage("Avatar atualizado com sucesso.");
    }

    async function handleSaveIdentity(e: React.FormEvent) {
        e.preventDefault();
        if (!character) return;

        const trimmedName = nameInput.trim();
        const trimmedRace = raceInput.trim();
        const trimmedClass = classInput.trim();

        if (!trimmedName || !trimmedRace || !trimmedClass) {
            setSaveError("Nome, raça e classe não podem ficar em branco.");
            return;
        }

        const missingStat = (Object.keys(statsInput) as EffectStat[]).find(
            (key) => statsInput[key] === null || Number.isNaN(statsInput[key])
        );
        if (missingStat) {
            setSaveError("Distribua todos os 6 atributos antes de salvar a ficha.");
            return;
        }

        const finalStats: CharacterStats = {
            for: statsInput.for as number,
            des: statsInput.des as number,
            con: statsInput.con as number,
            int: statsInput.int as number,
            sab: statsInput.sab as number,
            car: statsInput.car as number,
        };

        setSaving(true);
        setSaveError(null);
        setSaveMessage(null);

        const { data, error } = await supabase
            .from("characters")
            .update({
                name: trimmedName,
                race: trimmedRace,
                class_subclass: trimmedClass,
                public_bio: publicBioInput.trim() || null,
                stats: finalStats,
            })
            .eq("id", character.id)
            .eq("owner_id", user.id)
            .select("*")
            .single();

        setSaving(false);

        if (error) {
            setSaveError(`Erro ao salvar alterações: ${error.message}`);
            return;
        }

        const updated = data as CharacterRecord;
        setCharacter(updated);
        setStatsInput(extractCharacterStats(updated));
        setIsEditing(false);
        setSaveMessage("Ficha atualizada com sucesso.");
        await refreshWallet();
    }

    async function handleConsumeItem(item: InventoryItem, index: number) {
        if (!character || !item.effect) return;

        setConsumingIndex(index);
        setInventoryFeedback(null);
        setInventoryError(null);

        const eff = item.effect;
        const currentTime = getCurrentEpochMs();
        setNowMs(currentTime);

        let nextHp = character.hp_current ?? 0;
        if (typeof eff.heal_fixed === "number" && eff.heal_fixed > 0) {
            nextHp = Math.min(character.hp_max, nextHp + eff.heal_fixed);
        }

        const validExistingEffects = (
            Array.isArray(character.active_effects) ? character.active_effects : []
        ).filter(
            (active) =>
                active?.expires_at && new Date(active.expires_at).getTime() > currentTime
        );

        const hasTimedStat = Boolean(
            eff.stat && typeof eff.bonus === "number" && eff.bonus !== 0
        );
        const hasTimedStatus = Boolean(eff.status && (eff.duration_minutes ?? 0) > 0);

        const nextEffects: ActiveEffect[] = [...validExistingEffects];
        if (hasTimedStat || hasTimedStatus || (eff.status && !eff.heal_fixed)) {
            nextEffects.push(
                buildActiveEffectEntry(item.name, eff, currentTime, nextEffects.length)
            );
        }

        const nextInventory: InventoryItem[] = [];
        inventoryList.forEach((entry, idx) => {
            if (idx !== index) {
                nextInventory.push(entry);
            } else if (entry.quantity && entry.quantity > 1) {
                nextInventory.push({ ...entry, quantity: entry.quantity - 1 });
            }
        });

        const { data, error } = await supabase
            .from("characters")
            .update({
                hp_current: nextHp,
                active_effects: nextEffects,
                inventory: nextInventory,
            })
            .eq("id", character.id)
            .eq("owner_id", user.id)
            .select("*")
            .single();

        setConsumingIndex(null);

        if (error) {
            setInventoryError(`Não foi possível consumir ${item.name}: ${error.message}`);
            return;
        }

        setCharacter(data as CharacterRecord);
        setInventoryFeedback(`Você consumiu "${item.name}".`);
    }

    async function handleAddCustomItem(e: React.FormEvent) {
        e.preventDefault();
        if (!character) return;

        const trimmedName = newItemName.trim();
        if (!trimmedName) {
            setInventoryError("Informe o nome do item.");
            return;
        }

        const parsedWeight = Number.parseFloat(newItemWeight.replace(",", "."));
        const weightKg = !Number.isNaN(parsedWeight) && parsedWeight >= 0 ? parsedWeight : 0.5;

        const poVal = Math.max(0, Number.parseInt(newItemPo, 10) || 0);
        const ppVal = Math.max(0, Number.parseInt(newItemPp, 10) || 0);
        const sellValuePp = poVal * 10 + ppVal;

        const newItem: InventoryItem = {
            id: `custom-${getCurrentEpochMs()}`,
            name: trimmedName,
            category: newItemCategory,
            weight_kg: weightKg,
            description: newItemDesc.trim() || null,
            sell_value_pp: sellValuePp > 0 ? sellValuePp : null,
            quantity: 1,
        };

        setAddingItem(true);
        setInventoryError(null);
        setInventoryFeedback(null);

        const nextInventory = [...inventoryList, newItem];

        const { data, error } = await supabase
            .from("characters")
            .update({ inventory: nextInventory })
            .eq("id", character.id)
            .eq("owner_id", user.id)
            .select("*")
            .single();

        setAddingItem(false);

        if (error) {
            setInventoryError(`Erro ao adicionar item à mochila: ${error.message}`);
            return;
        }

        setCharacter(data as CharacterRecord);
        setNewItemName("");
        setNewItemCategory("equipamento");
        setNewItemWeight("0.5");
        setNewItemDesc("");
        setNewItemPo("");
        setNewItemPp("");
        setShowAddItemForm(false);
        setInventoryFeedback(`"${trimmedName}" guardado na mochila.`);
    }

    async function handleConfirmSell(index: number, item: InventoryItem) {
        if (!character) return;

        const saleValuePp = Math.max(0, Number.parseInt(sellPpInput, 10) || 0);

        setSellingBusy(true);
        setInventoryError(null);
        setInventoryFeedback(null);

        const nextInventory: InventoryItem[] = [];
        inventoryList.forEach((entry, idx) => {
            if (idx !== index) {
                nextInventory.push(entry);
            } else if (entry.quantity && entry.quantity > 1) {
                nextInventory.push({ ...entry, quantity: entry.quantity - 1 });
            }
        });

        const nextWalletPp = (character.wallet_pp ?? 0) + saleValuePp;

        const { data, error } = await supabase
            .from("characters")
            .update({
                inventory: nextInventory,
                wallet_pp: nextWalletPp,
            })
            .eq("id", character.id)
            .eq("owner_id", user.id)
            .select("*")
            .single();

        setSellingBusy(false);

        if (error) {
            setInventoryError(`Erro ao vender item: ${error.message}`);
            return;
        }

        setCharacter(data as CharacterRecord);
        setSellingIndex(null);
        await refreshWallet();
        setInventoryFeedback(
            saleValuePp > 0
                ? `"${item.name}" vendido por ${formatPpSummary(saleValuePp)}!`
                : `"${item.name}" removido da mochila.`
        );
    }

    function handleCancelEdit() {
        if (character) {
            setNameInput(character.name ?? "");
            setRaceInput(character.race ?? "");
            setClassInput(character.class_subclass ?? "");
            setPublicBioInput(character.public_bio ?? "");
            setStatsInput(extractCharacterStats(character));
        }
        setSaveError(null);
        setIsEditing(false);
    }

    const wallet = splitCurrency(character?.wallet_pp ?? 0);
    const hpCurrent = character?.hp_current ?? 0;
    const hpMax = Math.max(character?.hp_max ?? 1, 1);
    const hpPercent = Math.min(100, Math.max(0, Math.round((hpCurrent / hpMax) * 100)));

    // Capacidade de carga (D&D 5e: FOR × 7,5 kg)
    const forScore = getCharacterStat(character, "for", "str");
    const carryCapacityKg = Math.max(forScore * 7.5, 7.5);
    const totalWeightKg = inventoryList.reduce((sum, item) => {
        const unitWeight = typeof item.weight_kg === "number" ? item.weight_kg : 0.5;
        const qty = item.quantity && item.quantity > 0 ? item.quantity : 1;
        return sum + unitWeight * qty;
    }, 0);
    const weightPercent = Math.min(
        100,
        Math.round((totalWeightKg / carryCapacityKg) * 100)
    );
    const isOverencumbered = totalWeightKg > carryCapacityKg;

    return (
        <div className="space-y-6">
            {profileError && (
                <ArcanoCard className="p-4 border-arcano-gold/60">
                    <p className="text-xs font-bold uppercase tracking-wider text-arcano-gold mb-1">
                        Aviso de Perfil (Debug)
                    </p>
                    <p className="text-sm text-arcano-parchment">{profileError}</p>
                </ArcanoCard>
            )}

            {/* Alternância rápida Ficha / Grupo */}
            <div className="grid grid-cols-2 gap-2">
                <button
                    type="button"
                    onClick={() => onChangeTab("ficha")}
                    className={`min-h-[44px] rounded-xl px-4 py-2 text-sm sm:text-base font-bold transition-all ${
                        activeTab === "ficha"
                            ? "bg-arcano-purple text-arcano-cream shadow-lg shadow-arcano-mystic/40"
                            : "border border-arcano-mystic/60 bg-arcano-void/90 text-arcano-muted hover:text-arcano-cream"
                    }`}
                >
                    Minha Ficha
                </button>
                <button
                    type="button"
                    onClick={() => onChangeTab("grupo")}
                    className={`min-h-[44px] rounded-xl px-4 py-2 text-sm sm:text-base font-bold transition-all ${
                        activeTab === "grupo"
                            ? "bg-arcano-purple text-arcano-cream shadow-lg shadow-arcano-mystic/40"
                            : "border border-arcano-mystic/60 bg-arcano-void/90 text-arcano-muted hover:text-arcano-cream"
                    }`}
                >
                    Grupo
                </button>
            </div>

            {activeTab === "grupo" ? (
                <PartyPublicPanel />
            ) : (
                <>
                    {loadingChar && (
                        <ArcanoCard className="p-8 text-center space-y-3">
                            <div className="mx-auto h-8 w-8 rounded-full border-2 border-arcano-mystic border-t-arcano-gold animate-spin" />
                            <p className="text-base text-arcano-muted">Carregando sua ficha...</p>
                        </ArcanoCard>
                    )}

                    {!loadingChar && loadError && (
                        <ArcanoCard className="p-6 text-center space-y-2">
                            <p className="text-base font-semibold text-arcano-lavender">
                                {loadError}
                            </p>
                        </ArcanoCard>
                    )}

                    {!loadingChar && !loadError && !character && (
                        <ArcanoCard className="p-6 sm:p-8 text-center space-y-4">
                            <h2 className="font-display text-2xl font-bold text-arcano-cream">
                                Nenhum personagem encontrado
                            </h2>
                            <p className="text-base text-arcano-muted max-w-md mx-auto">
                                Ainda não há uma ficha vinculada ao seu usuário. Fale com a Mestra
                                para liberar seu personagem.
                            </p>
                            <div className="pt-2 flex flex-wrap justify-center gap-3">
                                <Link
                                    href="/taverna"
                                    className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian px-5 py-2.5 text-sm font-semibold text-arcano-parchment hover:border-arcano-gold/60"
                                >
                                    Visitar Taverna
                                </Link>
                                <Link
                                    href="/sessoes"
                                    className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-arcano-purple hover:bg-arcano-violet px-5 py-2.5 text-sm font-bold text-arcano-cream"
                                >
                                    Diário de Sessões
                                </Link>
                            </div>
                        </ArcanoCard>
                    )}

                    {!loadingChar && character && (
                        <div className="space-y-6">
                            {/* CARTÃO PRINCIPAL: AVATAR + IDENTIDADE */}
                            <ArcanoCard className="p-5 sm:p-7">
                                <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
                                    <div className="mx-auto sm:mx-0 shrink-0">
                                        {character.avatar_url ? (
                                            // eslint-disable-next-line @next/next/no-img-element
                                            <img
                                                src={character.avatar_url}
                                                alt={`Retrato de ${character.name}`}
                                                className="h-28 w-28 sm:h-32 sm:w-32 rounded-2xl object-cover border-2 border-arcano-gold/60 shadow-lg shadow-arcano-mystic/40"
                                            />
                                        ) : (
                                            <div
                                                aria-label="Avatar do personagem"
                                                className="flex h-28 w-28 sm:h-32 sm:w-32 items-center justify-center rounded-2xl border-2 border-arcano-mystic/60 bg-gradient-to-br from-arcano-bark to-arcano-obsidian shadow-inner"
                                            >
                                                <span className="font-display text-4xl font-bold text-arcano-lavender">
                                                    {character.name?.charAt(0)?.toUpperCase() || "?"}
                                                </span>
                                            </div>
                                        )}
                                    </div>

                                    <div className="flex-1 space-y-4">
                                        {!isEditing ? (
                                            <div className="space-y-3 text-center sm:text-left">
                                                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                                                    <div>
                                                        <h2 className="font-display text-3xl sm:text-4xl font-bold text-arcano-cream tracking-tight">
                                                            {character.name}
                                                        </h2>
                                                        <p className="mt-1 text-lg text-arcano-lavender">
                                                            {character.race} ·{" "}
                                                            {character.class_subclass}
                                                            {character.level
                                                                ? ` · Nível ${character.level}`
                                                                : ""}
                                                        </p>
                                                    </div>

                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setSaveMessage(null);
                                                            setSaveError(null);
                                                            setIsEditing(true);
                                                        }}
                                                        className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian px-4 py-2 text-sm font-semibold text-arcano-parchment hover:border-arcano-gold/60 hover:text-arcano-cream transition-colors"
                                                    >
                                                        Editar ficha & atributos
                                                    </button>
                                                </div>

                                                {character.public_bio && (
                                                    <p className="whitespace-pre-line text-sm sm:text-base text-arcano-muted leading-relaxed">
                                                        {character.public_bio}
                                                    </p>
                                                )}

                                                {saveMessage && (
                                                    <p className="animate-arcano-feedback rounded-xl border border-arcano-gold/60 bg-arcano-bark/60 px-4 py-2.5 text-sm text-arcano-lavender">
                                                        {saveMessage}
                                                    </p>
                                                )}
                                            </div>
                                        ) : (
                                            <form onSubmit={handleSaveIdentity} className="space-y-5">
                                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                                                    <div className="space-y-1.5">
                                                        <label
                                                            htmlFor="char-name"
                                                            className="block text-sm font-medium text-arcano-parchment"
                                                        >
                                                            Nome
                                                        </label>
                                                        <input
                                                            id="char-name"
                                                            type="text"
                                                            required
                                                            value={nameInput}
                                                            onChange={(e) =>
                                                                setNameInput(e.target.value)
                                                            }
                                                            className="w-full min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian/80 px-3.5 py-2.5 text-base text-arcano-cream focus:border-arcano-gold focus:outline-none"
                                                        />
                                                    </div>

                                                    <div className="space-y-1.5">
                                                        <label
                                                            htmlFor="char-race"
                                                            className="block text-sm font-medium text-arcano-parchment"
                                                        >
                                                            Raça
                                                        </label>
                                                        <input
                                                            id="char-race"
                                                            type="text"
                                                            required
                                                            value={raceInput}
                                                            onChange={(e) =>
                                                                setRaceInput(e.target.value)
                                                            }
                                                            className="w-full min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian/80 px-3.5 py-2.5 text-base text-arcano-cream focus:border-arcano-gold focus:outline-none"
                                                        />
                                                    </div>

                                                    <div className="space-y-1.5">
                                                        <label
                                                            htmlFor="char-class"
                                                            className="block text-sm font-medium text-arcano-parchment"
                                                        >
                                                            Classe / Subclasse
                                                        </label>
                                                        <input
                                                            id="char-class"
                                                            type="text"
                                                            required
                                                            value={classInput}
                                                            onChange={(e) =>
                                                                setClassInput(e.target.value)
                                                            }
                                                            className="w-full min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian/80 px-3.5 py-2.5 text-base text-arcano-cream focus:border-arcano-gold focus:outline-none"
                                                        />
                                                    </div>
                                                </div>

                                                {/* Upload de avatar com recorte 1:1 */}
                                                <div className="space-y-1.5">
                                                    <label
                                                        htmlFor="char-avatar"
                                                        className="block text-sm font-medium text-arcano-parchment"
                                                    >
                                                        Foto / Avatar do Personagem (recorte 1:1)
                                                    </label>
                                                    <input
                                                        id="char-avatar"
                                                        type="file"
                                                        accept="image/*"
                                                        onChange={(e) => {
                                                            const file =
                                                                e.target.files?.[0] ?? null;
                                                            e.target.value = "";
                                                            if (file) {
                                                                setCropError(null);
                                                                setCropFile(file);
                                                            }
                                                        }}
                                                        className="w-full min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian/80 px-3 py-2 text-base text-arcano-parchment file:mr-3 file:rounded-lg file:border-0 file:bg-arcano-purple file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-arcano-cream"
                                                    />
                                                </div>

                                                <div className="space-y-1.5">
                                                    <label
                                                        htmlFor="char-public-bio"
                                                        className="block text-sm font-medium text-arcano-parchment"
                                                    >
                                                        Biografia Pública (visível ao grupo)
                                                    </label>
                                                    <textarea
                                                        id="char-public-bio"
                                                        rows={3}
                                                        value={publicBioInput}
                                                        onChange={(e) =>
                                                            setPublicBioInput(e.target.value)
                                                        }
                                                        placeholder="Aparência, história conhecida pelo grupo..."
                                                        className="w-full rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian/80 px-3.5 py-2.5 text-base text-arcano-cream placeholder:text-arcano-muted/60 focus:border-arcano-gold focus:outline-none"
                                                    />
                                                </div>

                                                {/* Distribuição dos 6 atributos */}
                                                <div className="rounded-xl border border-arcano-gold/40 bg-arcano-obsidian/60 p-4 space-y-4">
                                                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                                        <p className="text-xs font-bold uppercase tracking-widest text-arcano-gold">
                                                            Distribuição de Atributos
                                                        </p>
                                                        <div className="flex flex-wrap gap-2">
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    setStatsEditMode("standard")
                                                                }
                                                                className={`min-h-[44px] rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                                                                    statsEditMode === "standard"
                                                                        ? "bg-arcano-purple text-arcano-cream"
                                                                        : "border border-arcano-mystic/60 bg-arcano-void text-arcano-muted hover:text-arcano-cream"
                                                                }`}
                                                            >
                                                                Conjunto Padrão (15..8)
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    setStatsEditMode("free")
                                                                }
                                                                className={`min-h-[44px] rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                                                                    statsEditMode === "free"
                                                                        ? "bg-arcano-purple text-arcano-cream"
                                                                        : "border border-arcano-mystic/60 bg-arcano-void text-arcano-muted hover:text-arcano-cream"
                                                                }`}
                                                            >
                                                                Edição Livre
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    setStatsInput(EMPTY_STATS)
                                                                }
                                                                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-arcano-mystic/60 bg-arcano-void px-3 py-1.5 text-xs font-semibold text-arcano-lavender hover:border-arcano-gold/60 hover:text-arcano-cream"
                                                            >
                                                                <Eraser className="h-3.5 w-3.5" />
                                                                Limpar atributos
                                                            </button>
                                                        </div>
                                                    </div>

                                                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                                                        {DND_ATTRIBUTES.map((attr) => {
                                                            const score =
                                                                statsInput[attr.effectStat];
                                                            const activeBonus = activeEffects.reduce(
                                                                (sum, eff) =>
                                                                    eff.stat === attr.effectStat &&
                                                                    typeof eff.bonus === "number"
                                                                        ? sum + eff.bonus
                                                                        : sum,
                                                                0
                                                            );
                                                            const modText =
                                                                score === null
                                                                    ? "—"
                                                                    : activeBonus !== 0
                                                                      ? `${formatSignedNumber(calcModifier(score) + activeBonus)} (${formatModifier(score)})`
                                                                      : formatModifier(score);

                                                            return (
                                                                <div
                                                                    key={attr.effectStat}
                                                                    className="rounded-xl border border-arcano-mystic/60 bg-arcano-void p-3 space-y-1.5"
                                                                >
                                                                    <div className="flex items-center justify-between">
                                                                        <span className="text-xs font-bold uppercase text-arcano-muted">
                                                                            {attr.abbr}
                                                                        </span>
                                                                        <span className="text-xs font-bold text-arcano-lavender">
                                                                            Mod: {modText}
                                                                        </span>
                                                                    </div>

                                                                    {statsEditMode === "standard" ? (
                                                                        <select
                                                                            value={
                                                                                score === null
                                                                                    ? ""
                                                                                    : String(score)
                                                                            }
                                                                            onChange={(e) => {
                                                                                const val =
                                                                                    e.target.value;
                                                                                setStatsInput(
                                                                                    (prev) => ({
                                                                                        ...prev,
                                                                                        [attr.effectStat]:
                                                                                            val ===
                                                                                            ""
                                                                                                ? null
                                                                                                : Number(
                                                                                                      val
                                                                                                  ),
                                                                                    })
                                                                                );
                                                                            }}
                                                                            className="w-full min-h-[44px] rounded-lg border border-arcano-mystic/60 bg-arcano-obsidian px-2.5 py-2 text-base font-bold text-arcano-cream focus:border-arcano-gold focus:outline-none"
                                                                        >
                                                                            <option value="">
                                                                                —
                                                                            </option>
                                                                            {STANDARD_ARRAY.map(
                                                                                (val) => {
                                                                                    const usedBy =
                                                                                        DND_ATTRIBUTES.find(
                                                                                            (
                                                                                                other
                                                                                            ) =>
                                                                                                other.effectStat !==
                                                                                                    attr.effectStat &&
                                                                                                statsInput[
                                                                                                    other
                                                                                                        .effectStat
                                                                                                ] ===
                                                                                                    val
                                                                                        );
                                                                                    return (
                                                                                        <option
                                                                                            key={
                                                                                                val
                                                                                            }
                                                                                            value={
                                                                                                val
                                                                                            }
                                                                                            disabled={Boolean(
                                                                                                usedBy
                                                                                            )}
                                                                                        >
                                                                                            {usedBy
                                                                                                ? `${val} (em ${usedBy.abbr})`
                                                                                                : val}
                                                                                        </option>
                                                                                    );
                                                                                }
                                                                            )}
                                                                        </select>
                                                                    ) : (
                                                                        <input
                                                                            type="number"
                                                                            min={1}
                                                                            max={30}
                                                                            value={
                                                                                score === null
                                                                                    ? ""
                                                                                    : score
                                                                            }
                                                                            onChange={(e) => {
                                                                                const raw =
                                                                                    e.target.value;
                                                                                if (raw === "") {
                                                                                    setStatsInput(
                                                                                        (prev) => ({
                                                                                            ...prev,
                                                                                            [attr.effectStat]:
                                                                                                null,
                                                                                        })
                                                                                    );
                                                                                    return;
                                                                                }
                                                                                const parsed =
                                                                                    Number.parseInt(
                                                                                        raw,
                                                                                        10
                                                                                    );
                                                                                setStatsInput(
                                                                                    (prev) => ({
                                                                                        ...prev,
                                                                                        [attr.effectStat]:
                                                                                            Number.isNaN(
                                                                                                parsed
                                                                                            )
                                                                                                ? null
                                                                                                : parsed,
                                                                                    })
                                                                                );
                                                                            }}
                                                                            className="w-full min-h-[44px] rounded-lg border border-arcano-mystic/60 bg-arcano-obsidian px-2.5 py-2 text-base font-bold text-arcano-cream focus:border-arcano-gold focus:outline-none"
                                                                        />
                                                                    )}
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                </div>

                                                {saveError && (
                                                    <p className="rounded-xl border border-arcano-violet/50 bg-arcano-bark/70 px-4 py-2.5 text-sm text-arcano-cream">
                                                        {saveError}
                                                    </p>
                                                )}

                                                <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                                                    <button
                                                        type="button"
                                                        onClick={handleCancelEdit}
                                                        disabled={saving}
                                                        className="min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian px-5 py-2.5 text-sm font-semibold text-arcano-muted hover:text-arcano-cream transition-colors"
                                                    >
                                                        Cancelar
                                                    </button>
                                                    <button
                                                        type="submit"
                                                        disabled={saving}
                                                        className="min-h-[44px] rounded-xl bg-arcano-purple hover:bg-arcano-violet hover:shadow-[0_0_20px_rgba(147,51,234,0.45)] px-6 py-2.5 text-sm font-bold text-arcano-cream transition-all disabled:opacity-50"
                                                    >
                                                        {saving ? "Salvando..." : "Salvar alterações"}
                                                    </button>
                                                </div>
                                            </form>
                                        )}
                                    </div>
                                </div>
                            </ArcanoCard>

                            {/* EFEITOS ATIVOS TEMPORÁRIOS */}
                            {activeEffects.length > 0 && (
                                <ArcanoCard className="p-5 space-y-3 border-arcano-gold/60">
                                    <div className="flex items-center gap-2">
                                        <Flame className="h-5 w-5 text-arcano-gold" />
                                        <h3 className="font-display text-xl font-bold text-arcano-cream">
                                            Efeitos Ativos
                                        </h3>
                                    </div>

                                    <div className="flex flex-wrap gap-2.5">
                                        {activeEffects.map((eff, idx) => {
                                            const remainingMin = Math.max(
                                                1,
                                                Math.ceil(
                                                    (new Date(eff.expires_at).getTime() - nowMs) /
                                                        60_000
                                                )
                                            );
                                            const labelParts: string[] = [];
                                            if (
                                                eff.stat &&
                                                typeof eff.bonus === "number" &&
                                                eff.bonus !== 0
                                            ) {
                                                labelParts.push(
                                                    `${eff.stat.toUpperCase()} ${formatSignedNumber(eff.bonus)}`
                                                );
                                            }
                                            if (eff.status) {
                                                labelParts.push(eff.status);
                                            }
                                            if (labelParts.length === 0 && eff.source_name) {
                                                labelParts.push(eff.source_name);
                                            }

                                            return (
                                                <div
                                                    key={eff.id ?? `${eff.expires_at}-${idx}`}
                                                    className="inline-flex items-center gap-2 rounded-xl border border-arcano-gold/60 bg-arcano-bark/80 px-3.5 py-2 text-xs sm:text-sm font-bold text-arcano-cream shadow-md"
                                                >
                                                    <Sparkles className="h-4 w-4 text-arcano-gold shrink-0" />
                                                    <span>{labelParts.join(" · ")}</span>
                                                    <span className="inline-flex items-center gap-1 rounded-full bg-arcano-obsidian/80 px-2 py-0.5 text-[11px] font-semibold text-arcano-lavender">
                                                        <Clock className="h-3 w-3" />
                                                        {remainingMin} min
                                                    </span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </ArcanoCard>
                            )}

                            {/* COMBATE & BOLSA */}
                            <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                                <ArcanoCard className="p-5 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs uppercase tracking-widest text-arcano-muted">
                                            Pontos de Vida
                                        </span>
                                        <span className="text-xs font-semibold text-arcano-lavender">
                                            {hpPercent}%
                                        </span>
                                    </div>
                                    <p className="font-display text-3xl font-bold text-arcano-cream">
                                        {hpCurrent}{" "}
                                        <span className="text-xl font-normal text-arcano-muted">
                                            / {character.hp_max}
                                        </span>
                                    </p>
                                    <div className="h-2 w-full overflow-hidden rounded-full bg-arcano-obsidian border border-arcano-mystic/50">
                                        <div
                                            className="h-full rounded-full bg-gradient-to-r from-arcano-purple to-arcano-lavender transition-all duration-300"
                                            style={{ width: `${hpPercent}%` }}
                                        />
                                    </div>
                                </ArcanoCard>

                                <ArcanoCard className="p-5 flex flex-col justify-between">
                                    <span className="text-xs uppercase tracking-widest text-arcano-muted">
                                        Classe de Armadura (CA)
                                    </span>
                                    <div className="mt-2 flex items-baseline gap-2">
                                        <span className="font-display text-4xl font-bold text-arcano-cream">
                                            {character.ac}
                                        </span>
                                        <span className="text-sm text-arcano-muted">
                                            defesa base
                                        </span>
                                    </div>
                                </ArcanoCard>

                                <ArcanoCard className="p-5 flex flex-col justify-between">
                                    <span className="text-xs uppercase tracking-widest text-arcano-muted">
                                        Bolsa de Moedas
                                    </span>
                                    <div className="mt-2 flex items-baseline gap-4">
                                        <div>
                                            <span className="font-display text-3xl font-bold text-arcano-gold">
                                                {wallet.po}
                                            </span>
                                            <span className="ml-1.5 text-sm font-semibold text-arcano-lavender">
                                                PO
                                            </span>
                                        </div>
                                        <span className="text-arcano-mystic">·</span>
                                        <div>
                                            <span className="font-display text-3xl font-bold text-arcano-cream">
                                                {wallet.pp}
                                            </span>
                                            <span className="ml-1.5 text-sm font-semibold text-arcano-muted">
                                                PP
                                            </span>
                                        </div>
                                    </div>
                                </ArcanoCard>
                            </section>

                            {/* 6 ATRIBUTOS (COM BÔNUS DE EFEITOS ATIVOS) */}
                            <ArcanoCard className="p-5 sm:p-7 space-y-4">
                                <div className="flex items-center justify-between">
                                    <h3 className="font-display text-xl sm:text-2xl font-bold text-arcano-cream">
                                        Atributos
                                    </h3>
                                    <span className="text-xs uppercase tracking-widest text-arcano-muted">
                                        D&D 5e
                                    </span>
                                </div>

                                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                                    {DND_ATTRIBUTES.map((attr) => {
                                        const score = getCharacterStat(
                                            character,
                                            attr.effectStat,
                                            attr.key
                                        );
                                        const baseMod = calcModifier(score);
                                        const effectBonus = activeEffects.reduce((sum, eff) => {
                                            if (
                                                eff.stat === attr.effectStat &&
                                                typeof eff.bonus === "number"
                                            ) {
                                                return sum + eff.bonus;
                                            }
                                            return sum;
                                        }, 0);
                                        const totalMod = baseMod + effectBonus;

                                        return (
                                            <div
                                                key={attr.key}
                                                className={`rounded-xl border p-4 text-center space-y-1.5 transition-colors ${
                                                    effectBonus !== 0
                                                        ? "border-arcano-gold bg-arcano-bark/70"
                                                        : "border-arcano-mystic/60 bg-arcano-obsidian/70 hover:border-arcano-gold/60"
                                                }`}
                                            >
                                                <p className="text-xs font-bold uppercase tracking-widest text-arcano-muted">
                                                    {attr.abbr}
                                                </p>
                                                <p className="font-display text-3xl font-bold text-arcano-lavender">
                                                    {formatSignedNumber(totalMod)}
                                                </p>
                                                {effectBonus !== 0 && (
                                                    <p className="text-[11px] font-bold text-arcano-gold">
                                                        {formatSignedNumber(effectBonus)} ativo
                                                    </p>
                                                )}
                                                <p className="inline-block rounded-full border border-arcano-mystic/50 bg-arcano-void px-3 py-0.5 text-sm font-semibold text-arcano-parchment">
                                                    {score}
                                                </p>
                                                <p className="text-xs text-arcano-moss">
                                                    {attr.label}
                                                </p>
                                            </div>
                                        );
                                    })}
                                </div>
                            </ArcanoCard>

                            {/* MOCHILA / INVENTÁRIO + CAPACIDADE DE CARGA + ADICIONAR + VENDER */}
                            <ArcanoCard className="p-5 sm:p-7 space-y-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-2.5">
                                        <Backpack className="h-5 w-5 text-arcano-gold" />
                                        <h3 className="font-display text-xl sm:text-2xl font-bold text-arcano-cream">
                                            Mochila / Inventário
                                        </h3>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setInventoryError(null);
                                                setShowAddItemForm((prev) => !prev);
                                            }}
                                            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-arcano-purple hover:bg-arcano-violet px-4 py-2 text-xs sm:text-sm font-bold text-arcano-cream transition-colors"
                                        >
                                            <Plus className="h-4 w-4" />
                                            <span>
                                                {showAddItemForm ? "Fechar" : "Adicionar item"}
                                            </span>
                                        </button>
                                        <Link
                                            href="/taverna"
                                            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian px-4 py-2 text-xs sm:text-sm font-semibold text-arcano-lavender hover:border-arcano-gold/60"
                                        >
                                            Taverna
                                        </Link>
                                        <Link
                                            href="/documentos"
                                            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian px-4 py-2 text-xs sm:text-sm font-semibold text-arcano-lavender hover:border-arcano-gold/60"
                                        >
                                            Documentos
                                        </Link>
                                    </div>
                                </div>

                                {/* Formulário compacto "Adicionar item à mochila" */}
                                {showAddItemForm && (
                                    <form
                                        onSubmit={handleAddCustomItem}
                                        className="rounded-xl border border-arcano-gold/40 bg-arcano-obsidian/80 p-4 space-y-3"
                                    >
                                        <p className="text-xs font-bold uppercase tracking-widest text-arcano-gold">
                                            Adicionar item à mochila
                                        </p>

                                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                            <div className="space-y-1">
                                                <label className="block text-xs text-arcano-muted">
                                                    Nome do item
                                                </label>
                                                <input
                                                    type="text"
                                                    required
                                                    value={newItemName}
                                                    onChange={(e) =>
                                                        setNewItemName(e.target.value)
                                                    }
                                                    placeholder="Ex: Corda de Cânhamo"
                                                    className="w-full min-h-[44px] rounded-lg border border-arcano-mystic/60 bg-arcano-void px-3 py-2 text-base text-arcano-cream focus:border-arcano-gold focus:outline-none"
                                                />
                                            </div>

                                            <div className="space-y-1">
                                                <label className="block text-xs text-arcano-muted">
                                                    Categoria
                                                </label>
                                                <select
                                                    value={newItemCategory}
                                                    onChange={(e) =>
                                                        setNewItemCategory(e.target.value)
                                                    }
                                                    className="w-full min-h-[44px] rounded-lg border border-arcano-mystic/60 bg-arcano-void px-3 py-2 text-base text-arcano-cream focus:border-arcano-gold focus:outline-none"
                                                >
                                                    <option value="equipamento">Equipamento</option>
                                                    <option value="bugiganga">Bugiganga</option>
                                                    <option value="comida">Comida</option>
                                                    <option value="bebida">Bebida</option>
                                                    <option value="pocao">Poção</option>
                                                </select>
                                            </div>

                                            <div className="space-y-1">
                                                <label className="block text-xs text-arcano-muted">
                                                    Peso (kg)
                                                </label>
                                                <input
                                                    type="number"
                                                    step="0.1"
                                                    min={0}
                                                    value={newItemWeight}
                                                    onChange={(e) =>
                                                        setNewItemWeight(e.target.value)
                                                    }
                                                    className="w-full min-h-[44px] rounded-lg border border-arcano-mystic/60 bg-arcano-void px-3 py-2 text-base text-arcano-cream focus:border-arcano-gold focus:outline-none"
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                            <div className="space-y-1 sm:col-span-1">
                                                <label className="block text-xs text-arcano-muted">
                                                    Valor estimado (PO / PP)
                                                </label>
                                                <div className="grid grid-cols-2 gap-2">
                                                    <input
                                                        type="number"
                                                        min={0}
                                                        placeholder="PO"
                                                        value={newItemPo}
                                                        onChange={(e) =>
                                                            setNewItemPo(e.target.value)
                                                        }
                                                        className="w-full min-h-[44px] rounded-lg border border-arcano-mystic/60 bg-arcano-void px-3 py-2 text-base text-arcano-cream focus:border-arcano-gold focus:outline-none"
                                                    />
                                                    <input
                                                        type="number"
                                                        min={0}
                                                        placeholder="PP"
                                                        value={newItemPp}
                                                        onChange={(e) =>
                                                            setNewItemPp(e.target.value)
                                                        }
                                                        className="w-full min-h-[44px] rounded-lg border border-arcano-mystic/60 bg-arcano-void px-3 py-2 text-base text-arcano-cream focus:border-arcano-gold focus:outline-none"
                                                    />
                                                </div>
                                            </div>

                                            <div className="space-y-1 sm:col-span-2">
                                                <label className="block text-xs text-arcano-muted">
                                                    Descrição (opcional)
                                                </label>
                                                <input
                                                    type="text"
                                                    value={newItemDesc}
                                                    onChange={(e) =>
                                                        setNewItemDesc(e.target.value)
                                                    }
                                                    placeholder="Detalhes do item..."
                                                    className="w-full min-h-[44px] rounded-lg border border-arcano-mystic/60 bg-arcano-void px-3 py-2 text-base text-arcano-cream focus:border-arcano-gold focus:outline-none"
                                                />
                                            </div>
                                        </div>

                                        <div className="flex justify-end gap-2">
                                            <button
                                                type="button"
                                                onClick={() => setShowAddItemForm(false)}
                                                className="min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-void px-4 py-2 text-xs sm:text-sm font-semibold text-arcano-muted hover:text-arcano-cream"
                                            >
                                                Cancelar
                                            </button>
                                            <button
                                                type="submit"
                                                disabled={addingItem}
                                                className="min-h-[44px] rounded-xl bg-arcano-purple hover:bg-arcano-violet px-5 py-2 text-xs sm:text-sm font-bold text-arcano-cream disabled:opacity-50"
                                            >
                                                {addingItem ? "Guardando..." : "Guardar na Mochila"}
                                            </button>
                                        </div>
                                    </form>
                                )}

                                {/* Barra de Carga Total */}
                                <div
                                    className={`rounded-xl border p-4 space-y-2 ${
                                        isOverencumbered
                                            ? "border-arcano-violet bg-arcano-bark/70"
                                            : "border-arcano-mystic/50 bg-arcano-obsidian/70"
                                    }`}
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                                        <span className="inline-flex items-center gap-1.5 font-semibold text-arcano-parchment">
                                            <Scale className="h-4 w-4 text-arcano-gold" />
                                            Carga Total (FOR × 7,5 kg)
                                        </span>
                                        <span className="font-bold text-arcano-cream">
                                            {totalWeightKg.toLocaleString("pt-BR", {
                                                maximumFractionDigits: 2,
                                            })}{" "}
                                            /{" "}
                                            {carryCapacityKg.toLocaleString("pt-BR", {
                                                maximumFractionDigits: 1,
                                            })}{" "}
                                            kg
                                        </span>
                                    </div>

                                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-arcano-void border border-arcano-mystic/50">
                                        <div
                                            className={`h-full rounded-full transition-all duration-300 ${
                                                isOverencumbered
                                                    ? "bg-arcano-violet"
                                                    : "bg-gradient-to-r from-arcano-purple to-arcano-gold"
                                            }`}
                                            style={{ width: `${weightPercent}%` }}
                                        />
                                    </div>

                                    {isOverencumbered && (
                                        <p className="inline-flex items-center gap-1.5 text-xs font-bold text-arcano-cream">
                                            <AlertTriangle className="h-4 w-4 text-arcano-gold" />
                                            Sobrecarga! Você excedeu sua capacidade máxima de
                                            carga.
                                        </p>
                                    )}
                                </div>

                                {inventoryError && (
                                    <p className="rounded-xl border border-arcano-violet/60 bg-arcano-bark/70 px-4 py-2.5 text-sm text-arcano-cream">
                                        {inventoryError}
                                    </p>
                                )}

                                {inventoryFeedback && (
                                    <p className="animate-arcano-feedback rounded-xl border border-arcano-gold/60 bg-arcano-bark/70 px-4 py-2.5 text-sm font-semibold text-arcano-lavender">
                                        {inventoryFeedback}
                                    </p>
                                )}

                                {inventoryList.length === 0 ? (
                                    <p className="text-sm sm:text-base text-arcano-muted">
                                        Sua mochila está vazia. Itens comprados na Taverna Âncora
                                        Torta ou adicionados manualmente aparecerão aqui.
                                    </p>
                                ) : (
                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                        {inventoryList.map((item, idx) => {
                                            const effectText = formatEffectSummary(item.effect);
                                            const canConsume = hasConsumableEffect(item.effect);
                                            const unitWeight =
                                                typeof item.weight_kg === "number"
                                                    ? item.weight_kg
                                                    : 0.5;
                                            const qty =
                                                item.quantity && item.quantity > 0
                                                    ? item.quantity
                                                    : 1;
                                            const itemTotalWeight = unitWeight * qty;
                                            const isSellingThis = sellingIndex === idx;

                                            return (
                                                <div
                                                    key={item.id ?? `${item.name}-${idx}`}
                                                    className="rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian/70 p-4 flex flex-col justify-between gap-3"
                                                >
                                                    <div className="space-y-1.5">
                                                        <div className="flex items-start justify-between gap-2">
                                                            <div>
                                                                {item.category && (
                                                                    <span className="text-[11px] font-bold uppercase tracking-wider text-arcano-gold">
                                                                        {item.category}
                                                                    </span>
                                                                )}
                                                                <h4 className="font-display text-xl font-bold text-arcano-cream">
                                                                    {item.name}
                                                                </h4>
                                                            </div>
                                                            <div className="flex items-center gap-1.5 shrink-0">
                                                                <span className="rounded-full border border-arcano-mystic/50 bg-arcano-void px-2 py-0.5 text-[11px] font-semibold text-arcano-muted">
                                                                    {itemTotalWeight.toLocaleString(
                                                                        "pt-BR",
                                                                        {
                                                                            maximumFractionDigits: 2,
                                                                        }
                                                                    )}{" "}
                                                                    kg
                                                                </span>
                                                                {qty > 1 && (
                                                                    <span className="rounded-full border border-arcano-gold/40 bg-arcano-bark px-2.5 py-0.5 text-xs font-bold text-arcano-gold">
                                                                        x{qty}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>

                                                        {item.description && (
                                                            <p className="text-sm text-arcano-muted">
                                                                {item.description}
                                                            </p>
                                                        )}

                                                        <div className="flex flex-wrap gap-1.5">
                                                            {effectText && (
                                                                <span className="inline-block rounded-lg border border-arcano-gold/40 bg-arcano-bark/60 px-2.5 py-1 text-xs font-semibold text-arcano-lavender">
                                                                    {effectText}
                                                                </span>
                                                            )}
                                                            {typeof item.sell_value_pp ===
                                                                "number" &&
                                                                item.sell_value_pp > 0 && (
                                                                    <span className="inline-block rounded-lg border border-arcano-mystic/50 bg-arcano-void px-2.5 py-1 text-xs font-semibold text-arcano-gold">
                                                                        Valor:{" "}
                                                                        {formatPpSummary(
                                                                            item.sell_value_pp
                                                                        )}
                                                                    </span>
                                                                )}
                                                        </div>
                                                    </div>

                                                    {!isSellingThis ? (
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            {canConsume && (
                                                                <button
                                                                    type="button"
                                                                    disabled={
                                                                        consumingIndex === idx
                                                                    }
                                                                    onClick={() =>
                                                                        handleConsumeItem(item, idx)
                                                                    }
                                                                    className="min-h-[44px] flex-1 rounded-xl bg-arcano-purple hover:bg-arcano-violet hover:shadow-[0_0_20px_rgba(147,51,234,0.45)] px-4 py-2 text-sm font-bold text-arcano-cream transition-all disabled:opacity-50"
                                                                >
                                                                    {consumingIndex === idx
                                                                        ? "Consumindo..."
                                                                        : "Usar / Consumir"}
                                                                </button>
                                                            )}
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setSellingIndex(idx);
                                                                    setSellPpInput(
                                                                        String(
                                                                            getDefaultSellValuePp(
                                                                                item
                                                                            )
                                                                        )
                                                                    );
                                                                }}
                                                                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-arcano-mystic/60 bg-arcano-void px-4 py-2 text-sm font-semibold text-arcano-gold hover:border-arcano-gold/60 transition-colors"
                                                            >
                                                                <Coins className="h-4 w-4" />
                                                                <span>Vender</span>
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <div className="rounded-xl border border-arcano-gold/50 bg-arcano-void p-3 space-y-2.5">
                                                            <label className="block text-xs text-arcano-muted">
                                                                Valor da venda em PP (
                                                                {formatPpSummary(
                                                                    Number.parseInt(
                                                                        sellPpInput,
                                                                        10
                                                                    ) || 0
                                                                )}
                                                                )
                                                            </label>
                                                            <input
                                                                type="number"
                                                                min={0}
                                                                value={sellPpInput}
                                                                onChange={(e) =>
                                                                    setSellPpInput(e.target.value)
                                                                }
                                                                className="w-full min-h-[44px] rounded-lg border border-arcano-mystic/60 bg-arcano-obsidian px-3 py-2 text-base text-arcano-cream focus:border-arcano-gold focus:outline-none"
                                                            />
                                                            <div className="flex gap-2">
                                                                <button
                                                                    type="button"
                                                                    disabled={sellingBusy}
                                                                    onClick={() =>
                                                                        handleConfirmSell(idx, item)
                                                                    }
                                                                    className="min-h-[44px] flex-1 rounded-xl bg-arcano-purple hover:bg-arcano-violet px-3 py-2 text-xs sm:text-sm font-bold text-arcano-cream disabled:opacity-50"
                                                                >
                                                                    {sellingBusy
                                                                        ? "Vendendo..."
                                                                        : "Confirmar venda"}
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    disabled={sellingBusy}
                                                                    onClick={() =>
                                                                        setSellingIndex(null)
                                                                    }
                                                                    className="min-h-[44px] rounded-xl border border-arcano-mystic/60 bg-arcano-obsidian px-3 py-2 text-xs sm:text-sm font-semibold text-arcano-muted hover:text-arcano-cream"
                                                                >
                                                                    Cancelar
                                                                </button>
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </ArcanoCard>
                        </div>
                    )}
                </>
            )}

            {cropFile && (
                <AvatarCropModal
                    file={cropFile}
                    uploading={uploadingAvatar}
                    errorMsg={cropError}
                    onCancel={() => {
                        setCropFile(null);
                        setCropError(null);
                    }}
                    onConfirm={handleConfirmAvatarCrop}
                />
            )}
        </div>
    );
}

function DmPortalView({
    activeTab,
    onChangeTab,
}: {
    activeTab: DmTab;
    onChangeTab: (tab: DmTab) => void;
}) {
    const { profileError } = useAuthContext();

    const tabs: Array<{ id: DmTab; label: string }> = [
        { id: "characters", label: "Personagens" },
        { id: "grupo", label: "Grupo" },
        { id: "npcs", label: "NPCs" },
        { id: "handouts", label: "Handouts" },
        { id: "sessions", label: "Sessões" },
    ];

    return (
        <div className="space-y-6">
            {profileError && (
                <ArcanoCard className="p-4 border-arcano-gold/60">
                    <p className="text-xs font-bold uppercase tracking-wider text-arcano-gold mb-1">
                        Aviso de Perfil (Debug)
                    </p>
                    <p className="text-sm text-arcano-parchment">{profileError}</p>
                </ArcanoCard>
            )}

            <ArcanoCard className="p-5 sm:p-6 space-y-4">
                <div>
                    <span className="inline-block rounded-full border border-arcano-gold/40 bg-arcano-bark px-3 py-0.5 text-xs font-semibold uppercase tracking-wider text-arcano-lavender mb-1">
                        Escudo da Mestra
                    </span>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-arcano-cream">
                        Painel de Controle da Campanha
                    </h2>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                    {tabs.map((tab) => {
                        const isActive = activeTab === tab.id;
                        return (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => onChangeTab(tab.id)}
                                className={`min-h-[44px] rounded-xl px-3 py-2 text-sm sm:text-base font-bold transition-colors ${
                                    isActive
                                        ? "bg-arcano-purple text-arcano-cream shadow-lg shadow-arcano-mystic/40"
                                        : "border border-arcano-mystic/60 bg-arcano-obsidian text-arcano-muted hover:text-arcano-cream"
                                }`}
                            >
                                {tab.label}
                            </button>
                        );
                    })}
                </div>
            </ArcanoCard>

            {activeTab === "characters" && <DmCharactersPanel />}
            {activeTab === "grupo" && <PartyPublicPanel />}
            {activeTab === "npcs" && <DmNpcsPanel />}
            {activeTab === "handouts" && <DmHandoutsPanel />}
            {activeTab === "sessions" && <DmSessionsPanel />}
        </div>
    );
}

function PortalContent() {
    const { role } = useAuthContext();
    const [playerTab, setPlayerTab] = useState<PlayerTab>("ficha");
    const [dmTab, setDmTab] = useState<DmTab>("characters");

    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        if (params.get("tab") === "grupo") {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setPlayerTab("grupo");
            setDmTab("grupo");
        }
    }, []);

    function handleHudPortalTab(tab: "ficha" | "grupo") {
        setPlayerTab(tab);
        setDmTab(tab === "grupo" ? "grupo" : "characters");
    }

    const activePortalTab =
        role === "dm" ? (dmTab === "grupo" ? "grupo" : dmTab) : playerTab;

    return (
        <ArcanoBackground>
            <GameHud
                activePortalTab={activePortalTab}
                onSelectPortalTab={handleHudPortalTab}
            />

            <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-10 space-y-6">
                {role === "dm" ? (
                    <DmPortalView activeTab={dmTab} onChangeTab={setDmTab} />
                ) : (
                    <PlayerPortalView activeTab={playerTab} onChangeTab={setPlayerTab} />
                )}
            </main>
        </ArcanoBackground>
    );
}

export default function PortalPage() {
    return (
        <AuthGuard>
            <PortalContent />
        </AuthGuard>
    );
}
