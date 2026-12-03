import {
    addDays,
    addWeeks,
    format,
    getISOWeek,
    parseISO,
    startOfWeek,
} from "date-fns";

import { createClient } from "@/lib/supabase/server";

import {
    TedenskiPregledPrikaz,
    type NarociloVPregledu,
    type TedenVPregledu,
} from "./tedenski-pregled-prikaz";

// Prikaz: prejšnji teden, ta teden in 4 naslednji.
const TEDNOV_NAZAJ = 1;
const TEDNOV_NAPREJ = 4;

function danesVLjubljani() {
    // Strežnik je lahko v drugem časovnem pasu (npr. UTC).
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Europe/Ljubljana",
    }).format(new Date());
}

/** Ključ tedna je četrtek tega tedna (enako kot v koledarju naročila). */
function kljucTedna(datum: Date) {
    return format(
        addDays(startOfWeek(datum, { weekStartsOn: 1 }), 3),
        "yyyy-MM-dd",
    );
}

function steviloSlik(postavke: { kolicina: number }[]) {
    return postavke.reduce(
        (vsota, postavka) => vsota + postavka.kolicina,
        0,
    );
}

export async function TedenskiPregled() {
    const supabase = await createClient();

    const danes = danesVLjubljani();
    const ponedeljekTegaTedna = startOfWeek(parseISO(danes), {
        weekStartsOn: 1,
    });

    const zacetek = addWeeks(ponedeljekTegaTedna, -TEDNOV_NAZAJ);
    const konec = addDays(
        addWeeks(ponedeljekTegaTedna, TEDNOV_NAPREJ + 1),
        -1,
    );

    const izbor = `
        id,
        rok_izdelave,
        status,
        stranka_naziv,
        narocilo_postavka (
            kolicina
        )
    `;

    const [
        { data: narocila, error: napakaNarocil },
        { data: zamujena, error: napakaZamujenih },
    ] = await Promise.all([
        supabase
            .from("narocilo")
            .select(izbor)
            .eq("vrsta", "narocilo")
            .in("status", ["v_izdelavi", "dokoncano"])
            .gte("rok_izdelave", format(zacetek, "yyyy-MM-dd"))
            .lte("rok_izdelave", format(konec, "yyyy-MM-dd")),
        supabase
            .from("narocilo")
            .select(izbor)
            .eq("vrsta", "narocilo")
            .eq("status", "v_izdelavi")
            .lt("rok_izdelave", danes)
            .order("rok_izdelave", { ascending: true }),
    ]);

    if (napakaNarocil || napakaZamujenih) {
        console.error(
            "Napaka pri nalaganju tedenskega pregleda:",
            napakaNarocil ?? napakaZamujenih,
        );
    }

    function vPregled(narocilo: {
        id: number;
        rok_izdelave: string | null;
        status: string;
        stranka_naziv: string;
        narocilo_postavka: { kolicina: number }[];
    }): NarociloVPregledu {
        return {
            id: narocilo.id,
            rok: narocilo.rok_izdelave ?? danes,
            stranka: narocilo.stranka_naziv.trim() || "Brez stranke",
            slik: steviloSlik(narocilo.narocilo_postavka),
            dokoncano: narocilo.status === "dokoncano",
        };
    }

    // Pripravi vse tedne v obsegu, tudi prazne.
    const tedni: TedenVPregledu[] = [];
    const poKljucu = new Map<string, TedenVPregledu>();

    for (
        let odmik = -TEDNOV_NAZAJ;
        odmik <= TEDNOV_NAPREJ;
        odmik += 1
    ) {
        const ponedeljek = addWeeks(ponedeljekTegaTedna, odmik);
        const cetrtek = addDays(ponedeljek, 3);

        const teden: TedenVPregledu = {
            kljuc: kljucTedna(ponedeljek),
            stevilka: getISOWeek(ponedeljek),
            cetrtek: format(cetrtek, "yyyy-MM-dd"),
            jeTaTeden: odmik === 0,
            dokoncano: 0,
            vIzdelavi: 0,
            narocila: [],
        };

        tedni.push(teden);
        poKljucu.set(teden.kljuc, teden);
    }

    for (const narocilo of narocila ?? []) {
        if (!narocilo.rok_izdelave) {
            continue;
        }

        const teden = poKljucu.get(
            kljucTedna(parseISO(narocilo.rok_izdelave)),
        );

        if (!teden) {
            continue;
        }

        const vrstica = vPregled(narocilo);

        teden.narocila.push(vrstica);

        if (vrstica.dokoncano) {
            teden.dokoncano += vrstica.slik;
        } else {
            teden.vIzdelavi += vrstica.slik;
        }
    }

    for (const teden of tedni) {
        // Najprej nedokončana, nato po roku.
        teden.narocila.sort(
            (a, b) =>
                Number(a.dokoncano) - Number(b.dokoncano) ||
                a.rok.localeCompare(b.rok) ||
                a.id - b.id,
        );
    }

    return (
        <TedenskiPregledPrikaz
            tedni={tedni}
            indeksTegaTedna={TEDNOV_NAZAJ}
            zamujena={(zamujena ?? []).map(vPregled)}
            danes={danes}
        />
    );
}
