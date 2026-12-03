"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { gesloZaAuth, jeGesloVeljavno } from "@/lib/geslo";
import { createClient } from "@/lib/supabase/server";

const spremembaGeslaSchema = z
    .object({
        novoGeslo: z.string().max(200),

        ponoviGeslo: z.string(),
    })
    .refine(
        (podatki) =>
            podatki.novoGeslo === podatki.ponoviGeslo,
        {
            message: "Gesli se ne ujemata.",
            path: ["ponoviGeslo"],
        },
    );

export async function spremeniPrvoGeslo(
    formData: FormData,
) {
    const supabase = await createClient();

    const { data: podatkiZetona, error: napakaZetona } =
        await supabase.auth.getClaims();

    if (napakaZetona || !podatkiZetona?.claims?.sub) {
        redirect("/prijava");
    }

    const rezultat = spremembaGeslaSchema.safeParse({
        novoGeslo: formData.get("novoGeslo"),
        ponoviGeslo: formData.get("ponoviGeslo"),
    });

    const { data: profil, error: napakaProfila } =
        await supabase
            .from("uporabnik")
            .select("uporabniske_pravice")
            .eq("auth_user_id", podatkiZetona.claims.sub)
            .maybeSingle();

    if (napakaProfila || !profil) {
        redirect("/prijava?napaka=profil");
    }

    if (
        !rezultat.success ||
        !jeGesloVeljavno(
            rezultat.data.novoGeslo,
            profil.uporabniske_pravice,
        )
    ) {
        redirect(
            "/spremeni-geslo?napaka=neveljavni-podatki",
        );
    }

    const { error: napakaGesla } =
        await supabase.auth.updateUser({
            password: gesloZaAuth(
                rezultat.data.novoGeslo,
                profil.uporabniske_pravice,
            ),
        });

    if (napakaGesla) {
        console.error(
            "Napaka pri spremembi gesla:",
            napakaGesla,
        );

        redirect(
            "/spremeni-geslo?napaka=sprememba-gesla",
        );
    }

    const { error: napakaZakljucka } = await supabase.rpc(
        "zakljuci_prvo_spremembo_gesla",
    );

    if (napakaZakljucka) {
        console.error(
            "Napaka pri zaključku spremembe gesla:",
            napakaZakljucka,
        );

        redirect(
            "/spremeni-geslo?napaka=zakljucek",
        );
    }

    redirect("/");
}