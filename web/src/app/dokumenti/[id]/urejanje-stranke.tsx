"use client";

import {
    useEffect,
    useMemo,
    useRef,
    useState,
    type KeyboardEvent,
} from "react";

import { flushSync, useFormStatus } from "react-dom";

type Stranka = {
    id: number;
    naziv: string;
    telefonska_stevilka: string | null;
    email: string | null;
    hisni_naslov: string | null;
    naziv_podjetja: string | null;
    davcna_stevilka: string | null;
    davcni_zavezanec: boolean;
};

type UrejanjeStrankeProps = {
    stranke: Stranka[];
    action: (formData: FormData) => void | Promise<void>;
};

const inputClassName =
    "w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 outline-none focus:border-slate-600 read-only:bg-slate-100 read-only:text-slate-600 disabled:cursor-wait disabled:bg-slate-100";

const NAJVEC_ZADETKOV = 8;

// Gumb za tisk poišče ta obrazec, da pred tiskom shrani vpisano stranko.
export const ID_OBRAZCA_STRANKE = "obrazec-stranke";

function samoStevke(vrednost: string | null | undefined) {
    return (vrednost ?? "").replace(/\D/g, "");
}

function oblikujTelefon(vrednost: string) {
    return samoStevke(vrednost)
        .slice(0, 9)
        .replace(/(\d{3})(?=\d)/g, "$1 ");
}

const prazniPodatki = {
    naziv: "",
    telefon: "",
    email: "",
    naslov: "",
    davcniZavezanec: false,
    nazivPodjetja: "",
    davcna: "",
};

function GumbShrani({
    jeObstojeca,
    onemogocen,
}: {
    jeObstojeca: boolean;
    onemogocen: boolean;
}) {
    const { pending } = useFormStatus();

    return (
        <button
            type="submit"
            disabled={pending || onemogocen}
            aria-disabled={pending || onemogocen}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
            {pending
                ? "Shranjujem stranko ..."
                : jeObstojeca
                    ? "Izberi stranko"
                    : "Ustvari in izberi"}
        </button>
    );
}

