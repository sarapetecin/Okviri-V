"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

const dokumentSchema = z.object({
    dokumentId: z.number().int().positive(),
});

/**
 * Označi naročilo kot dokončano. Ob napaki ne preusmeri, ampak vrne
 * sporočilo, da uporabnik ostane na strani, s katere je kliknil.
 */
export async function oznaciKotDokoncano(
    dokumentId: number,
): Promise<{ napaka: string } | undefined> {
    const supabase = await createClient();

    const {
        data: podatkiZetona,
        error: napakaZetona,
    } = await supabase.auth.getClaims();

    const authUserId =
        podatkiZetona?.claims?.sub;

    if (napakaZetona || !authUserId) {
        redirect("/prijava");
    }

    const rezultat =
        dokumentSchema.safeParse({
            dokumentId,
        });

    if (!rezultat.success) {
        return { napaka: "Neveljavna številka naročila." };
    }

    const {
        data: uporabnik,
        error: napakaUporabnika,
    } = await supabase
        .from("uporabnik")
        .select(
            "uporabniske_pravice, aktiven, mora_spremeniti_geslo",
        )
        .eq("auth_user_id", authUserId)
        .maybeSingle();

    if (
        napakaUporabnika ||
        !uporabnik ||
        !uporabnik.aktiven ||
        uporabnik.mora_spremeniti_geslo
    ) {
        redirect("/");
    }

    const jeInterniUporabnik =
        uporabnik.uporabniske_pravice ===
        "administrator" ||
        uporabnik.uporabniske_pravice ===
        "zaposleni";

    if (!jeInterniUporabnik) {
        return {
            napaka: "Nimaš dovoljenja za zaključevanje naročil.",
        };
    }

    const {
        data: dokument,
        error: napakaDokumenta,
    } = await supabase
        .from("narocilo")
        .select("id, vrsta, status")
        .eq("id", rezultat.data.dokumentId)
        .maybeSingle();

    if (
        napakaDokumenta ||
        !dokument ||
        dokument.vrsta !== "narocilo"
    ) {
        return { napaka: "Naročilo ne obstaja." };
    }

    if (
        dokument.status === "dokoncano" ||
        dokument.status === "rocno_zaprto" ||
        dokument.status === "preklicano"
    ) {
        // Že zaključeno: samo osveži prikaz.
        revalidatePath("/");
        revalidatePath("/dokumenti");
        return;
    }

    const { error } = await supabase.rpc(
        "spremeni_status_dokumenta",
        {
            p_narocilo_id: dokument.id,
            p_novi_status: "dokoncano",
        },
    );

    if (error) {
        console.error(
            "Napaka pri zaključevanju naročila:",
            error,
        );

        return {
            napaka: `Naročila #${dokument.id} ni bilo mogoče označiti kot dokončano. ${error.message}`,
        };
    }

    revalidatePath("/");
    revalidatePath("/dokumenti");
    revalidatePath(
        `/dokumenti/${dokument.id}`,
    );

    return;
}