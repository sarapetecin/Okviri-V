"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";

import { odjava } from "./actions";

export type PovezavaNavigacije = {
    naziv: string;
    href: string;
};

type NavigacijaMeniProps = {
    povezave: PovezavaNavigacije[];
    uporabniskoIme: string;
    pravica: string;
};

function jeAktivna(
    href: string,
    pathname: string,
    vrsta: string | null,
) {
    const [pot, poizvedba] = href.split("?");

    if (pot === "/") {
        return pathname === "/";
    }

    if (poizvedba) {
        const zelenaVrsta = new URLSearchParams(poizvedba).get("vrsta");
        return pathname === pot && vrsta === zelenaVrsta;
    }

    return pathname === pot || pathname.startsWith(`${pot}/`);
}

export function NavigacijaMeni({
    povezave,
    uporabniskoIme,
    pravica,
}: NavigacijaMeniProps) {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const vrsta = searchParams.get("vrsta");
    const [odprt, setOdprt] = useState(false);

    const razredPovezave = (aktivna: boolean) =>
        aktivna
            ? "rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white"
            : "rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-900";

    return (
        <nav className="border-b border-slate-200 bg-white print:hidden">
            <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-3">
                <Link
                    href="/"
                    className="shrink-0 text-sm font-bold uppercase tracking-wider text-slate-900"
                >
                    Okviri V
                </Link>

                {/* Povezave na večjih zaslonih */}
                <ul className="hidden flex-1 items-center gap-1 md:flex">
                    {povezave.map((povezava) => {
                        const aktivna = jeAktivna(
                            povezava.href,
                            pathname,
                            vrsta,
                        );

                        return (
                            <li key={povezava.href}>
                                <Link
                                    href={povezava.href}
                                    aria-current={aktivna ? "page" : undefined}
                                    className={razredPovezave(aktivna)}
                                >
                                    {povezava.naziv}
                                </Link>
                            </li>
                        );
                    })}
                </ul>

                <div className="hidden items-center gap-4 md:flex">
                    <div className="text-right leading-tight">
                        <p className="text-sm font-medium text-slate-900">
                            {uporabniskoIme}
                        </p>
                        <p className="text-xs text-slate-500">{pravica}</p>
                    </div>

                    <form action={odjava}>
                        <button
                            type="submit"
                            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                        >
                            Odjava
                        </button>
                    </form>
                </div>

                {/* Gumb za meni na telefonu */}
                <button
                    type="button"
                    onClick={() => setOdprt((jeOdprt) => !jeOdprt)}
                    aria-expanded={odprt}
                    aria-controls="mobilni-meni"
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 md:hidden"
                >
                    {odprt ? "Zapri" : "Meni"}
                </button>
            </div>

            {odprt && (
                <div
                    id="mobilni-meni"
                    className="border-t border-slate-200 px-6 py-3 md:hidden"
                >
                    <ul className="flex flex-col gap-1">
                        {povezave.map((povezava) => {
                            const aktivna = jeAktivna(
                                povezava.href,
                                pathname,
                                vrsta,
                            );

                            return (
                                <li key={povezava.href}>
                                    <Link
                                        href={povezava.href}
                                        onClick={() => setOdprt(false)}
                                        aria-current={
                                            aktivna ? "page" : undefined
                                        }
                                        className={`block ${razredPovezave(aktivna)}`}
                                    >
                                        {povezava.naziv}
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>

                    <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-3">
                        <div className="leading-tight">
                            <p className="text-sm font-medium text-slate-900">
                                {uporabniskoIme}
                            </p>
                            <p className="text-xs text-slate-500">
                                {pravica}
                            </p>
                        </div>

                        <form action={odjava}>
                            <button
                                type="submit"
                                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                            >
                                Odjava
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </nav>
    );
}