function ObrazecStranke({ stranke }: { stranke: Stranka[] }) {
    const { pending } = useFormStatus();

    const [podatki, setPodatki] = useState(prazniPodatki);
    const [izbrana, setIzbrana] = useState<Stranka | null>(null);
    const [odprto, setOdprto] = useState(false);
    const [aktivniIndeks, setAktivniIndeks] = useState(0);
    const [prikaziDodatnePodatke, setPrikaziDodatnePodatke] =
        useState(false);

    const nazivRef = useRef<HTMLInputElement>(null);
    const telefonRef = useRef<HTMLInputElement>(null);
    const iskanjeRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!odprto) return;

        function zapriObKlikuZunaj(dogodek: PointerEvent) {
            if (
                dogodek.target instanceof Node &&
                !iskanjeRef.current?.contains(dogodek.target)
            ) {
                setOdprto(false);
            }
        }

        document.addEventListener("pointerdown", zapriObKlikuZunaj);

        return () => {
            document.removeEventListener(
                "pointerdown",
                zapriObKlikuZunaj,
            );
        };
    }, [odprto]);

    const zadetki = useMemo(() => {
        const iskaniNiz = podatki.naziv
            .trim()
            .toLocaleLowerCase("sl");

        if (!iskaniNiz) return [];

        const iskaneStevke = samoStevke(iskaniNiz);

        return stranke
            .filter((stranka) => {
                if (
                    stranka.naziv
                        .toLocaleLowerCase("sl")
                        .includes(iskaniNiz)
                ) {
                    return true;
                }

                return (
                    iskaneStevke.length >= 3 &&
                    samoStevke(stranka.telefonska_stevilka).includes(
                        iskaneStevke,
                    )
                );
            })
            .slice(0, NAJVEC_ZADETKOV);
    }, [podatki.naziv, stranke]);

    // Opozorilo, če vpisana telefonska številka že pripada obstoječi stranki.
    const strankaZIstoStevilko = useMemo(() => {
        if (izbrana) return null;

        const stevke = samoStevke(podatki.telefon);
        if (stevke.length < 6) return null;

        return (
            stranke.find(
                (stranka) =>
                    samoStevke(stranka.telefonska_stevilka) === stevke,
            ) ?? null
        );
    }, [izbrana, podatki.telefon, stranke]);

    const prikaziSeznam =
        odprto && !izbrana && !pending && podatki.naziv.trim() !== "";

    // Zadnja vrstica seznama je vedno "Nova stranka".
    const steviloVrstic = zadetki.length + 1;

    function nastavi<K extends keyof typeof prazniPodatki>(
        kljuc: K,
        vrednost: (typeof prazniPodatki)[K],
    ) {
        setPodatki((prej) => ({ ...prej, [kljuc]: vrednost }));
    }

    // Ko uporabnik izbere obstoječo stranko, se obrazec izpolni in takoj shrani.
    // flushSync poskrbi, da je skrito polje strankaId v DOM-u, preden pošljemo obrazec.
    function izberiStranko(stranka: Stranka) {
        flushSync(() => {
            setIzbrana(stranka);
            setOdprto(false);
            setPodatki({
                naziv: stranka.naziv,
                telefon: stranka.telefonska_stevilka ?? "",
                email: stranka.email ?? "",
                naslov: stranka.hisni_naslov ?? "",
                davcniZavezanec: stranka.davcni_zavezanec,
                nazivPodjetja: stranka.naziv_podjetja ?? "",
                davcna: stranka.davcna_stevilka ?? "",
            });
            setPrikaziDodatnePodatke(
                Boolean(stranka.email || stranka.hisni_naslov),
            );
        });

        nazivRef.current?.form?.requestSubmit();
    }

    function nadaljujZNovoStranko() {
        setOdprto(false);
        telefonRef.current?.focus();
    }

    function pocisti() {
        setIzbrana(null);
        setPodatki(prazniPodatki);
        setPrikaziDodatnePodatke(false);
        setOdprto(false);
        nazivRef.current?.focus();
    }

    function obTipkiVNazivu(
        dogodek: KeyboardEvent<HTMLInputElement>,
    ) {
        if (!prikaziSeznam) return;

        if (dogodek.key === "ArrowDown") {
            dogodek.preventDefault();
            setAktivniIndeks((i) => (i + 1) % steviloVrstic);
        } else if (dogodek.key === "ArrowUp") {
            dogodek.preventDefault();
            setAktivniIndeks(
                (i) => (i - 1 + steviloVrstic) % steviloVrstic,
            );
        } else if (dogodek.key === "Enter") {
            dogodek.preventDefault();
            const stranka = zadetki[aktivniIndeks];
            if (stranka) izberiStranko(stranka);
            else nadaljujZNovoStranko();
        } else if (dogodek.key === "Escape") {
            setOdprto(false);
        }
    }

    const zaklenjeno = izbrana !== null;
    const imaVnos = Object.values(podatki).some(Boolean);

    return (
        <div className="space-y-2">
            <input
                type="hidden"
                name="strankaId"
                value={izbrana?.id ?? ""}
            />

            <div ref={iskanjeRef} className="relative">
                <div className="mb-1 flex items-center justify-between gap-2">
                    <label
                        htmlFor="nazivStranke"
                        className="block text-sm font-medium text-slate-700"
                    >
                        Ime in priimek *
                    </label>

                    {izbrana && (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                            ✓ Obstoječa stranka
                        </span>
                    )}
                </div>

                <input
                    ref={nazivRef}
                    id="nazivStranke"
                    name="naziv"
                    type="text"
                    required
                    maxLength={200}
                    autoComplete="off"
                    role="combobox"
                    aria-expanded={prikaziSeznam}
                    aria-controls="seznamStrank"
                    placeholder="Začni tipkati – poiščem obstoječe stranke"
                    value={podatki.naziv}
                    readOnly={zaklenjeno}
                    disabled={pending}
                    onFocus={() => setOdprto(true)}
                    onChange={(dogodek) => {
                        nastavi("naziv", dogodek.currentTarget.value);
                        setAktivniIndeks(0);
                        setOdprto(true);
                    }}
                    onKeyDown={obTipkiVNazivu}
                    className={inputClassName}
                />

                {prikaziSeznam && (
                    <div
                        id="seznamStrank"
                        role="listbox"
                        className="absolute left-0 right-0 top-full z-50 mt-1 max-h-72 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 shadow-xl"
                    >
                        {zadetki.map((stranka, indeks) => (
                            <button
                                key={stranka.id}
                                type="button"
                                role="option"
                                aria-selected={indeks === aktivniIndeks}
                                onMouseDown={(dogodek) => {
                                    dogodek.preventDefault();
                                    izberiStranko(stranka);
                                }}
                                onMouseEnter={() => setAktivniIndeks(indeks)}
                                className={`block w-full rounded-md px-3 py-2 text-left ${indeks === aktivniIndeks ? "bg-slate-100" : ""}`}
                            >
                                <span className="block text-sm font-semibold text-slate-900">
                                    {stranka.naziv}
                                </span>

                                <span className="mt-0.5 block text-xs text-slate-500">
                                    {stranka.telefonska_stevilka ??
                                        "Brez telefonske številke"}
                                </span>
                            </button>
                        ))}

                        <button
                            type="button"
                            role="option"
                            aria-selected={aktivniIndeks === zadetki.length}
                            onMouseDown={(dogodek) => {
                                dogodek.preventDefault();
                                nadaljujZNovoStranko();
                            }}
                            onMouseEnter={() =>
                                setAktivniIndeks(zadetki.length)
                            }
                            className={`block w-full rounded-md border-t border-slate-100 px-3 py-2 text-left text-sm font-medium text-slate-700 ${aktivniIndeks === zadetki.length ? "bg-slate-100" : ""}`}
                        >
                            + Nova stranka »{podatki.naziv.trim()}«
                        </button>
                    </div>
                )}
            </div>

            <div>
                <label
                    htmlFor="telefonStranke"
                    className="mb-1 block text-sm font-medium text-slate-700"
                >
                    Telefonska številka *
                </label>

                <input
                    ref={telefonRef}
                    id="telefonStranke"
                    name="telefonskaStevilka"
                    type="tel"
                    required
                    maxLength={zaklenjeno ? 50 : 11}
                    inputMode="numeric"
                    autoComplete="tel"
                    placeholder="031 361 043"
                    value={podatki.telefon}
                    readOnly={zaklenjeno}
                    disabled={pending}
                    onChange={(dogodek) => {
                        nastavi(
                            "telefon",
                            oblikujTelefon(dogodek.currentTarget.value),
                        );
                    }}
                    className={inputClassName}
                />

                {strankaZIstoStevilko && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800">
                        <span>
                            Ta številka že pripada stranki{" "}
                            <strong>{strankaZIstoStevilko.naziv}</strong>.
                        </span>

                        <button
                            type="button"
                            onClick={() =>
                                izberiStranko(strankaZIstoStevilko)
                            }
                            className="font-semibold underline"
                        >
                            Uporabi to stranko
                        </button>
                    </div>
                )}
            </div>

            <button
                type="button"
                onClick={() =>
                    setPrikaziDodatnePodatke((prej) => !prej)
                }
                className="text-sm font-medium text-slate-600 underline hover:text-slate-900"
            >
                {prikaziDodatnePodatke
                    ? "Skrij e-pošto in naslov"
                    : "Dodaj e-pošto in naslov"}
            </button>

            <div
                hidden={!prikaziDodatnePodatke}
                className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3"
            >
                <div>
                    <label
                        htmlFor="emailStranke"
                        className="mb-1 block text-xs font-medium text-slate-700"
                    >
                        E-poštni naslov
                    </label>

                    <input
                        id="emailStranke"
                        name="email"
                        type="email"
                        autoComplete="email"
                        value={podatki.email}
                        readOnly={zaklenjeno}
                        disabled={pending}
                        onChange={(dogodek) =>
                            nastavi("email", dogodek.currentTarget.value)
                        }
                        className={inputClassName}
                    />
                </div>

                <div>
                    <label
                        htmlFor="naslovStranke"
                        className="mb-1 block text-xs font-medium text-slate-700"
                    >
                        Naslov
                    </label>

                    <input
                        id="naslovStranke"
                        name="hisniNaslov"
                        type="text"
                        autoComplete="street-address"
                        value={podatki.naslov}
                        readOnly={zaklenjeno}
                        disabled={pending}
                        onChange={(dogodek) =>
                            nastavi("naslov", dogodek.currentTarget.value)
                        }
                        className={inputClassName}
                    />
                </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                <input
                    name="davcniZavezanec"
                    type="checkbox"
                    checked={podatki.davcniZavezanec}
                    disabled={pending || zaklenjeno}
                    onChange={(dogodek) =>
                        nastavi(
                            "davcniZavezanec",
                            dogodek.currentTarget.checked,
                        )
                    }
                    className="h-4 w-4 rounded border-slate-300"
                />
                Račun na podjetje
            </label>

            {podatki.davcniZavezanec && (
                <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                        <label
                            htmlFor="nazivPodjetja"
                            className="mb-1 block text-xs font-medium text-slate-700"
                        >
                            Naziv podjetja *
                        </label>

                        <input
                            id="nazivPodjetja"
                            name="nazivPodjetja"
                            type="text"
                            required
                            maxLength={200}
                            value={podatki.nazivPodjetja}
                            readOnly={zaklenjeno}
                            disabled={pending}
                            onChange={(dogodek) =>
                                nastavi(
                                    "nazivPodjetja",
                                    dogodek.currentTarget.value,
                                )
                            }
                            className={inputClassName}
                        />
                    </div>

                    <div>
                        <label
                            htmlFor="davcnaStranke"
                            className="mb-1 block text-xs font-medium text-slate-700"
                        >
                            Davčna številka *
                        </label>

                        <input
                            id="davcnaStranke"
                            name="davcnaStevilka"
                            type="text"
                            required
                            value={podatki.davcna}
                            readOnly={zaklenjeno}
                            disabled={pending}
                            onChange={(dogodek) =>
                                nastavi("davcna", dogodek.currentTarget.value)
                            }
                            className={inputClassName}
                        />
                    </div>
                </div>
            )}

            <div className="flex gap-2 pt-1">
                <GumbShrani
                    jeObstojeca={zaklenjeno}
                    onemogocen={podatki.naziv.trim() === ""}
                />

                {imaVnos && (
                    <button
                        type="button"
                        onClick={pocisti}
                        disabled={pending}
                        className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 disabled:opacity-60"
                    >
                        {zaklenjeno ? "Zamenjaj stranko" : "Počisti"}
                    </button>
                )}
            </div>
        </div>
    );
}

export function UrejanjeStranke({
    stranke,
    action,
}: UrejanjeStrankeProps) {
    return (
        <form
            id={ID_OBRAZCA_STRANKE}
            action={action}
            className="mt-3 border-t border-slate-200 pt-3"
        >
            <p className="mb-2 text-sm font-medium text-slate-700">
                Zamenjaj ali dodaj stranko
            </p>

            <ObrazecStranke stranke={stranke} />
        </form>
    );
}
