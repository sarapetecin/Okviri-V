/**
 * Meje zasedenosti tedna (število okvirjev):
 *   0–45  zelena
 *   46–55 modra
 *   56–65 oranžna
 *   66+   rdeča
 */
export const MEJE_ZASEDENOSTI = {
    zelena: 45,
    modra: 55,
    oranzna: 65,
} as const;

export type StopnjaZasedenosti = "zelena" | "modra" | "oranzna" | "rdeca";

export function stopnjaZasedenosti(stevilo: number): StopnjaZasedenosti {
    if (stevilo <= MEJE_ZASEDENOSTI.zelena) {
        return "zelena";
    }

    if (stevilo <= MEJE_ZASEDENOSTI.modra) {
        return "modra";
    }

    if (stevilo <= MEJE_ZASEDENOSTI.oranzna) {
        return "oranzna";
    }

    return "rdeca";
}

const RAZREDI: Record<StopnjaZasedenosti, string> = {
    zelena: "bg-green-100 text-green-900",
    modra: "bg-blue-100 text-blue-900",
    oranzna: "bg-orange-100 text-orange-900",
    rdeca: "bg-red-100 text-red-900",
};

/** Barva števila okvirjev v tednu (zelena, modra, oranžna, rdeča). */
export function razredZasedenosti(stevilo: number) {
    return RAZREDI[stopnjaZasedenosti(stevilo)];
}
