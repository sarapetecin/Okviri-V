"use client";

import { useFormStatus } from "react-dom";

export function GumbShraniPostavko({ urejanje }: { urejanje: boolean }) {
    const { pending } = useFormStatus();

    return (
        <button
            type="submit"
            disabled={pending}
            aria-busy={pending}
            className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 font-semibold text-white transition hover:bg-slate-700 disabled:cursor-wait disabled:opacity-70"
        >
            {pending && (
                <span
                    aria-hidden="true"
                    className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
                />
            )}
            {pending
                ? urejanje ? "Shranjujem spremembe ..." : "Dodajam postavko ..."
                : urejanje ? "Shrani spremembe" : "Dodaj postavko"}
        </button>
    );
}
