import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

import { ustvariPostavko } from "./actions";
import { urediPostavko } from "../[postavkaId]/uredi/actions";
import {
  IzbiraDodatnihDel,
  IzbiraMaterialov,
} from "./iskalni-izbirnik";
import {
  FormularZEnterNavigacijo,
} from "../formular-z-enter-navigacijo";
import { ZlozljivRazdelek } from "./zlozljiv-razdelek";
import { GumbShraniPostavko } from "./gumb-shrani-postavko";

type NovaPostavkaPageProps = {
  params: Promise<{
    id: string;
  }>;

  searchParams: Promise<{
    napaka?: string;
    _vdelano?: string;
    dodano?: string;
    shranjeno?: string;
    cas?: string;
    urediPostavko?: string;
  }>;
};

function oblikujCeno(cena: number) {
  return new Intl.NumberFormat("sl-SI", {
    style: "currency",
    currency: "EUR",
  }).format(cena);
}

export default async function NovaPostavkaPage({
  params,
  searchParams,
}: NovaPostavkaPageProps) {
  const { id } = await params;
  const dokumentId = Number(id);

  if (!Number.isInteger(dokumentId) || dokumentId <= 0) {
    notFound();
  }

  const supabase = await createClient();

  const { data: podatkiZetona, error: napakaZetona } =
    await supabase.auth.getClaims();

  if (napakaZetona || !podatkiZetona?.claims?.sub) {
    redirect("/prijava");
  }

  const { data: dokument } = await supabase
    .from("narocilo")
    .select("id, vrsta, stranka_naziv")
    .eq("id", dokumentId)
    .maybeSingle();

  if (!dokument) {
    notFound();
  }

  const { data: uporabniskaVloga, error: napakaVloge } =
    await supabase.rpc("trenutna_uporabniska_vloga");

  if (napakaVloge || !uporabniskaVloga) {
    redirect("/");
  }

  const jePartner = uporabniskaVloga === "partner";

  const poizvedbaOkvirjev = (od: number, doVkljucno: number) =>
    jePartner
      ? supabase
        .from("partner_katalog_okvirjev")
        .select("id, vzorec, serijska_stevilka, naziv_barve, sirina, prodajna_cena")
        .order("vzorec")
        .range(od, doVkljucno)
      : supabase
        .from("okvir")
        .select("id, vzorec, serijska_stevilka, naziv_barve, sirina, prodajna_cena")
        .eq("na_prodaj", true)
        .order("vzorec")
        .range(od, doVkljucno);

  const [
    rezultatOkvirjev1,
    rezultatOkvirjev2,
    rezultatOkvirjev3,
    rezultatStekel,
    rezultatPaspartujev,
    rezultatDodatnihDel,
  ] = await Promise.all([
    poizvedbaOkvirjev(0, 999),
    poizvedbaOkvirjev(1000, 1999),
    poizvedbaOkvirjev(2000, 2999),

    jePartner
      ? supabase
        .from("partner_katalog_stekel")
        .select("id, oznaka, naziv, prodajna_cena")
        .order("naziv")
      : supabase
        .from("steklo")
        .select("id, oznaka, naziv, prodajna_cena")
        .eq("na_prodaj", true)
        .order("naziv"),

    jePartner
      ? supabase
        .from("partner_katalog_paspartujev")
        .select("id, naziv, barva, prodajna_cena")
        .order("naziv")
      : supabase
        .from("paspartu")
        .select("id, naziv, barva, prodajna_cena")
        .eq("na_prodaj", true)
        .order("naziv"),

    jePartner
      ? supabase
        .from("partner_katalog_dodatnih_del")
        .select("id, naziv, cena, cena_na_m2, cena_na_m")
        .order("naziv")
      : supabase
        .from("dodatna_dela")
        .select("id, naziv, cena, cena_na_m2, cena_na_m")
        .eq("na_prodaj", true)
        .order("naziv"),
  ]);

  const napakaKatalogov =
    rezultatOkvirjev1.error ||
    rezultatOkvirjev2.error ||
    rezultatOkvirjev3.error ||
    rezultatStekel.error ||
    rezultatPaspartujev.error ||
    rezultatDodatnihDel.error;

  const okviri = [
    ...(rezultatOkvirjev1.data ?? []),
    ...(rezultatOkvirjev2.data ?? []),
    ...(rezultatOkvirjev3.data ?? []),
  ];

  const moznostiOkvirjev = okviri.flatMap((okvir) => {
    if (
      okvir.id === null ||
      okvir.vzorec === null ||
      okvir.prodajna_cena === null
    ) {
      return [];
    }

    return [
      {
        id: okvir.id,
        naziv: okvir.vzorec,
        opis: [
          okvir.serijska_stevilka,
          okvir.naziv_barve,
          okvir.sirina !== null
            ? `Širina ${okvir.sirina} cm`
            : null,
          `${oblikujCeno(okvir.prodajna_cena)}/m`,
        ]
          .filter(Boolean)
          .join(" · "),
      },
    ];
  });

  const moznostiStekel = (rezultatStekel.data ?? []).flatMap(
    (steklo) => {
      if (
        steklo.id === null ||
        steklo.oznaka === null ||
        steklo.naziv === null ||
        steklo.prodajna_cena === null
      ) {
        return [];
      }

      return [
        {
          id: steklo.id,
          naziv: `${steklo.oznaka} – ${steklo.naziv}`,
          opis: `${oblikujCeno(steklo.prodajna_cena)}/m²`,
        },
      ];
    },
  );

  const moznostiPaspartujev = (
    rezultatPaspartujev.data ?? []
  ).flatMap((paspartu) => {
    if (
      paspartu.id === null ||
      paspartu.naziv === null ||
      paspartu.prodajna_cena === null
    ) {
      return [];
    }

    return [
      {
        id: paspartu.id,
        naziv: paspartu.naziv,
        opis: [
          paspartu.barva,
          `${oblikujCeno(paspartu.prodajna_cena)}/m²`,
        ]
          .filter(Boolean)
          .join(" · "),
      },
    ];
  });

  const dodatnaDela = (rezultatDodatnihDel.data ?? []).flatMap(
    (delo) => {
      if (delo.id === null || delo.naziv === null) {
        return [];
      }

      return [
        {
          ...delo,
          id: delo.id,
          naziv: delo.naziv,
        },
      ];
    },
  );

  const napenjanjeSlike =
    dodatnaDela.find(
      (delo) =>
        delo.naziv.trim().toLocaleLowerCase("sl") ===
        "napenjanje slike",
    ) ?? null;

  const ostalaDodatnaDela =
    dodatnaDela.filter(
      (delo) =>
        delo.id !== napenjanjeSlike?.id,
    );

  const moznostiDodatnihDel = ostalaDodatnaDela.map(
    (delo) => {
      const deliCene = [
        delo.cena
          ? `${oblikujCeno(delo.cena)}/kos`
          : null,

        delo.cena_na_m2
          ? `${oblikujCeno(delo.cena_na_m2)}/m²`
          : null,

        delo.cena_na_m
          ? `${oblikujCeno(delo.cena_na_m)}/m`
          : null,
      ].filter(Boolean);

      return {
        id: delo.id,
        naziv: delo.naziv,
        opis: deliCene.join(" + "),
      };
    },
  );

  const { napaka, _vdelano, urediPostavko: urediPostavkoBesedilo, dodano, shranjeno, cas } =
    await searchParams;
  const vdelano = _vdelano === "da";
  const urejanaPostavkaId = Number(urediPostavkoBesedilo);
  const imaVeljavenIdZaUrejanje =
    Number.isInteger(urejanaPostavkaId) && urejanaPostavkaId > 0;

  const { data: urejanaPostavka } = imaVeljavenIdZaUrejanje
    ? await supabase
      .from("narocilo_postavka")
      .select(
        `
          id,
          kolicina,
          dolzina,
          sirina,
          opis_slike,
          opombe,
          mere_paspartuja,
          ogledalo,
          postavitev,
          postavka_okvir (okvir_id, vrstni_red),
          postavka_paspartu (paspartu_id, nacin_paspartu, vrstni_red),
          postavka_steklo (steklo_id),
          postavka_podokvir (je_podokvir, vrsta_podokvirja),
          postavka_dodatno_delo (
            id,
            dodatno_delo_id,
            naziv,
            opis,
            cena_enote
          )
        `,
      )
      .eq("id", urejanaPostavkaId)
      .eq("narocilo_id", dokumentId)
      .maybeSingle()
    : { data: null };

  const izbraniOkvirji = urejanaPostavka
    ? [...urejanaPostavka.postavka_okvir]
      .sort((a, b) => a.vrstni_red - b.vrstni_red)
      .map((okvir) => okvir.okvir_id)
      .filter((id): id is number => id !== null)
    : [];

  const urejeniPaspartuji = urejanaPostavka
    ? [...urejanaPostavka.postavka_paspartu].sort(
      (a, b) => a.vrstni_red - b.vrstni_red,
    )
    : [];

  const izbraniPaspartuji = urejeniPaspartuji
    .map((paspartu) => paspartu.paspartu_id)
    .filter((id): id is number => id !== null);

  const izbraniNaciniPaspartuja = urejeniPaspartuji.map((paspartu) =>
    paspartu.nacin_paspartu === "polozen" ? "polozen" as const : "vrezan" as const,
  );

  const izbranaDodatnaDela = urejanaPostavka
    ? urejanaPostavka.postavka_dodatno_delo
      .map((delo) => delo.dodatno_delo_id)
      .filter((id): id is number => id !== null)
    : [];

  const enkratnoDelo =
    urejanaPostavka
      ?.postavka_dodatno_delo
      ?.find(
        (delo) =>
          delo.dodatno_delo_id === null,
      ) ?? null;

  const steviloDodatnihIzbir =
    izbranaDodatnaDela.length +
    (enkratnoDelo ? 1 : 0) +
    (urejanaPostavka?.postavka_podokvir?.vrsta_podokvirja ? 1 : 0);

  const sporociloNapake =
    napaka === "neveljavni-podatki"
      ? "Preveri količino, dimenzije in izbrane materiale."
      : napaka === "shranjevanje"
        ? "Celotne postavke ni bilo mogoče shraniti."
        : null;

  const shraniPostavko = urejanaPostavka
    ? urediPostavko.bind(null, dokumentId, urejanaPostavka.id)
    : ustvariPostavko.bind(null, dokumentId);

  const inputClassName =
    "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none transition focus:border-slate-700 focus:ring-2 focus:ring-slate-200";
  return (
    <div className={vdelano ? "" : "min-h-screen bg-slate-100"}>
      {!vdelano && (
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
            <div>
              <p className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                {dokument.vrsta === "ponudba" ? "Ponudba" : "Naročilo"} #
                {dokument.id}
              </p>

              <h1 className="text-xl font-bold text-slate-900">
                {urejanaPostavka ? "Uredi postavko" : "Nova postavka"}
              </h1>
            </div>

            <Link
              href={`/dokumenti/${dokument.id}`}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Prekliči
            </Link>
          </div>
        </header>
      )}
      <section
        className={
          vdelano ? "" : "mx-auto max-w-7xl px-6 py-8"
        }
      >
        <div className="mb-3 flex flex-wrap items-baseline gap-x-3">
          <h2 className="text-lg font-bold text-slate-900">
            {urejanaPostavka
              ? `Urejanje postavke #${urejanaPostavka.id}`
              : "Nova postavka"}
          </h2>

          <p className="text-sm text-slate-600">
            Stranka: {dokument.stranka_naziv}
          </p>
        </div>

        {sporociloNapake && (
          <div
            role="alert"
            className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {sporociloNapake}
          </div>
        )}

        {napakaKatalogov ? (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-700"
          >
            Katalogov materialov ni bilo mogoče naložiti.
          </div>
        ) : (
          <FormularZEnterNavigacijo
            key={
              urejanaPostavka
                ? `urejanje-${urejanaPostavka.id}`
                : `nova-postavka-${dodano ?? ""}-${shranjeno ?? ""}-${cas ?? ""}`
            }
            action={shraniPostavko}
            className="space-y-3"
          >
            {vdelano && (
              <input
                type="hidden"
                name="vdelano"
                value="da"
              />
            )}

            <div className="space-y-3">
              <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-500">
                  1. Osnovni podatki
                </h3>

                <div className="grid gap-3 lg:grid-cols-12">
                  <div className="grid grid-cols-3 gap-3 lg:col-span-5">
                    <div>
                      <label
                        htmlFor="dolzina"
                        className="mb-1 block text-sm font-medium text-slate-700"
                      >
                        Dolžina (cm) *
                      </label>

                      <input
                        id="dolzina"
                        name="dolzina"
                        type="number"
                        min="0.1"
                        max="10000"
                        step="0.1"
                        defaultValue={urejanaPostavka?.dolzina}
                        required
                        className={inputClassName}
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="sirina"
                        className="mb-1 block text-sm font-medium text-slate-700"
                      >
                        Širina (cm) *
                      </label>

                      <input
                        id="sirina"
                        name="sirina"
                        type="number"
                        min="0.1"
                        max="10000"
                        step="0.1"
                        defaultValue={urejanaPostavka?.sirina}
                        required
                        className={inputClassName}
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="kolicina"
                        className="mb-1 block text-sm font-medium text-slate-700"
                      >
                        Količina *
                      </label>

                      <input
                        id="kolicina"
                        name="kolicina"
                        type="number"
                        min="1"
                        max="100"
                        step="1"
                        defaultValue={urejanaPostavka?.kolicina ?? 1}
                        required
                        className={inputClassName}
                      />
                    </div>
                  </div>

                  <div className="lg:col-span-3">
                    <label
                      htmlFor="opisSlike"
                      className="mb-1 block text-sm font-medium text-slate-700"
                    >
                      Opis slike
                    </label>

                    <input
                      id="opisSlike"
                      name="opisSlike"
                      type="text"
                      placeholder="Na primer: družinska fotografija"
                      defaultValue={urejanaPostavka?.opis_slike ?? ""}
                      className={inputClassName}
                    />
                  </div>

                  <div className="lg:col-span-4">
                    <label
                      htmlFor="opombe"
                      className="mb-1 block text-sm font-medium text-slate-700"
                    >
                      Opombe
                    </label>

                    <textarea
                      id="opombe"
                      name="opombe"
                      rows={1}
                      placeholder="Navodila za izdelavo"
                      defaultValue={urejanaPostavka?.opombe ?? ""}
                      className={inputClassName}
                    />
                  </div>
                </div>
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-500">
                  2. Materiali
                </h3>

                <IzbiraMaterialov
                  key={`materiali-${urejanaPostavka?.id ?? "nova"}`}
                  moznostiOkvirjev={moznostiOkvirjev}
                  moznostiPaspartujev={moznostiPaspartujev}
                  moznostiStekel={moznostiStekel}
                  privzetiOkvirIds={izbraniOkvirji}
                  privzetiPaspartuIds={izbraniPaspartuji}
                  privzetiNaciniPaspartuja={izbraniNaciniPaspartuja}
                  privzeteMerePaspartuja={urejanaPostavka?.mere_paspartuja ?? ""}
                  privzetoStekloId={urejanaPostavka?.postavka_steklo?.steklo_id ?? null}
                />
              </section>

              <ZlozljivRazdelek
                privzetoOdprt={steviloDodatnihIzbir > 0}
                privzetoSteviloIzbir={steviloDodatnihIzbir}
              >
                <fieldset>
                  <legend className="mb-2 text-sm font-semibold text-slate-900">
                    Izberi podokvir
                  </legend>

                  <div className="grid gap-3 md:grid-cols-4">
                    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                      <input
                        name="vrstaPodokvirja"
                        type="radio"
                        value=""
                        defaultChecked={
                          !urejanaPostavka
                            ?.postavka_podokvir
                            ?.vrsta_podokvirja
                        }
                        className="mt-0.5 h-4 w-4 border-slate-300"
                      />

                      <span className="block text-sm font-semibold text-slate-900">
                        Brez podokvirja
                      </span>
                    </label>

                    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                      <input
                        name="vrstaPodokvirja"
                        type="radio"
                        value="navadni"
                        defaultChecked={
                          urejanaPostavka
                            ?.postavka_podokvir
                            ?.vrsta_podokvirja === "navadni"
                        }
                        className="mt-0.5 h-4 w-4 border-slate-300"
                      />

                      <span>
                        <span className="block text-sm font-semibold text-slate-900">
                          Navadni podokvir
                        </span>

                        <span className="block text-sm text-slate-600">
                          8,00 €/m
                        </span>
                      </span>
                    </label>

                    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                      <input
                        name="vrstaPodokvirja"
                        type="radio"
                        value="po_narocilu"
                        defaultChecked={
                          urejanaPostavka
                            ?.postavka_podokvir
                            ?.vrsta_podokvirja === "po_narocilu"
                        }
                        className="mt-0.5 h-4 w-4 border-slate-300"
                      />

                      <span>
                        <span className="block text-sm font-semibold text-slate-900">
                          Podokvir po naročilu
                        </span>

                        <span className="block text-sm text-slate-600">
                          16,00 €/m
                        </span>
                      </span>
                    </label>

                    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                      <input
                        name="vrstaPodokvirja"
                        type="radio"
                        value="standardni"
                        defaultChecked={
                          urejanaPostavka
                            ?.postavka_podokvir
                            ?.vrsta_podokvirja === "standardni"
                        }
                        className="mt-0.5 h-4 w-4 border-slate-300"
                      />

                      <span>
                        <span className="block text-sm font-semibold text-slate-900">
                          Standardni podokvir
                        </span>

                        <span className="block text-sm text-slate-600">
                          15,00 €/m
                        </span>
                      </span>
                    </label>
                  </div>
                </fieldset>

                {napenjanjeSlike && (
                  <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                    <input
                      name="dodatnoDeloId"
                      type="checkbox"
                      value={napenjanjeSlike.id}
                      defaultChecked={
                        izbranaDodatnaDela.includes(
                          napenjanjeSlike.id,
                        )
                      }
                      className="mt-0.5 h-4 w-4 rounded border-slate-300"
                    />

                    <span>
                      <span className="block text-sm font-semibold text-slate-900">
                        {napenjanjeSlike.naziv}
                      </span>

                      <span className="block text-sm text-slate-600">
                        {napenjanjeSlike.cena_na_m2 !== null
                          ? `${oblikujCeno(
                            napenjanjeSlike.cena_na_m2,
                          )}/m²`
                          : "Cena ni določena"}
                      </span>
                    </span>
                  </label>
                )}

                <div className="mt-3">
                  {moznostiDodatnihDel.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      Dodatna dela niso na voljo.
                    </p>
                  ) : (
                    <IzbiraDodatnihDel
                      key={`dela-${urejanaPostavka?.id ?? "nova"}`}
                      moznosti={moznostiDodatnihDel}
                      privzetiIds={izbranaDodatnaDela}
                      privzetoEnkratnoDelo={enkratnoDelo}
                    />
                  )}
                </div>
              </ZlozljivRazdelek>
            </div>

            <div className="flex gap-3">
              <GumbShraniPostavko urejanje={Boolean(urejanaPostavka)} />

              {(!vdelano || urejanaPostavka) && (
                <Link
                  href={
                    vdelano
                      ? `/dokumenti/${dokument.id}#nova-postavka`
                      : `/dokumenti/${dokument.id}`
                  }
                  className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-center font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  {vdelano ? "Prekliči urejanje" : "Prekliči"}
                </Link>
              )}
            </div>
          </FormularZEnterNavigacijo>
        )}
      </section>
    </div>
  );
}
