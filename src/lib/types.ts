export type EffectStat = "for" | "des" | "con" | "int" | "sab" | "car";

export type CharacterStats = Record<EffectStat, number>;

export interface ItemEffect {
    stat?: EffectStat;
    bonus?: number;
    heal_fixed?: number;
    status?: string;
    duration_minutes?: number;
}

export interface InventoryItem {
    id?: string;
    item_id?: string;
    name: string;
    description?: string | null;
    category?: string | null;
    quantity?: number;
    weight_kg?: number | null;
    sell_value_pp?: number | null;
    price_pp?: number | null;
    effect?: ItemEffect | null;
}

export interface ActiveEffect {
    id?: string;
    source_name?: string;
    stat?: EffectStat;
    bonus?: number;
    status?: string;
    expires_at: string;
}

export interface CharacterRecord {
    id: string;
    owner_id: string;
    name: string;
    race: string;
    class_subclass: string;
    level?: number | null;
    public_bio?: string | null;
    notes?: string | null;
    avatar_url?: string | null;
    wallet_pp: number;
    hp_current: number;
    hp_max: number;
    ac: number;
    stats?: Partial<CharacterStats> | null;
    str?: number;
    dex?: number;
    con?: number;
    int?: number;
    wis?: number;
    cha?: number;
    inventory?: InventoryItem[] | null;
    active_effects?: ActiveEffect[] | null;
}

export interface PartyPublicRecord {
    id: string;
    name: string;
    race: string;
    class_subclass?: string | null;
    class?: string | null;
    level?: number | null;
    public_bio?: string | null;
    avatar_url?: string | null;
    status?: string | null;
}

export interface HandoutRecord {
    id: string;
    title: string;
    description?: string | null;
    file_url: string;
    is_unlocked: boolean;
    target_character_id?: string | null;
    created_at?: string | null;
}

export type DocumentRecord = HandoutRecord;

export interface SessionLogRecord {
    id: string;
    session_number: number;
    title?: string | null;
    session_date?: string | null;
    summary: string;
    highlights?: string | null;
    image_url?: string | null;
    dm_notes?: string | null;
    created_at?: string | null;
}

export interface TavernMenuItem {
    id: string;
    name: string;
    description?: string | null;
    category?: string | null;
    price_pp: number;
    weight_kg?: number | null;
    is_available?: boolean;
    effect?: ItemEffect | null;
}

export interface NpcRecord {
    id: string;
    name: string;
    role_title?: string | null;
    traits?: string | null;
    description?: string | null;
    avatar_url?: string | null;
    is_visible: boolean;
    dm_notes?: string | null;
    created_at?: string | null;
}

export const DND_ATTRIBUTES: Array<{
    key: keyof Pick<CharacterRecord, "str" | "dex" | "con" | "int" | "wis" | "cha">;
    effectStat: EffectStat;
    abbr: string;
    label: string;
}> = [
    { key: "str", effectStat: "for", abbr: "FOR", label: "Força" },
    { key: "dex", effectStat: "des", abbr: "DES", label: "Destreza" },
    { key: "con", effectStat: "con", abbr: "CON", label: "Constituição" },
    { key: "int", effectStat: "int", abbr: "INT", label: "Inteligência" },
    { key: "wis", effectStat: "sab", abbr: "SAB", label: "Sabedoria" },
    { key: "cha", effectStat: "car", abbr: "CAR", label: "Carisma" },
];

export const STANDARD_ARRAY = [15, 14, 13, 12, 10, 8] as const;

export function getCharacterStat(
    character: CharacterRecord | null | undefined,
    stat: EffectStat,
    legacyKey: keyof Pick<CharacterRecord, "str" | "dex" | "con" | "int" | "wis" | "cha">
): number {
    if (!character) return 10;
    const fromStats = character.stats?.[stat];
    if (typeof fromStats === "number" && !Number.isNaN(fromStats)) return fromStats;
    const fromLegacy = character[legacyKey];
    if (typeof fromLegacy === "number" && !Number.isNaN(fromLegacy)) return fromLegacy;
    return 10;
}
