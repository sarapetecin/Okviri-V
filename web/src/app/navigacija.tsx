import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database.types";

import { NavigacijaMeni, type PovezavaNavigacije } from "./navigacija-meni";

type UporabniskaPravica =
    Database["public"]["Enums"]["uporabniska_pravica"];

const VSE_POVEZAVE: (PovezavaNavigacije & {
    pravice: UporabniskaPravica[];
})[] = [
    {
        naziv: "Ponudbe",
        href: "/dokumenti?vrsta=ponudba",
        pravice: ["administrator", "zaposleni", "partner"],
    },
    {
        naziv: "Naročila",
        href: "/dokumenti?vrsta=narocilo",
        pravice: ["administrator", "zaposleni"],
    },
    {
        naziv: "Stranke",
        href: "/stranke",
        pravice: ["administrator", "zaposleni"],
    },
    {
        naziv: "Katalog",
        href: "/materiali",
        pravice: ["administrator", "zaposleni"],
    },
    {
        naziv: "Uporabniki",
        href: "/uporabniki",
        pravice: ["administrator"],
    },
];

const NAZIVI_PRAVIC: Record<UporabniskaPravica, string> = {
    administrator: "Administrator",
    zaposleni: "Zaposleni",
    partner: "Partner",
};

/**
 * Glavna navigacija. Prikaže se samo prijavljenim, aktivnim
 * uporabnikom, ki jim ni treba spremeniti začasnega gesla,
 * povezave pa so odvisne od uporabniške pravice.
 */
export async function Navigacija() {
    const supabase = await createClient();

    const { data: podatkiZetona } = await supabase.auth.getClaims();
    const authUserId = podatkiZetona?.claims?.sub;

    if (!authUserId) {
        return null;
    }

    const { data: uporabnik } = await supabase
        .from("uporabnik")
        .select(
            "uporabnisko_ime, uporabniske_pravice, aktiven, mora_spremeniti_geslo",
        )
        .eq("auth_user_id", authUserId)
        .maybeSingle();

    if (
        !uporabnik ||
        !uporabnik.aktiven ||
        uporabnik.mora_spremeniti_geslo
    ) {
        return null;
    }

    const pravica = uporabnik.uporabniske_pravice;

    const povezave = VSE_POVEZAVE.filter((povezava) =>
        povezava.pravice.includes(pravica),
    ).map(({ naziv, href }) => ({ naziv, href }));

    return (
        <NavigacijaMeni
            povezave={povezave}
            uporabniskoIme={uporabnik.uporabnisko_ime}
            pravica={NAZIVI_PRAVIC[pravica]}
        />
    );
}
