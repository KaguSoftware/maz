/** localStorage key for the visitor's explicit choice ("light" | "dark"). Absent: follow the system. */
export const THEME_STORAGE_KEY = "maz-theme";

/**
 * Runs in <head> before first paint. Resolves the theme (stored choice, else
 * the system setting), always writes it to <html data-theme>, and keeps
 * following the system while the visitor has not chosen.
 */
export const THEME_SCRIPT = `(function(){var d=document.documentElement,k=${JSON.stringify(THEME_STORAGE_KEY)};function s(){try{var v=localStorage.getItem(k);return v==="light"||v==="dark"?v:null}catch(e){return null}}try{var m=window.matchMedia("(prefers-color-scheme: dark)");d.setAttribute("data-theme",s()||(m.matches?"dark":"light"));m.addEventListener("change",function(e){if(!s())d.setAttribute("data-theme",e.matches?"dark":"light")})}catch(e){d.setAttribute("data-theme","light")}})();`;
