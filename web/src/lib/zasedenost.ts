/** Barva števila slik v tednu (zelena, rumena, oranžna, rdeča). */
export function razredZasedenosti(stevilo: number) {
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
