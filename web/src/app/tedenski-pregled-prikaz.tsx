"use client";

import { differenceInCalendarDays, format, parseISO } from "date-fns";
import Link from "next/link";
import { useState, useTransition, type ReactNode } from "react";

import { MEJE_ZASEDENOSTI, razredZasedenosti } from "@/lib/zasedenost";

import { oznaciKotDokoncano } from "./dokumenti/oznaci-kot-dokoncano";

/** Polna zasedenost tedna (enaka meja kot v koledarju naročila). */
const KAPACITETA = MEJE_ZASEDENOSTI.oranzna;
const PRIKAZANIH_TEDNOV = 6;

export type NarociloVPregledu = {
    id: number;
    rok: string;
    stranka: string;
    slik: number;
    dokoncano: boolean;
};

export type TedenVPregledu = {
    kljuc: string;
    stevilka: number;
    cetrtek: string;
    jeTaTeden: boolean;
    dokoncano: number;
    vIzdelavi: number;
    narocila: NarociloVPregledu[];
};

type TedenskiPregledPrikazProps = {
    tedni: TedenVPregledu[];
    indeksTegaTedna: number;
    zamujena: NarociloVPregledu[];
    danes: string;
};

function kratekDatum(datum: string) {
    return format(parseISO(datum), "d. M.");
}

function besedaSlik(stevilo: number) {
    const ostanek = stevilo % 100;

    if (ostanek === 1) return "slika";
    if (ostanek === 2) return "sliki";
    if (ostanek === 3 || ostanek === 4) return "slike";
    return "slik";
}

function besedaNarocil(stevilo: number) {
    const ostanek = stevilo % 100;

    if (ostanek === 1) return "naročilo";
    if (ostanek === 2) return "naročili";
    if (ostanek === 3 || ostanek === 4) return "naročila";
    return "naročil";
}

function VrsticaNarocila({
    narocilo,
    desno,
    gumb,
}: {
    narocilo: NarociloVPregledu;
    desno: ReactNode;
    gumb?: ReactNode;
}) {
    return (
        <div className="grid min-w-[30rem] grid-cols-[4.5rem_minmax(0,1fr)_4.5rem_6.5rem_6.5rem] items-center gap-3 rounded-lg px-2 py-1.5 text-sm transition hover:bg-slate-50">
            <Link
                href={`/dokumenti/${narocilo.id}`}
                className="col-span-4 grid grid-cols-subgrid items-center py-0.5"
            >
                <span className="font-semibold text-slate-900">
                    #{narocilo.id}
                </span>
                <span className="truncate text-slate-700">
                    {narocilo.stranka}
                </span>
                <span className="text-right text-slate-700">
                    {narocilo.slik} {besedaSlik(narocilo.slik)}
                </span>
                <span className="text-right">{desno}</span>
            </Link>
            <span className="text-right">{gumb}</span>
        </div>
    );
}

