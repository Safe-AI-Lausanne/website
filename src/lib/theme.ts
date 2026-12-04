// Light and dark themes. The theme lives on <html data-theme="light|dark">; the CSS tokens in
// globals.css follow it. A visitor's choice is kept in localStorage; without one, the site
// follows the system setting.

export type Theme = "light" | "dark";

export const THEME_KEY = "sail:theme";

/** Runs in <head> before the first paint, so a dark page never flashes white. */
export const themeScript = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;
