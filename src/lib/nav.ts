// The main menu with its sub-menus, for the header and the footer.
import { activities } from "@/content/activities";
import { nav, navCta, type NavItem } from "@/content/site";

export type MenuItem = NavItem & {
  /** A line under the label, in the drop-down */
  note?: string;
  children?: MenuItem[];
};

/** Under "Activities": the overview, then each activity */
export const activitiesMenu: MenuItem[] = [
  { href: "/activities", label: "All activities", note: "How they fit together, and where to start" },
  ...activities.map((a) => ({ href: a.href, label: a.name, note: a.short })),
];

export const mainNav: MenuItem[] = nav.map((item) =>
  item.href === "/activities" ? { ...item, children: activitiesMenu } : item,
);

export { navCta };

/** Is the page at pathname this item (or one of its sub-items)? */
export function isCurrent(item: MenuItem, pathname: string): boolean {
  const here = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));
  return here(item.href) || !!item.children?.some((c) => here(c.href));
}
