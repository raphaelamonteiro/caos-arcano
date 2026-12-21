// Calcula modificador de atributo do D&D 5e (ex: 14 -> +2, 8 -> -1)
export function calcModifier(score: number): number {
    return Math.floor((score - 10) / 2);
}

// Formata o modificador com sinal (+2, 0, -1)
export function formatModifier(score: number): string {
    const mod = calcModifier(score);
    return mod >= 0 ? `+${mod}` : `${mod}`;
}

// Converte wallet_pp (ex: 502) para { po: 50, pp: 2 }
export function splitCurrency(walletPp: number) {
    return {
        po: Math.floor(walletPp / 10),
        pp: walletPp % 10,
    };
}