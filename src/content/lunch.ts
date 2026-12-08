// The weekly lunch: when and where. The Weekly lunch page and the activity lists read it.

export const lunch = {
  /** The weekday, e.g. "Friday". Set it to null and the pages just say "every week". */
  day: "Friday" as string | null,
  time: "12:00",
  place: "BC cafeteria",
  campus: "EPFL",
};

/** "every Friday", or "every week" while no day is set */
export const lunchEvery = lunch.day ? `every ${lunch.day}` : "every week";

/** "Fridays at 12:00", or "12:00" while no day is set */
export const lunchWhen = lunch.day ? `${lunch.day}s at ${lunch.time}` : lunch.time;
