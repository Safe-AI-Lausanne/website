/**
 * Photos are stored in three widths: <name>-400.jpg, <name>-800.jpg and <name>-1600.jpg. Pages give
 * the largest file ("/meetups/christmas-room-1600.jpg"), never the bare name: an address without a
 * file ending reads to search engines as a page, which does not exist ("not found" in Search Console).
 */
export function photoWidth(src: string, width: 400 | 800 | 1600) {
  return src.replace(/-1600\.jpg$/, `-${width}.jpg`);
}

/** The srcset of a photo, in the given widths */
export function photoSrcSet(src: string, widths: (400 | 800 | 1600)[] = [800, 1600]) {
  return widths.map((w) => `${photoWidth(src, w)} ${w}w`).join(", ");
}
