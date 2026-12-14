import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database.types";

import {
  spremeniPlacano,
  spremeniPopust,
  shraniStranko,
  spremeniSalonPrevzema,
  spremeniRokIzdelave,
} from "./actions";

import { PlaciloInPopust } from "./placano-checkbox";
import { izbrisiPostavko } from "./brisanje-postavke";
import { GumbIzbrisiPostavko } from "./gumb-izbrisi-postavko";

import NovaPostavkaPage from "./postavke/nova/page";

import { PotrditevPostavke } from "./potrditev-postavke";
import { UrejanjeStranke } from "./urejanje-stranke";

import { IzbiraSalona } from "./izbira-salona";
import { KoledarRoka } from "./koledar-roka";
import { GumbNatisniNeposredno } from "./natisni/gumb-natisni-neposredno";
import { ustvariPrazenDokument } from "../ustvari-prazen-dokument";
import { GumbUstvariDokument } from "../gumb-dodaj-narocilo-ponudbo";

import { format, parseISO, startOfWeek, addDays } from "date-fns";

type StatusDokumenta =
  Database["public"]["Enums"]["status_prodajnega_dokumenta"];

const naziviStatusov: Record<StatusDokumenta, string> = {
  osnutek: "Osnutek",
  poslano_v_pregled: "Poslano v pregled",
  zavrnjeno: "Zavrnjeno",
  potrjeno: "Potrjeno",
  v_izdelavi: "V izdelavi",
  dokoncano: "Dokončano",
  rocno_zaprto: "Ročno zaprto",
  preklicano: "Preklicano",
};

function oblikujDatum(datum: string) {
  return new Intl.DateTimeFormat("sl-SI").format(
    new Date(`${datum}T00:00:00`),
  );
}

function oblikujZnesek(znesek: number) {
  return new Intl.NumberFormat("sl-SI", {
    style: "currency",
    currency: "EUR",
  }).format(znesek);
}

type DokumentPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    napaka?: string;
    urediPostavko?: string;
    dodano?: string;
    shranjeno?: string;
    cas?: string;
  }>;
};

