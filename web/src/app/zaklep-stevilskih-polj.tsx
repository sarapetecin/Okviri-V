"use client";

import { useEffect } from "react";

function jeStevilskoPolje(cilj: EventTarget | null): cilj is HTMLInputElement {
  return cilj instanceof HTMLInputElement && cilj.type === "number";
}

/* Številska polja spreminja samo tipkanje, ne kolešček ali puščici. */
export function ZaklepStevilskihPolj() {
  useEffect(() => {
    function obKolescku() {
      const polje = document.activeElement;

      // Brez fokusa brskalnik vrednosti ne spremeni, stran pa se normalno premika.
      if (jeStevilskoPolje(polje)) {
        polje.blur();
      }
    }

    function obTipki(dogodek: KeyboardEvent) {
      if (
        jeStevilskoPolje(dogodek.target) &&
        (dogodek.key === "ArrowUp" || dogodek.key === "ArrowDown")
      ) {
        dogodek.preventDefault();
      }
    }

    document.addEventListener("wheel", obKolescku, { capture: true, passive: true });
    document.addEventListener("keydown", obTipki, true);

    return () => {
      document.removeEventListener("wheel", obKolescku, true);
      document.removeEventListener("keydown", obTipki, true);
    };
  }, []);

  return null;
}
