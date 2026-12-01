"use client";

import { sl } from "date-fns/locale";
import { format, parseISO, startOfWeek, addDays } from "date-fns";
import type { CSSProperties } from "react";
import { DayPicker } from "react-day-picker";

import "react-day-picker/style.css";

function razredZasedenosti(stevilo: number) {
    if (stevilo <= 30) {
        return "bg-green-100 text-green-900";
    }

    if (stevilo <= 60) {
        return "bg-yellow-100 text-yellow-900";
    }

    if (stevilo <= 75) {
        return "bg-orange-100 text-orange-900";
    }

    return "bg-red-100 text-red-900";
}

/* Število slik v tednu izbranega datuma (ključ je četrtek tega tedna). */
export function zasedenostTedna(
    datum: Date | undefined,
    zasedenost: Record<string, number>,
) {
    if (!datum) {
        return 0;
    }

    const cetrtek = format(
        addDays(startOfWeek(datum, { weekStartsOn: 1 }), 3),
        "yyyy-MM-dd",
    );

    return zasedenost[cetrtek] ?? 0;
}

type KoledarZasedenostiProps = {
    izbraniDatum: Date | undefined;
    onSelect: (datum: Date | undefined) => void;
    datumSprejema: string;
    zasedenost: Record<string, number>;
    steviloSlikNarocila: number;
};

export function KoledarZasedenosti({
    izbraniDatum,
    onSelect,
    datumSprejema,
    zasedenost,
    steviloSlikNarocila,
}: KoledarZasedenostiProps) {
    const trenutnoStevilo = zasedenostTedna(izbraniDatum, zasedenost);
    const skupnoPoShranitvi = trenutnoStevilo + steviloSlikNarocila;

    return (
        <>
                    <DayPicker
                        className="text-slate-900"
                        style={
                            {
                                "--rdp-accent-color": "#334155",
                                "--rdp-accent-background-color": "#e2e8f0",
                                "--rdp-today-color": "#334155",
                            } as CSSProperties
                        }
                        mode="single"
                        locale={sl}
                        selected={izbraniDatum}
                        onSelect={onSelect}
                        defaultMonth={izbraniDatum}
                        weekStartsOn={1}
                        disabled={{
                            before: parseISO(datumSprejema),
                        }}
                        modifiers={{
                            danes: new Date(),
                            cetrtek: (datum) =>
                                datum.getDay() === 4,

                            zelena: (datum) => {
                                const kljuc = format(
                                    datum,
                                    "yyyy-MM-dd",
                                );

                                return (
                                    datum.getDay() === 4 &&
                                    (zasedenost[kljuc] ?? 0) <= 30
                                );
                            },

                            rumena: (datum) => {
                                const stevilo =
                                    zasedenost[
                                    format(datum, "yyyy-MM-dd")
                                    ] ?? 0;

                                return (
                                    datum.getDay() === 4 &&
                                    stevilo >= 31 &&
                                    stevilo <= 60
                                );
                            },

                            oranzna: (datum) => {
                                const stevilo =
                                    zasedenost[
                                    format(datum, "yyyy-MM-dd")
                                    ] ?? 0;

                                return (
                                    datum.getDay() === 4 &&
                                    stevilo >= 61 &&
                                    stevilo <= 75
                                );
                            },

                            rdeca: (datum) => {
                                const stevilo =
                                    zasedenost[
                                    format(datum, "yyyy-MM-dd")
                                    ] ?? 0;

                                return (
                                    datum.getDay() === 4 &&
                                    stevilo >= 76
                                );
                            },
                        }}
                        modifiersClassNames={{
                            danes:
                                "font-black outline outline-2 outline-offset-2 outline-slate-900",
                            cetrtek:
                                "font-bold ring-2 ring-slate-500",
                            zelena:
                                "!bg-green-100 !text-green-900",
                            rumena:
                                "!bg-yellow-100 !text-yellow-900",
                            oranzna:
                                "!bg-orange-100 !text-orange-900",
                            rdeca:
                                "!bg-red-100 !text-red-900",
                        }}
                    />

                    {izbraniDatum && (
                        <div
                            className={`mt-3 rounded-lg px-3 py-2 text-sm ${razredZasedenosti(
                                trenutnoStevilo,
                            )}`}
                        >
                            Trenutno načrtovanih:{" "}
                            <strong>
                                {trenutnoStevilo}
                            </strong>

                            <br />

                            Po tem naročilu:{" "}
                            <strong>
                                {skupnoPoShranitvi}
                            </strong>
                        </div>
                    )}

                    <div className="mt-3 grid grid-cols-2 gap-1 text-xs text-slate-600">
                        <span className="rounded bg-green-100 px-2 py-1">
                            0–30
                        </span>
                        <span className="rounded bg-yellow-100 px-2 py-1">
                            31–60
                        </span>
                        <span className="rounded bg-orange-100 px-2 py-1">
                            61–75
                        </span>
                        <span className="rounded bg-red-100 px-2 py-1">
                            76 ali več
                        </span>
                    </div>
        </>
    );
}
