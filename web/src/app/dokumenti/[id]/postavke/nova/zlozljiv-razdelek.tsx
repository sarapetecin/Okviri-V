"use client";

import { useRef, useState, type ReactNode } from "react";

type ZlozljivRazdelekProps = {
    privzetoOdprt: boolean;
    privzetoSteviloIzbir: number;
    children: ReactNode;
};

function prestejIzbire(vsebnik: HTMLElement) {
    const oznacena = vsebnik.querySelectorAll(
        'input[type="radio"]:checked:not([value=""]), input[type="checkbox"]:checked',
    ).length;

    const izbranaDela = Array.from(
        vsebnik.querySelectorAll<HTMLInputElement>(
            'input[name="dodatnoDeloId"][type="hidden"], input[name="enkratnoDeloNaziv"]',
        ),
    ).filter((polje) => polje.value.trim() !== "").length;

    return oznacena + izbranaDela;
}

/* Skrita polja v zaprtem <details> se še vedno pošljejo z obrazcem. */
export function ZlozljivRazdelek({
    privzetoOdprt,
    privzetoSteviloIzbir,
    children,
}: ZlozljivRazdelekProps) {
    const ref = useRef<HTMLDetailsElement>(null);
    const [odprt, setOdprt] = useState(privzetoOdprt);
    const [steviloIzbir, setSteviloIzbir] = useState(privzetoSteviloIzbir);

    return (
        <details
            ref={ref}
            open={odprt}
            onToggle={(dogodek) => {
                const jeOdprt = dogodek.currentTarget.open;
                setOdprt(jeOdprt);

                if (!jeOdprt) {
                    setSteviloIzbir(prestejIzbire(dogodek.currentTarget));
                }
            }}
            // Če manjka obvezno polje v zaprtem delu, ga odpremo.
            onInvalidCapture={() => {
                if (ref.current) {
                    ref.current.open = true;
                }
            }}
            className="group rounded-2xl border border-slate-200 bg-white shadow-sm"
        >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-4 py-3 hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
                <span className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                    3. Podokvir in dodatna dela
                </span>

                <span className="flex items-center gap-3">
                    {!odprt && steviloIzbir > 0 && (
                        <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-800">
                            Izbrano: {steviloIzbir}
                        </span>
                    )}

                    <span className="text-sm font-semibold text-slate-700">
                        {odprt ? "Skrij ▲" : "Prikaži ▼"}
                    </span>
                </span>
            </summary>

            <div className="border-t border-slate-200 p-4">{children}</div>
        </details>
    );
}