export default async function DokumentPage({
  params,
  searchParams,
}: DokumentPageProps) {
  const { id } = await params;
  const dokumentId = Number(id);

  if (!Number.isInteger(dokumentId) || dokumentId <= 0) {
    notFound();
  }

  const { dodano, shranjeno, cas } = await searchParams;
  const potrjenaPostavkaId = Number(dodano ?? shranjeno);

  const supabase = await createClient();

  const { data: podatkiZetona, error: napakaZetona } =
    await supabase.auth.getClaims();

  if (napakaZetona || !podatkiZetona?.claims?.sub) {
    redirect("/prijava");
  }

  const { data: uporabniskaVloga, error: napakaVloge } =
    await supabase.rpc("trenutna_uporabniska_vloga");

  if (napakaVloge || !uporabniskaVloga) {
    redirect("/");
  }

  const jePartner = uporabniskaVloga === "partner";

  const { data: dokument, error: napakaDokumenta } = await supabase
    .from("narocilo")
    .select(
      "id, datum_sprejema, rok_izdelave, stranka_id, stranka_naziv, stranka_telefonska_stevilka, stranka_email, stranka_hisni_naslov, vrsta, status, popust, doplacilo_nujnost, placano, salon_prevzema, skupni_znesek, izdal_ime",
    )
    .eq("id", dokumentId)
    .maybeSingle();

  if (napakaDokumenta || !dokument) {
    notFound();
  }

  const jeDokumentZakljucen = [
    "dokoncano",
    "rocno_zaprto",
    "preklicano",
  ].includes(dokument.status);

  const lahkoUrejaPostavke = jePartner
    ? dokument.vrsta === "ponudba" &&
    ["osnutek", "zavrnjeno"].includes(dokument.status)
    : !jeDokumentZakljucen;

  const { data: postavke, error: napakaPostavk } = await supabase
    .from("narocilo_postavka")
    .select(
      `
    id,
    kolicina,
    dolzina,
    sirina,
    opis_slike,
    ogledalo,
    opombe,
    mere_paspartuja,
    cena_postavke,
    vrstni_red,
    postavka_okvir (
      id,
      vzorec,
      barva,
      okvir (naziv_barve),
      sirina_okvirja,
      cena_okvirja,
      vrstni_red
    ),
    postavka_steklo (
      id,
      naziv,
      cena_stekla,
      steklo (oznaka)
    ),
    postavka_paspartu (
      id,
      oznaka,
      barva,
      dodatni_opis,
      cena_paspartuja,
      nacin_paspartu,
      vrstni_red
    ),
    postavka_podokvir (
      id,
      je_podokvir,
      podokvir_dolzina,
      podokvir_sirina,
      cena_podokvirja
    ),
    postavka_dodatno_delo (
      id,
      dodatno_delo_id,
      naziv,
      nacin_obracuna,
      kolicina,
      cena_enote,
      skupna_cena,
      osnovna_cena,
      cena_na_m2,
      cena_na_m,
      izracunana_povrsina,
      izracunan_obseg,
      vrstni_red
    )
  `,
    )
    .eq("narocilo_id", dokumentId)
    .order("vrstni_red");

  const { data: stranke } = !jePartner
    ? await supabase
      .from("stranka")
      .select(
        "id, naziv, telefonska_stevilka, email, hisni_naslov, naziv_podjetja, davcna_stevilka, davcni_zavezanec",
      )
      .order("naziv")
    : { data: [] };
  if (napakaDokumenta || !dokument) {
    notFound();
  }

  function oblikujMero(mera: number | null) {
    if (mera === null) {
      return "—";
    }

    return new Intl.NumberFormat("sl-SI", {
      maximumFractionDigits: 1,
    }).format(mera);
  }

  const steviloSlikNarocila =
    postavke?.reduce(
      (vsota, postavka) =>
        vsota + postavka.kolicina,
      0,
    ) ?? 0;

  // Enak izračun kot v bazi: vsota cen postavk pred popustom in doplačilom za nujnost.
  const cenaBrezPopusta =
    postavke?.reduce(
      (vsota, postavka) => vsota + postavka.cena_postavke,
      0,
    ) ?? 0;

  const { data: narocilaZaKoledar } =
    await supabase
      .from("narocilo")
      .select(`
      id,
      rok_izdelave,
      narocilo_postavka (
        kolicina
      )
    `)
      .eq("vrsta", "narocilo")
      .eq("status", "v_izdelavi")
      .not("rok_izdelave", "is", null)
      .neq("id", dokument.id);

  const zasedenost: Record<string, number> = {};

  for (const narocilo of narocilaZaKoledar ?? []) {
    if (!narocilo.rok_izdelave) {
      continue;
    }

    const datumRoka = parseISO(narocilo.rok_izdelave);

    const ponedeljek = startOfWeek(datumRoka, {
      weekStartsOn: 1,
    });

    const cetrtek = addDays(ponedeljek, 3);

    const kljucTedna = format(
      cetrtek,
      "yyyy-MM-dd",
    );

    const steviloSlik =
      narocilo.narocilo_postavka.reduce(
        (
          vsota: number,
          postavka: { kolicina: number },
        ) => vsota + postavka.kolicina,
        0,
      );

    zasedenost[kljucTedna] =
      (zasedenost[kljucTedna] ?? 0) +
      steviloSlik;
  }

  return (
    <main className="min-h-screen bg-slate-100">
      <header className="sticky top-0 z-50 border-b border-slate-200 bg-white shadow-sm">
        <div className="mx-auto flex w-full max-w-[1600px] items-center justify-between px-4 py-2.5 xl:px-6">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Okviri V
            </p>

            <h1 className="text-xl font-bold text-slate-900">
              {dokument.vrsta === "ponudba"
                ? "Ponudba"
                : "Naročilo"}{" "}
              #{dokument.id}
            </h1>

            <p className="mt-1 text-sm text-slate-600">
              {dokument.stranka_naziv}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <GumbNatisniNeposredno
              dokumentId={dokument.id}
              trenutniRok={dokument.rok_izdelave}
              lahkoDolociDatum={!jePartner && !jeDokumentZakljucen}
              datumSprejema={dokument.datum_sprejema}
              zasedenost={zasedenost}
              steviloSlikNarocila={steviloSlikNarocila}
              imaStranko={dokument.stranka_id !== null}
            />

            {/* Nov dokument iste vrste (partner lahko ustvari samo ponudbo) */}
            {(!jePartner || dokument.vrsta === "ponudba") && (
              <form
                action={ustvariPrazenDokument.bind(
                  null,
                  dokument.vrsta,
                )}
              >
                <GumbUstvariDokument
                  majhen
                  naziv={
                    dokument.vrsta === "ponudba"
                      ? "+ Nova ponudba"
                      : "+ Novo naročilo"
                  }
                  nazivMedShranjevanjem={
                    dokument.vrsta === "ponudba"
                      ? "Ustvarjam ponudbo ..."
                      : "Ustvarjam naročilo ..."
                  }
                />
              </form>
            )}

            <Link
              href={
                dokument.vrsta === "ponudba"
                  ? "/dokumenti?vrsta=ponudba"
                  : "/dokumenti?vrsta=narocilo"
              }
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Nazaj na dokumente
            </Link>
          </div>
        </div>
      </header>

      <section className="mx-auto w-full max-w-[1600px] space-y-4 px-4 py-4 xl:px-6">
        <div className="grid gap-4 lg:grid-cols-3">
          <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Dokument
            </h2>

            <dl className="mt-2 space-y-1">
              <div className="flex justify-between gap-4">
                <dt className="text-sm text-slate-600">Status</dt>
                <dd className="text-sm font-medium text-slate-900">
                  {naziviStatusov[dokument.status]}
                </dd>
              </div>

              <div className="flex justify-between gap-4">
                <dt className="text-sm text-slate-600">Datum sprejema</dt>
                <dd className="text-sm font-medium text-slate-900">
                  {oblikujDatum(dokument.datum_sprejema)}
                </dd>
              </div>

              <div className="flex items-start justify-between gap-4">
                <dt className="pt-2 text-sm text-slate-600">
                  Rok izdelave
                </dt>

                <dd>
                  {!jePartner ? (
                    <KoledarRoka
                      key={dokument.rok_izdelave ?? "brez-roka"}
                      trenutniRok={dokument.rok_izdelave}
                      datumSprejema={dokument.datum_sprejema}
                      zasedenost={zasedenost}
                      steviloSlikNarocila={steviloSlikNarocila}
                      action={spremeniRokIzdelave.bind(
                        null,
                        dokument.id,
                      )}
                    />
                  ) : (
                    <span className="text-sm font-medium text-slate-900">
                      {dokument.rok_izdelave
                        ? oblikujDatum(dokument.rok_izdelave)
                        : "—"}
                    </span>
                  )}
                </dd>
              </div>

              {dokument.vrsta === "narocilo" && (
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-sm text-slate-600">Salon prevzema</dt>
                  <dd className="text-sm font-medium text-slate-900">
                    {!jePartner ? (
                      <IzbiraSalona
                        key={dokument.salon_prevzema}
                        salonPrevzema={
                          dokument.salon_prevzema as "ljubljana" | "bevke"
                        }
                        action={spremeniSalonPrevzema.bind(null, dokument.id)}
                      />
                    ) : (
                      dokument.salon_prevzema === "bevke" ? "Bevke" : "Ljubljana"
                    )}
                  </dd>
                </div>
              )}

              <div className="flex justify-between gap-4">
                <dt className="text-sm text-slate-600">Izdal</dt>
                <dd className="text-sm font-medium text-slate-900">
                  {dokument.izdal_ime}
                </dd>
              </div>
            </dl>
          </article>

          <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Stranka
            </h2>

            <div className="mt-2 space-y-0.5 text-sm">
              <p className="font-semibold text-slate-900">
                {dokument.stranka_naziv}
              </p>
              {dokument.stranka_telefonska_stevilka && (
                <p className="text-slate-600">{dokument.stranka_telefonska_stevilka}</p>
              )}
              {dokument.stranka_email && (
                <p className="text-slate-600">{dokument.stranka_email}</p>
              )}
              {dokument.stranka_hisni_naslov && (
                <p className="text-slate-600">{dokument.stranka_hisni_naslov}</p>
              )}
            </div>

            <UrejanjeStranke
              key={`${dokument.stranka_naziv}-${dokument.stranka_telefonska_stevilka ?? ""}`}
              stranke={stranke ?? []}
              action={shraniStranko.bind(
                null,
                dokument.id,
              )}
            />

          </article>

          <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Skupaj
            </h2>

            <p className="mt-2 text-3xl font-bold text-slate-900">
              {oblikujZnesek(dokument.skupni_znesek)}
            </p>
            {(dokument.popust > 0 || (dokument.doplacilo_nujnost ?? 0) > 0) && postavke && (
              <p className="mt-2 text-sm text-slate-600">
                {(dokument.doplacilo_nujnost ?? 0) > 0 ? "Osnovna cena" : "Brez popusta"}:{" "}
                <span className="font-semibold text-slate-900">
                  {oblikujZnesek(cenaBrezPopusta)}
                </span>
              </p>
            )}
            <p className="mt-1 text-sm text-slate-600">
              Popust: {dokument.popust} %
            </p>
            {(dokument.doplacilo_nujnost ?? 0) > 0 && (
              <p className="mt-1 text-sm font-medium text-amber-700">
                Nujna izdelava: +{dokument.doplacilo_nujnost} %
                {(dokument.doplacilo_nujnost ?? 0) >= 30
                  ? " (rok na dan sprejema)"
                  : " (rok do 3 dni od sprejema)"}
              </p>
            )}
            {!jePartner && (
              <PlaciloInPopust
                placano={dokument.placano}
                popust={dokument.popust}
                actionPlacano={spremeniPlacano.bind(
                  null,
                  dokument.id,
                )}
                actionPopust={spremeniPopust.bind(
                  null,
                  dokument.id,
                )}
              />
            )}
          </article>
        </div>

        {lahkoUrejaPostavke && (
          <section
            id="nova-postavka"
            className="rounded-2xl border border-slate-200 bg-slate-50 p-3 shadow-sm sm:p-4"
          >
            <NovaPostavkaPage
              params={Promise.resolve({
                id: String(dokument.id),
              })}
              searchParams={searchParams.then((vrednosti) => ({
                ...vrednosti,
                _vdelano: "da",
              }))}
            />
          </section>
        )}

        <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-200 p-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                Postavke
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Slike, dimenzije in izbrani materiali.
              </p>
            </div>
            {lahkoUrejaPostavke && (
              <a
                href="#nova-postavka"
                className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-center font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Dodaj postavko zgoraj
              </a>
            )}
          </div>

          {napakaPostavk ? (
            <div className="p-6 text-red-700">
              Postavk ni bilo mogoče naložiti.
            </div>
          ) : postavke.length === 0 ? (
            <div className="p-10 text-center">
              <h3 className="font-semibold text-slate-900">
                Dokument še nima postavk
              </h3>
              <p className="mt-2 text-sm text-slate-600">
                Dodaj prvo sliko in njene dimenzije.
              </p>
            </div>
          ) : (
            <div className="w-full overflow-hidden rounded-b-2xl">
              <table className="w-full table-fixed border-collapse text-left text-sm text-slate-900">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
                    <th className="w-[4%] border-b border-r border-slate-200 last:border-r-0 px-1.5 py-2">
                      ID
                    </th>

                    <th className="w-[4%] border-b border-r border-slate-200 last:border-r-0 px-1.5 py-2">
                      Kol.
                    </th>

                    <th className="w-[6%] border-b border-r border-slate-200 last:border-r-0 px-1.5 py-2">
                      Dolžina
                    </th>

                    <th className="w-[6%] border-b border-r border-slate-200 last:border-r-0 px-1.5 py-2">
                      Širina
                    </th>

                    <th className="w-[16%] border-b border-r border-slate-200 last:border-r-0 px-1.5 py-2">
                      Okvirji
                    </th>

                    <th className="w-[9%] border-b border-r border-slate-200 last:border-r-0 px-1.5 py-2">
                      Podokvir
                    </th>

                    <th className="w-[12%] border-b border-r border-slate-200 last:border-r-0 px-1.5 py-2">
                      Paspartu
                    </th>

                    <th className="w-[9%] border-b border-r border-slate-200 last:border-r-0 px-1.5 py-2">
                      Steklo
                    </th>

                    <th className="w-[8%] border-b border-r border-slate-200 last:border-r-0 px-1.5 py-2">
                      Opis
                    </th>

                    <th className="w-[9%] border-b border-r border-slate-200 last:border-r-0 px-1.5 py-2">
                      Opombe
                    </th>

                    <th className="w-[5%] border-b border-r border-slate-200 last:border-r-0 px-1.5 py-2 text-right">
                      Cena
                    </th>

                    <th className="w-[9%] border-b border-slate-200 px-3 py-3 text-right">
                      Dejanja
                    </th>
                  </tr>
                </thead>

                <tbody className="text-slate-900">
                  {postavke.map((postavka) => {
                    const okvirji = [
                      ...postavka.postavka_okvir,
                    ].sort(
                      (prvi, drugi) =>
                        prvi.vrstni_red - drugi.vrstni_red,
                    );

                    const paspartuji = [
                      ...postavka.postavka_paspartu,
                    ].sort(
                      (prvi, drugi) =>
                        prvi.vrstni_red - drugi.vrstni_red,
                    );

                    const dodatnaDela = [
                      ...postavka.postavka_dodatno_delo,
                    ].sort(
                      (prvo, drugo) =>
                        prvo.vrstni_red - drugo.vrstni_red,
                    );

                    return (
                      <tr
                        key={postavka.id}
                        id={`postavka-${postavka.id}`}
                        className={
                          postavka.id === potrjenaPostavkaId
                            ? "bg-green-100 align-top text-slate-900"
                            : "align-top text-slate-900 hover:bg-slate-50"
                        }
                      >
                        <td className="border-b border-r border-slate-200 px-3 py-4 last:border-r-0">
                          {postavka.id}
                        </td>

                        <td className="border-b border-r border-slate-200 px-3 py-4 last:border-r-0">
                          {postavka.kolicina}
                        </td>

                        <td className="border-b border-r border-slate-200 px-3 py-4 last:border-r-0">
                          {oblikujMero(postavka.dolzina)}
                        </td>

                        <td className="border-b border-r border-slate-200 px-3 py-4 last:border-r-0">
                          {oblikujMero(postavka.sirina)}
                        </td>

                        <td className="border-b border-r border-slate-200 px-3 py-4 last:border-r-0">
                          {okvirji.length > 0 ? (
                            <div className="space-y-2">
                              {okvirji.map((okvir) => (
                                <p key={okvir.id}>
                                  {[
                                    okvir.vzorec,
                                    okvir.okvir?.naziv_barve ?? okvir.barva,
                                  ]
                                    .filter(Boolean)
                                    .join(" – ")}
                                </p>
                              ))}

                            </div>
                          ) : postavka.ogledalo ? (
                            "Ogledalo"
                          ) : (
                            "—"
                          )}
                        </td>

                        <td className="border-b border-r border-slate-200 px-3 py-4 last:border-r-0">
                          {postavka.postavka_podokvir?.je_podokvir ? (
                            <span>
                              {postavka.postavka_podokvir.podokvir_dolzina ?? "—"}
                              {" × "}
                              {postavka.postavka_podokvir.podokvir_sirina ?? "—"}
                              {" cm"}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>

                        <td className="border-b border-r border-slate-200 px-3 py-4 last:border-r-0">
                          {paspartuji.length > 0 ? (
                            <div className="space-y-2">
                              {paspartuji.map((paspartu) => (
                                <p key={paspartu.id}>
                                  <span className="mr-1 font-bold text-slate-900">
                                    {paspartu.nacin_paspartu ===
                                      "polozen"
                                      ? "○"
                                      : "□"}
                                  </span>

                                  {[
                                    paspartu.oznaka,
                                    paspartu.barva,
                                  ]
                                    .filter(Boolean)
                                    .join(" – ")}
                                </p>
                              ))}
                              {postavka.mere_paspartuja && (
                                <p className="mt-2 text-xs text-slate-600">
                                  Širina: {postavka.mere_paspartuja} cm
                                </p>
                              )}
                            </div>
                          ) : (
                            "—"
                          )}
                        </td>

                        <td className="border-b border-r border-slate-200 px-3 py-4 last:border-r-0">
                          {postavka.postavka_steklo ? (
                            [
                              postavka.postavka_steklo.steklo?.oznaka,
                              postavka.postavka_steklo.naziv,
                            ].filter(Boolean).join(" - ")
                          ) : (
                            "—"
                          )}
                        </td>

                        <td className="border-b border-r border-slate-200 px-3 py-4 last:border-r-0">
                          {postavka.opis_slike ?? "—"}
                        </td>

                        <td className="border-b border-r border-slate-200 px-3 py-4 last:border-r-0">
                          <p>{postavka.opombe ?? "—"}</p>

                          {dodatnaDela.length > 0 && (
                            <div className="mt-2 space-y-2 border-t border-slate-200 pt-2">
                              {dodatnaDela.map((delo) => (
                                <p key={delo.id}>{delo.naziv}</p>
                              ))}
                            </div>
                          )}
                        </td>

                        <td className="border border-slate-300 px-1.5 py-2.5 text-right font-semibold whitespace-nowrap">
                          {oblikujZnesek(
                            postavka.cena_postavke,
                          )}
                        </td>

                        <td className="border border-slate-300 px-1.5 py-2.5">
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            <Link
                              href={`/dokumenti/${dokument.id}?urediPostavko=${postavka.id}#nova-postavka`}
                              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 transition hover:border-slate-400 hover:bg-slate-50"
                            >
                              Uredi
                            </Link>

                            <GumbIzbrisiPostavko
                              action={izbrisiPostavko.bind(
                                null,
                                dokument.id,
                                postavka.id,
                              )}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </section>
      {postavke?.some((postavka) => postavka.id === potrjenaPostavkaId) && (
        <PotrditevPostavke
          key={`${potrjenaPostavkaId}-${cas ?? ""}`}
          postavkaId={potrjenaPostavkaId}
          dodana={Boolean(dodano)}
        />
      )}
    </main >
  );
}