export function TedenskiPregledPrikaz({
    tedni,
    indeksTegaTedna,
    zamujena,
    danes,
}: TedenskiPregledPrikazProps) {
    const najvecjiZacetek = Math.max(0, tedni.length - PRIKAZANIH_TEDNOV);

    // Privzeto: prejšnji teden, ta teden in 4 naslednji.
    const privzetiZacetek = Math.min(
        Math.max(0, indeksTegaTedna - 1),
        najvecjiZacetek,
    );

    const zacetek = privzetiZacetek;
    const [izbrani, setIzbrani] = useState(indeksTegaTedna);
    const [vObdelavi, setVObdelavi] = useState<number | null>(null);
    const [, zacniAkcijo] = useTransition();

    function oznaciDokoncano(narocilo: NarociloVPregledu) {
        const potrjeno = window.confirm(
            `Naročilo #${narocilo.id} bo označeno kot dokončano. Ali želiš nadaljevati?`,
        );

        if (!potrjeno) {
            return;
        }

        setVObdelavi(narocilo.id);

        zacniAkcijo(async () => {
            const odgovor = await oznaciKotDokoncano(narocilo.id);
            setVObdelavi(null);

            if (odgovor?.napaka) {
                window.alert(odgovor.napaka);
            }
        });
    }

    function gumbDokoncano(narocilo: NarociloVPregledu) {
        if (narocilo.dokoncano) {
            return null;
        }

        const vTeku = vObdelavi === narocilo.id;

        return (
            <button
                type="button"
                onClick={() => oznaciDokoncano(narocilo)}
                disabled={vObdelavi !== null}
                className="rounded-lg border border-green-300 bg-white px-2.5 py-1 text-xs font-semibold text-green-800 transition hover:bg-green-50 disabled:cursor-wait disabled:opacity-60"
            >
                {vTeku ? "Shranjujem ..." : "✓ Dokončano"}
            </button>
        );
    }

    const vidniTedni = tedni.slice(zacetek, zacetek + PRIKAZANIH_TEDNOV);

    // Merilo stolpcev: kapaciteta z nekaj rezerve ali največji teden.
    const merilo = Math.max(
        KAPACITETA * 1.2,
        ...vidniTedni.map((teden) => teden.dokoncano + teden.vIzdelavi),
    );

    const izbraniTeden = tedni[izbrani];
    const slikZamuja = zamujena.reduce((vsota, n) => vsota + n.slik, 0);

    return (
        <section className="mb-10 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="text-xl font-bold text-slate-900">
                        Zasedenost po tednih
                    </h2>
                    <p className="mt-1 text-sm text-slate-600">
                        Število slik po roku izdelave. Klikni teden za
                        seznam naročil.
                    </p>
                </div>
            </div>

            {/* Zamujena naročila */}
            {zamujena.length > 0 ? (
                <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4">
                    <p className="text-sm font-semibold text-red-900">
                        Zamuja: {zamujena.length}{" "}
                        {besedaNarocil(zamujena.length)} · {slikZamuja}{" "}
                        {besedaSlik(slikZamuja)}
                    </p>

                    <div className="mt-2 divide-y divide-red-100 overflow-x-auto">
                        {zamujena.map((narocilo) => {
                            const dni = differenceInCalendarDays(
                                parseISO(danes),
                                parseISO(narocilo.rok),
                            );

                            return (
                                <VrsticaNarocila
                                    key={narocilo.id}
                                    narocilo={narocilo}
                                    gumb={gumbDokoncano(narocilo)}
                                    desno={
                                        <span className="text-xs font-semibold text-red-800">
                                            rok {kratekDatum(narocilo.rok)}
                                            <br />
                                            {dni}{" "}
                                            {dni === 1 ? "dan" : dni === 2 ? "dneva" : "dni"}{" "}
                                            zamude
                                        </span>
                                    }
                                />
                            );
                        })}
                    </div>
                </div>
            ) : (
                <p className="mt-5 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-medium text-green-900">
                    Ni zamujenih naročil.
                </p>
            )}

            {/* Legenda */}
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600">
                <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-green-600" />
                    Dokončano
                </span>
                <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-sky-500" />
                    V izdelavi
                </span>
                <span className="flex items-center gap-1.5">
                    <span className="h-3 border-l-2 border-dashed border-slate-500" />
                    Kapaciteta {KAPACITETA} slik
                </span>
            </div>

            {/* Tedni */}
            <div className="mt-3 space-y-1">
                {vidniTedni.map((teden, indeks) => {
                    const indeksVSeznamu = zacetek + indeks;
                    const skupaj = teden.dokoncano + teden.vIzdelavi;
                    const jeIzbran = indeksVSeznamu === izbrani;

                    return (
                        <button
                            key={teden.kljuc}
                            type="button"
                            onClick={() => setIzbrani(indeksVSeznamu)}
                            aria-pressed={jeIzbran}
                            className={`grid w-full grid-cols-[7.5rem_minmax(0,1fr)_5.5rem] items-center gap-3 rounded-lg px-3 py-2 text-left transition ${
                                jeIzbran
                                    ? "bg-slate-100 ring-1 ring-slate-300"
                                    : "hover:bg-slate-50"
                            }`}
                        >
                            <span className="leading-tight">
                                <span className="block text-sm font-semibold text-slate-900">
                                    Teden {teden.stevilka}
                                    {teden.jeTaTeden && (
                                        <span className="ml-1.5 rounded bg-slate-900 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-white">
                                            zdaj
                                        </span>
                                    )}
                                </span>
                                <span className="text-xs text-slate-500">
                                    rok čet {kratekDatum(teden.cetrtek)}
                                </span>
                            </span>

                            <span className="relative flex h-5 overflow-hidden rounded bg-slate-100">
                                <span
                                    className="bg-green-600"
                                    style={{
                                        width: `${(teden.dokoncano / merilo) * 100}%`,
                                    }}
                                />
                                <span
                                    className="bg-sky-500"
                                    style={{
                                        width: `${(teden.vIzdelavi / merilo) * 100}%`,
                                    }}
                                />
                                <span
                                    aria-hidden="true"
                                    className="absolute inset-y-0 border-l-2 border-dashed border-slate-500"
                                    style={{
                                        left: `${(KAPACITETA / merilo) * 100}%`,
                                    }}
                                />
                            </span>

                            <span className="text-right">
                                <span
                                    className={`inline-block rounded-md px-2 py-0.5 text-xs font-semibold ${
                                        skupaj === 0
                                            ? "bg-slate-100 text-slate-500"
                                            : razredZasedenosti(skupaj)
                                    }`}
                                    title={`${teden.dokoncano} dokončanih od ${skupaj}`}
                                >
                                    {teden.dokoncano}/{skupaj}
                                </span>
                            </span>
                        </button>
                    );
                })}
            </div>

            {/* Naročila izbranega tedna */}
            {izbraniTeden && (
                <div className="mt-5 border-t border-slate-200 pt-4">
                    <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="text-sm font-semibold text-slate-900">
                            Teden {izbraniTeden.stevilka} · rok čet{" "}
                            {kratekDatum(izbraniTeden.cetrtek)}
                        </h3>
                        <p className="text-xs text-slate-500">
                            {izbraniTeden.dokoncano} dokončanih ·{" "}
                            {izbraniTeden.vIzdelavi} v izdelavi
                        </p>
                    </div>

                    {izbraniTeden.narocila.length === 0 ? (
                        <p className="px-2 py-3 text-sm text-slate-500">
                            Za ta teden ni naročil.
                        </p>
                    ) : (
                        <div className="divide-y divide-slate-100 overflow-x-auto">
                            {izbraniTeden.narocila.map((narocilo) => {
                                const zamuja =
                                    !narocilo.dokoncano &&
                                    narocilo.rok < danes;

                                return (
                                    <VrsticaNarocila
                                        key={narocilo.id}
                                        narocilo={narocilo}
                                        gumb={gumbDokoncano(narocilo)}
                                        desno={
                                            <span
                                                className={`inline-block rounded-md px-2 py-0.5 text-xs font-semibold ${
                                                    narocilo.dokoncano
                                                        ? "bg-green-100 text-green-900"
                                                        : zamuja
                                                            ? "bg-red-100 text-red-900"
                                                            : "bg-sky-100 text-sky-900"
                                                }`}
                                            >
                                                {narocilo.dokoncano
                                                    ? "Dokončano"
                                                    : zamuja
                                                        ? "Zamuja"
                                                        : "V izdelavi"}
                                            </span>
                                        }
                                    />
                                );
                            })}
                        </div>
                    )}
                </div>
            )}
        </section>
    );
}
