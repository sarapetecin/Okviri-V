
import Link from "next/link";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

import { izbrisiMaterial } from "../actions";
import { GumbIzbrisiMaterial } from "../gumb-izbrisi-material";

type PaspartujiPageProps = {
    searchParams: Promise<{
        iskanje?: string;
        napaka?: string;
        uspeh?: string;
    }>;
};

function oblikujCeno(znesek: number | null) {
    if (znesek === null) {
        return "—";
    }

    return new Intl.NumberFormat("sl-SI", {
        style: "currency",
        currency: "EUR",
    }).format(znesek);
}

function oblikujDimenzijo(vrednost: number | null) {
    return vrednost === null ? "—" : `${vrednost} mm`;
}

export default async function PaspartujiPage({
    searchParams,
}: PaspartujiPageProps) {
    const {
        iskanje = "",
        napaka,
        uspeh,
    } = await searchParams;

    const iskaniNiz = iskanje.trim();

    const supabase = await createClient();

    const { data: podatkiZetona, error: napakaZetona } =
        await supabase.auth.getClaims();

    if (napakaZetona || !podatkiZetona?.claims?.sub) {
        redirect("/prijava");
    }

    let poizvedba = supabase
        .from("paspartu")
        .select(`
            id,
            naziv,
            barva,
            sirina,
            dolzina,
            prodajna_cena,
            nabavna_cena,
            na_prodaj,
            dobavitelj:dobavitelj_id (
                naziv
            )
        `)
        .order("naziv");

    if (iskaniNiz) {
        const varnoIskanje = iskaniNiz.replaceAll(",", " ");

        poizvedba = poizvedba.or(
            `naziv.ilike.%${varnoIskanje}%,barva.ilike.%${varnoIskanje}%`,
        );
    }

    const { data: paspartuji, error } = await poizvedba;

    const sporociloNapake =
        napaka === "brisanje"
            ? "Paspartuja ni bilo mogoče izbrisati."
            : null;

    const sporociloUspeha =
        uspeh === "izbrisano"
            ? "Paspartu je bil izbrisan iz kataloga."
            : null;

    return (
        <main className="min-h-screen bg-slate-100">
            <header className="border-b border-slate-200 bg-white">
                <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
                    <div>
                        <p className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                            Materiali
                        </p>
                        <h1 className="text-xl font-bold text-slate-900">
                            Paspartuji
                        </h1>
                    </div>

                    <Link
                        href="/materiali"
                        className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                    >
                        Nazaj na katalog
                    </Link>
                </div>
            </header>

            <section className="mx-auto max-w-7xl px-6 py-10">
                <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                    <div>
                        <h2 className="text-3xl font-bold text-slate-900">
                            Pregled paspartujev
                        </h2>
                        <p className="mt-2 text-slate-600">
                            V katalogu je {paspartuji?.length ?? 0} paspartujev.
                        </p>
                    </div>

                    <Link
                        href="/materiali/paspartuji/nov"
                        className="rounded-lg bg-slate-900 px-5 py-2.5 text-center font-semibold text-white transition hover:bg-slate-700"
                    >
                        Dodaj paspartu
                    </Link>
                </div>

                {sporociloNapake && (
                    <div
                        role="alert"
                        className="mb-6 rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700"
                    >
                        {sporociloNapake}
                    </div>
                )}

                {sporociloUspeha && (
                    <div
                        role="status"
                        className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-700"
                    >
                        {sporociloUspeha}
                    </div>
                )}

                <form className="mb-6 flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row">
                    <input
                        name="iskanje"
                        type="search"
                        defaultValue={iskaniNiz}
                        placeholder="Poišči po nazivu ali barvi"
                        className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-slate-900 outline-none focus:border-slate-700 focus:ring-2 focus:ring-slate-200"
                    />

                    <button
                        type="submit"
                        className="rounded-lg bg-slate-900 px-5 py-2.5 font-semibold text-white"
                    >
                        Poišči
                    </button>

                    {iskaniNiz && (
                        <Link
                            href="/materiali/paspartuji"
                            className="rounded-lg border border-slate-300 px-5 py-2.5 text-center font-medium text-slate-700"
                        >
                            Počisti
                        </Link>
                    )}
                </form>

                {error ? (
                    <div
                        role="alert"
                        className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-700"
                    >
                        Paspartujev ni bilo mogoče naložiti.
                    </div>
                ) : paspartuji?.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
                        <h3 className="font-semibold text-slate-900">
                            Ni najdenih paspartujev
                        </h3>
                    </div>
                ) : (
                    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left">
                                <thead className="border-b border-slate-200 bg-slate-50">
                                    <tr>
                                        <th className="px-4 py-3 text-sm font-semibold text-slate-700">
                                            Naziv
                                        </th>
                                        <th className="px-4 py-3 text-sm font-semibold text-slate-700">
                                            Barva
                                        </th>
                                        <th className="px-4 py-3 text-sm font-semibold text-slate-700">
                                            Dimenzije
                                        </th>
                                        <th className="px-4 py-3 text-right text-sm font-semibold text-slate-700">
                                            Prodajna cena
                                        </th>
                                        <th className="px-4 py-3 text-right text-sm font-semibold text-slate-700">
                                            Nabavna cena
                                        </th>
                                        <th className="px-4 py-3 text-sm font-semibold text-slate-700">
                                            Dobavitelj
                                        </th>
                                        <th className="px-4 py-3 text-sm font-semibold text-slate-700">
                                            Status
                                        </th>
                                        <th className="px-4 py-3 text-right text-sm font-semibold text-slate-700">
                                            Dejanja
                                        </th>
                                    </tr>
                                </thead>

                                <tbody className="divide-y divide-slate-200">
                                    {(paspartuji ?? []).map((paspartu) => (
                                        <tr
                                            key={paspartu.id}
                                            className="hover:bg-slate-50"
                                        >
                                            <td className="px-4 py-3 font-medium text-slate-900">
                                                {paspartu.naziv}
                                            </td>

                                            <td className="px-4 py-3 text-sm text-slate-700">
                                                {paspartu.barva ?? "—"}
                                            </td>

                                            <td className="px-4 py-3 text-sm text-slate-700">
                                                {oblikujDimenzijo(paspartu.sirina)}
                                                {" × "}
                                                {oblikujDimenzijo(paspartu.dolzina)}
                                            </td>

                                            <td className="px-4 py-3 text-right text-sm font-medium text-slate-900">
                                                {oblikujCeno(paspartu.prodajna_cena)}
                                            </td>

                                            <td className="px-4 py-3 text-right text-sm text-slate-600">
                                                {oblikujCeno(paspartu.nabavna_cena)}
                                            </td>

                                            <td className="px-4 py-3 text-sm text-slate-700">
                                                {paspartu.dobavitelj?.naziv ?? "—"}
                                            </td>

                                            <td className="px-4 py-3">
                                                <span
                                                    className={
                                                        paspartu.na_prodaj
                                                            ? "rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800"
                                                            : "rounded-full bg-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700"
                                                    }
                                                >
                                                    {paspartu.na_prodaj
                                                        ? "Na prodaj"
                                                        : "Neaktiven"}
                                                </span>
                                            </td>

                                            <td className="px-4 py-3">
                                                <div className="flex justify-end gap-2">
                                                    <Link
                                                        href={`/materiali/paspartuji/${paspartu.id}/uredi`}
                                                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                                                    >
                                                        Uredi
                                                    </Link>

                                                    <GumbIzbrisiMaterial
                                                        naziv={paspartu.naziv}
                                                        action={izbrisiMaterial.bind(
                                                            null,
                                                            "paspartu",
                                                            paspartu.id,
                                                        )}
                                                    />
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </section>
        </main>
    );
}
