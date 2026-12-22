// Shell navigation state: the rail can collapse to icons on wide screens and opens as a drawer on phones.
// Storage is optional; every read and write is guarded.

const KEY = "mw-nav-collapsed";

function read(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export const nav = $state({ collapsed: false, open: false });

export function initNav(): void {
  nav.collapsed = read();
}

export function toggleCollapsed(): void {
  nav.collapsed = !nav.collapsed;
  try {
    localStorage.setItem(KEY, nav.collapsed ? "1" : "0");
  } catch {
    /* the choice simply does not persist */
  }
}

export function setDrawer(open: boolean): void {
  nav.open = open;
}
