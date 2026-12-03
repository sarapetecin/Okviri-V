import "server-only";

import { createHmac } from "node:crypto";

import type { Database } from "@/types/database.types";

type UporabniskaPravica =
    Database["public"]["Enums"]["uporabniska_pravica"];

export const NAJMANJ_ZNAKOV_GESLA = 12;
export const NAJMANJ_STEVK_PIN = 4;
export const NAJVEC_STEVK_PIN = 20;

const pinVzorec = new RegExp(
    `^\\d{${NAJMANJ_STEVK_PIN},${NAJVEC_STEVK_PIN}}$`,
);

export function jePin(geslo: string) {
    return pinVzorec.test(geslo);
}

export function uporabljaPin(
    pravica: UporabniskaPravica | null | undefined,
) {
    return pravica === "zaposleni";
}

/**
 * Preveri geslo glede na uporabniško pravico.
 * Zaposleni: PIN z najmanj 4 številkami.
 * Ostali: najmanj 12 znakov.
 */
export function jeGesloVeljavno(
    geslo: string,
    pravica: UporabniskaPravica | null | undefined,
) {
    if (uporabljaPin(pravica)) {
        return jePin(geslo);
    }

    return (
        geslo.length >= NAJMANJ_ZNAKOV_GESLA &&
        geslo.length <= 200
    );
}

/**
 * Supabase Auth ne sprejme gesel, krajših od 6 znakov, zato se PIN
 * pred pošiljanjem v Auth pretvori v dolgo izpeljano geslo
 * (HMAC-SHA256 s tajnim ključem s strežnika). Uporabnik še vedno
 * vnaša samo PIN.
 */
export function pinVGesloZaAuth(pin: string) {
    const skrivnost = process.env.ZAPOSLENI_PIN_SKRIVNOST;

    if (!skrivnost || skrivnost.length < 32) {
        throw new Error(
            "Manjka ZAPOSLENI_PIN_SKRIVNOST (najmanj 32 znakov).",
        );
    }

    const izpeljano = createHmac("sha256", skrivnost)
        .update(pin)
        .digest("hex");

    // Predpona poskrbi za velike/male črke, števke in simbol,
    // če ima projekt v Auth nastavljene zahteve po znakih.
    return `PinV1#${izpeljano}`;
}

/** Geslo, ki se dejansko shrani v Supabase Auth za dano pravico. */
export function gesloZaAuth(
    geslo: string,
    pravica: UporabniskaPravica | null | undefined,
) {
    return uporabljaPin(pravica)
        ? pinVGesloZaAuth(geslo)
        : geslo;
}
