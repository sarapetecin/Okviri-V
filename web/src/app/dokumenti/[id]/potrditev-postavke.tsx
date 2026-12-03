"use client";

import { useEffect, useState } from "react";

type PotrditevPostavkeProps = {
    postavkaId: number;
    dodana: boolean;
};

export function PotrditevPostavke({ postavkaId, dodana }: PotrditevPostavkeProps) {
    const [vidna, setVidna] = useState(true);

    useEffect(() => {
        // Kratek zamik, da navigacija najprej konča svoje premikanje strani.
        const premik = window.setTimeout(() => {
            if (dodana) {
                // Po dodani novi postavki se vrni na vrh strani.
                window.scrollTo({ top: 0, behavior: "smooth" });
                return;
            }

            // Po shranjeni (urejeni) postavki se pomakni do nje.
            document
                .getElementById(`postavka-${postavkaId}`)
                ?.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 150);

        const skrij = window.setTimeout(() => setVidna(false), 6000);

        return () => {
            window.clearTimeout(premik);
            window.clearTimeout(skrij);
        };
    }, [postavkaId, dodana]);

    if (!vidna) {
        return null;
    }

    return (
        <div
            role="status"
            className="fixed bottom-6 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-4 whitespace-nowrap rounded-xl bg-green-700 px-5 py-3 text-sm font-semibold text-white shadow-xl"
        >
            <span>
                ✓ Postavka #{postavkaId} je {dodana ? "dodana" : "shranjena"}.
            </span>

            <a href="#nova-postavka" onClick={() => setVidna(false)} className="underline">
                Dodaj novo
            </a>

            <button type="button" onClick={() => setVidna(false)} aria-label="Zapri obvestilo">
                ✕
            </button>
        </div>
    );
}
