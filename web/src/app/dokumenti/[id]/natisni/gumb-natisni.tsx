"use client";

export function GumbNatisni({ onemogocen = false }: { onemogocen?: boolean }) {
  return (
    <button
      type="button"
      disabled={onemogocen}
      onClick={() => window.print()}
      className="print:hidden rounded-lg bg-slate-900 px-5 py-2.5 font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
    >
      Natisni / Shrani PDF
    </button>
  );
}