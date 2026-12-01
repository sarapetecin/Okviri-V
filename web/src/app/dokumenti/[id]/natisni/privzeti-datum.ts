import { addDays, addWeeks, format, startOfWeek } from "date-fns";

/* Četrtek v naslednjem koledarskem tednu (teden se začne v ponedeljek). */
export function cetrtekNaslednjiTeden(danes: Date) {
    const naslednjiPonedeljek = addWeeks(
        startOfWeek(danes, { weekStartsOn: 1 }),
        1,
    );

    return format(addDays(naslednjiPonedeljek, 3), "yyyy-MM-dd");
}
