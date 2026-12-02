"use client";

import { format, parseISO } from "date-fns";
import { sl } from "date-fns/locale";
import { useRef, useState } from "react";

import { shraniDatumZaTisk, shraniStrankoPredTiskom } from "../actions";
import {
    KoledarZasedenosti,
    zasedenostTedna,
} from "../koledar-zasedenosti";
import { ID_OBRAZCA_STRANKE } from "../urejanje-stranke";
import { cetrtekNaslednjiTeden } from "./privzeti-datum";

type GumbNatisniNeposrednoProps = {
    dokumentId: number;
    trenutniRok: string | null;
    lahkoDolociDatum: boolean;
    datumSprejema: string;
    zasedenost: Record<string, number>;
    steviloSlikNarocila: number;
    imaStranko: boolean;
};

export function GumbNatisniNeposredno({
    dokumentId,
    trenutniRok,
    lahkoDolociDatum,
    datumSprejema,
    zasedenost,
    steviloSlikNarocila,
    imaStranko,
}: GumbNatisniNeposrednoProps) {
    const [tiskanje, setTiskanje] = useState(false);
    const oknoRef = useRef<HTMLDialogElement>(null);
    const [datum, setDatum] = useState("");
    const [shranjevanje, setShranjevanje] = useState(false);
    const [napaka, setNapaka] = useState<string | null>(null);
    const [odpiranje, setOdpiranje] = useState(0);
    const [shranjevanjeStranke, setShranjevanjeStranke] = useState(false);

    /* Pred tiskom shrani stranko, ki je vpisana v obrazec, a še ni shranjena.
       Vrne false, če tisk ne sme nadaljevati. */
    async function pripraviStranko(): Promise<boolean> {
        const obrazec = document.getElementById(ID_OBRAZCA_STRANKE);

        // Obrazca ni (npr. partner): stranke ne urejamo.
        if (!(obrazec instanceof HTMLFormElement)) {
            return true;
        }

        const podatki = new FormData(obrazec);
        const imaVnos = ["strankaId", "naziv", "telefonskaStevilka"].some(
            (polje) => String(podatki.get(polje) ?? "").trim() !== "",
        );

        if (!imaVnos) {
            if (imaStranko) {
                return true;
            }

            const brezStranke = window.confirm(
                "Naročilo nima izbrane stranke. " +
                "Ali želiš naročilo vseeno natisniti brez stranke?",
            );

            if (!brezStranke) {
                obrazec.querySelector<HTMLInputElement>("[name=naziv]")?.focus();
            }

            return brezStranke;
        }

        // Vpis je začet, a ni popoln (npr. ime brez telefona).
        if (!obrazec.reportValidity()) {
            return false;
        }

        setShranjevanjeStranke(true);

        try {
            const shranjeno = await shraniStrankoPredTiskom(dokumentId, podatki);

            if (!shranjeno) {
                window.alert(
                    "Stranke ni bilo mogoče shraniti. Preveri podatke stranke.",
                );
            }

            return shranjeno;
        } catch {
            window.alert(
                "Stranke ni bilo mogoče shraniti. Preveri podatke stranke.",
            );
            return false;
        } finally {
            setShranjevanjeStranke(false);
        }
    }

    async function obKlikuNatisni() {
        if (!(await pripraviStranko())) {
            return;
        }

        // Partnerji in zaključeni dokumenti: datuma ne spreminjamo.
        if (!lahkoDolociDatum) {
            if (!trenutniRok) {
                window.alert(
                    "Tisk ni mogoč, ker rok izdelave ni določen.",
                );
                return;
            }

            setTiskanje(true);
            return;
        }

        // Že shranjen rok ostane; privzeti četrtek je samo, če roka še ni.
        setDatum(trenutniRok ?? cetrtekNaslednjiTeden(new Date()));
        setNapaka(null);
        setOdpiranje((trenutno) => trenutno + 1);
        oknoRef.current?.showModal();
    }

    async function potrdiDatum() {
        if (!datum) {
            setNapaka("Izberi rok izdelave.");
            return;
        }

        const trenutnoStevilo = zasedenostTedna(parseISO(datum), zasedenost);
        const skupaj = trenutnoStevilo + steviloSlikNarocila;
        let potrjenoPreseganje = false;

        // Isto opozorilo kot pri koledarju na strani naročila.
        if (datum !== trenutniRok && skupaj > 80) {
            potrjenoPreseganje = window.confirm(
                `Za ta teden je načrtovanih ${trenutnoStevilo} slik. ` +
                `S tem naročilom jih bo ${skupaj}. ` +
                "Ali si prepričana, da želiš določiti ta rok?",
            );

            if (!potrjenoPreseganje) {
                return;
            }
        }

        setShranjevanje(true);
        setNapaka(null);

        try {
            if (datum !== trenutniRok) {
                let rezultat = await shraniDatumZaTisk(
                    dokumentId,
                    datum,
                    potrjenoPreseganje,
                );

                // Strežnik lahko vidi novejše stanje, kot ga ima odprta stran.
                if (rezultat.stanje === "presega") {
                    const potrjeno = window.confirm(
                        `Za ta datum je načrtovanih ${rezultat.trenutno} slik. ` +
                        `S tem naročilom jih bo ${rezultat.skupaj}. ` +
                        "Ali si prepričana, da želiš določiti ta rok?",
                    );

                    if (!potrjeno) {
                        return;
                    }

                    rezultat = await shraniDatumZaTisk(dokumentId, datum, true);
                }

                if (rezultat.stanje !== "shranjeno") {
                    setNapaka("Datuma ni bilo mogoče shraniti.");
                    return;
                }
            }

            oknoRef.current?.close();
            setTiskanje(true);
        } catch {
            setNapaka("Datuma ni bilo mogoče shraniti.");
        } finally {
            setShranjevanje(false);
        }
    }

    async function natisniNalozenDokument(okvir: HTMLIFrameElement) {
        const okno = okvir.contentWindow;
        if (!okno) {
            setTiskanje(false);
            return;
        }

        // Ne tiskaj prijavne strani, če je seja medtem potekla.
        if (!okno.location.pathname.endsWith(`/dokumenti/${dokumentId}/natisni`)) {
            setTiskanje(false);
            return;
        }

        await okno.document.fonts.ready;
        okno.addEventListener("afterprint", () => setTiskanje(false), { once: true });
        okno.focus();
        okno.print();
    }

    return (
        <>
            <button
                type="button"
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-700"
                onClick={() => void obKlikuNatisni()}
                disabled={tiskanje || shranjevanjeStranke}
            >
                {shranjevanjeStranke
                    ? "Shranjujem stranko ..."
                    : tiskanje
                        ? "Pripravljam tisk ..."
                        : "Natisni / Shrani PDF"}
            </button>
            <dialog
                ref={oknoRef}
                aria-labelledby="naslov-datuma-izdelave"
                className="m-auto max-h-[calc(100vh-2rem)] w-[372px] overflow-y-auto max-w-[calc(100vw-2rem)] rounded-2xl bg-white p-5 text-slate-900 shadow-2xl backdrop:bg-slate-900/40"
            >
                <form
                    onSubmit={(dogodek) => {
                        dogodek.preventDefault();
                        void potrdiDatum();
                    }}
                >
                    <h2 id="naslov-datuma-izdelave" className="text-lg font-bold">
                        Rok izdelave *
                    </h2>

                    <p className="mt-1 text-sm font-medium text-slate-700">
                        {datum
                            ? format(parseISO(datum), "EEEE, d. M. yyyy", { locale: sl })
                            : "Za tisk izberi datum."}
                    </p>

                    <div className="mt-2">
                        <KoledarZasedenosti
                            key={odpiranje}
                            izbraniDatum={datum ? parseISO(datum) : undefined}
                            onSelect={(izbran) =>
                                setDatum(izbran ? format(izbran, "yyyy-MM-dd") : "")
                            }
                            datumSprejema={datumSprejema}
                            zasedenost={zasedenost}
                            steviloSlikNarocila={steviloSlikNarocila}
                        />
                    </div>

                    {trenutniRok && trenutniRok !== datum && (
                        <button
                            type="button"
                            onClick={() => setDatum(trenutniRok)}
                            className="mt-2 text-left text-sm text-slate-600 underline"
                        >
                            Obdrži shranjeni datum: {format(parseISO(trenutniRok), "d. M. yyyy")}
                        </button>
                    )}

                    {napaka && (
                        <p role="alert" className="mt-3 text-sm text-red-700">
                            {napaka}
                        </p>
                    )}

                    <div className="mt-5 flex justify-end gap-2">
                        <button
                            type="button"
                            onClick={() => oknoRef.current?.close()}
                            disabled={shranjevanje}
                            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
                        >
                            Prekliči
                        </button>

                        <button
                            type="submit"
                            disabled={shranjevanje || !datum}
                            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                        >
                            {shranjevanje ? "Shranjujem ..." : "Natisni / Shrani PDF"}
                        </button>
                    </div>
                </form>
            </dialog>

            {tiskanje && (
                <iframe
                    title="Naročilnica za tisk"
                    src={`/dokumenti/${dokumentId}/natisni`}
                    className="pointer-events-none fixed -left-[10000px] top-0 h-[148mm] w-[210mm] border-0"
                    onLoad={(dogodek) => {
                        void natisniNalozenDokument(dogodek.currentTarget);
                    }}
                />
            )}
        </>
    );
}
