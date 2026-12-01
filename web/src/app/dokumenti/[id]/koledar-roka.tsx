"use client";

import { format, parseISO } from "date-fns";
import {
    useEffect,
    useRef,
    useState,
} from "react";
import { useFormStatus } from "react-dom";

import {
    KoledarZasedenosti,
    zasedenostTedna,
} from "./koledar-zasedenosti";

type KoledarRokaProps = {
    trenutniRok: string | null;
    datumSprejema: string;
    zasedenost: Record<string, number>;
    steviloSlikNarocila: number;
    action: (
        formData: FormData,
    ) => void | Promise<void>;
};

function GumbShraniRok({
    imaIzbraniDatum,
}: {
    imaIzbraniDatum: boolean;
}) {
    const { pending } = useFormStatus();

    return (
        <button
            type="submit"
            disabled={!imaIzbraniDatum || pending}
            className="w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
            {pending
                ? "Shranjujem rok ..."
                : "Shrani rok izdelave"}
        </button>
    );
}

export function KoledarRoka({
    trenutniRok,
    datumSprejema,
    zasedenost,
    steviloSlikNarocila,
    action,
}: KoledarRokaProps) {
    const [izbraniDatum, setIzbraniDatum] =
        useState<Date | undefined>(
            trenutniRok
                ? parseISO(trenutniRok)
                : undefined,
        );

    const [odprto, setOdprto] =
        useState(false);

    const koledarRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!odprto) return;

        function zapriObKlikaZunaj(dogodek: PointerEvent) {
            if (
                dogodek.target instanceof Node &&
                !koledarRef.current?.contains(dogodek.target)
            ) {
                setOdprto(false);
            }
        }

        function zapriObEscape(dogodek: KeyboardEvent) {
            if (dogodek.key === "Escape") setOdprto(false);
        }

        document.addEventListener("pointerdown", zapriObKlikaZunaj);
        document.addEventListener("keydown", zapriObEscape);

        return () => {
            document.removeEventListener("pointerdown", zapriObKlikaZunaj);
            document.removeEventListener("keydown", zapriObEscape);
        };
    }, [odprto]);

    const datumZaBazo = izbraniDatum
        ? format(izbraniDatum, "yyyy-MM-dd")
        : "";

    const trenutnoStevilo = zasedenostTedna(izbraniDatum, zasedenost);

    const skupnoPoShranitvi =
        trenutnoStevilo + steviloSlikNarocila;

    return (
        <div ref={koledarRef} className="relative">
            <button
                type="button"
                aria-expanded={odprto}
                aria-label={odprto ? "Zapri koledar" : "Izberi datum roka izdelave"}
                onClick={() => setOdprto((trenutno) => !trenutno)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 hover:bg-slate-50"
            >
                {izbraniDatum
                    ? format(izbraniDatum, "d. M. yyyy")
                    : "Določi rok"}
            </button>

            {odprto && (
                <div className="absolute right-0 top-full z-40 mt-2 w-[340px] max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white p-4 text-slate-900 shadow-xl">
                    <KoledarZasedenosti
                        izbraniDatum={izbraniDatum}
                        onSelect={setIzbraniDatum}
                        datumSprejema={datumSprejema}
                        zasedenost={zasedenost}
                        steviloSlikNarocila={steviloSlikNarocila}
                    />

                    <form
                        action={action}
                        className="mt-3"
                        onSubmit={(dogodek) => {
                            if (!izbraniDatum) {
                                dogodek.preventDefault();
                                return;
                            }

                            if (skupnoPoShranitvi > 80) {
                                const potrjeno = window.confirm(
                                    `Za ta teden je načrtovanih ${trenutnoStevilo} slik. ` +
                                    `S tem naročilom jih bo ${skupnoPoShranitvi}. ` +
                                    "Ali si prepričana, da želiš določiti ta rok?",
                                );

                                if (!potrjeno) {
                                    dogodek.preventDefault();
                                    return;
                                }

                                const obrazec = dogodek.currentTarget;

                                const potrditev =
                                    obrazec.elements.namedItem(
                                        "potrdiPreseganje",
                                    );

                                if (
                                    potrditev instanceof HTMLInputElement
                                ) {
                                    potrditev.value = "da";
                                }
                            }

                            setTimeout(() => {
                                setOdprto(false);
                            }, 0);
                        }}
                    >
                        <input
                            type="hidden"
                            name="rokIzdelave"
                            value={datumZaBazo}
                        />

                        <input
                            type="hidden"
                            name="potrdiPreseganje"
                            value="ne"
                        />

                        <GumbShraniRok
                            imaIzbraniDatum={Boolean(izbraniDatum)}
                        />
                    </form>
                </div>
            )}
        </div>
    );
}