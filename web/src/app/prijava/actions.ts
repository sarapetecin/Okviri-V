"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { jePin, pinVGesloZaAuth } from "@/lib/geslo";
import { createClient } from "@/lib/supabase/server";

export async function prijava(formData: FormData) {
  const email = formData.get("email");
  const geslo = formData.get("geslo");

  if (typeof email !== "string" || typeof geslo !== "string") {
    redirect("/prijava?napaka=manjkajoci-podatki");
  }

  const supabase = await createClient();

  // Zaposleni se prijavijo s PIN-om, ki je v Auth shranjen kot
  // izpeljano geslo. Če PIN ne ustreza, poskusi še navadno geslo
  // (npr. starejša številska gesla ali administratorji).
  let { error } = jePin(geslo)
    ? await supabase.auth.signInWithPassword({
        email,
        password: pinVGesloZaAuth(geslo),
      })
    : { error: null };

  if (!jePin(geslo) || (error && geslo.length >= 6)) {
    ({ error } = await supabase.auth.signInWithPassword({
      email,
      password: geslo,
    }));
  }

  if (error) {
    console.error("Napaka pri prijavi:", {
      code: error.code,
      message: error.message,
      status: error.status,
    });

    redirect("/prijava?napaka=napacna-prijava");
  }

  revalidatePath("/", "layout");
  redirect("/");
}