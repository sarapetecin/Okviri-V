"use client";

type IzbiraSalonaProps = {
    salonPrevzema: "ljubljana" | "bevke";
    action: (formData: FormData) => void | Promise<void>;
};

export function IzbiraSalona({ salonPrevzema, action }: IzbiraSalonaProps) {
    return (
        <form action={action}>
            <select
                name="salonPrevzema"
                aria-label="Salon prevzema"
                defaultValue={salonPrevzema}
                onChange={(dogodek) => {
                    dogodek.currentTarget.form?.requestSubmit();
                }}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 outline-none focus:border-slate-600"
            >
                <option value="ljubljana">Ljubljana</option>
                <option value="bevke">Bevke</option>
            </select>
        </form>
    );
}
