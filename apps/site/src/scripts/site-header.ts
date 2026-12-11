// Behaviour of the rail header (DESIGN.md, Navigation): the All tools menu and the search.
// Plain DOM code, no React, to keep the JS budget (D-047, D-050).
import { searchTools } from "@/lib/search";
import { toolPath } from "@/lib/tools";

/** Finds an element by id and checks its type. A missing element is a build bug, so it throws. */
function element<T extends HTMLElement>(id: string, type: new () => T): T {
  const found = document.getElementById(id);
  if (!(found instanceof type)) throw new Error(`Header element #${id} is missing`);
  return found;
}

/** `hidden` may also be "until-found", so only `false` counts as shown. */
function isShown(target: HTMLElement): boolean {
  return target.hidden === false;
}

function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    (target instanceof HTMLElement && target.isContentEditable)
  );
}

export function startSiteHeader(): void {
  const menuButton = element("tools-menu-button", HTMLButtonElement);
  const menu = element("tools-menu", HTMLDivElement);
  const scrim = element("header-scrim", HTMLDivElement);
  const input = element("tool-search", HTMLInputElement);
  const panel = element("search-panel", HTMLDivElement);
  const listbox = element("search-results", HTMLDivElement);
  const empty = element("search-empty", HTMLParagraphElement);

  let options: HTMLAnchorElement[] = [];
  let selected = -1;

  function updateScrim(): void {
    scrim.hidden = !isShown(menu) && !isShown(panel);
  }

  function setMenu(open: boolean): void {
    if (open) closeSearch();
    menu.hidden = !open;
    menuButton.setAttribute("aria-expanded", String(open));
    updateScrim();
  }

  function select(index: number): void {
    selected = index;
    options.forEach((option, i) => {
      option.setAttribute("aria-selected", String(i === index));
    });
    const current = options[index];
    if (current === undefined) {
      input.removeAttribute("aria-activedescendant");
      return;
    }
    input.setAttribute("aria-activedescendant", current.id);
    current.scrollIntoView({ block: "nearest" });
  }

  function closeSearch(): void {
    panel.hidden = true;
    input.setAttribute("aria-expanded", "false");
    select(-1);
    updateScrim();
  }

  function renderResults(): void {
    const groups = searchTools(input.value);
    if (input.value.trim() === "") {
      closeSearch();
      return;
    }
    setMenu(false);
    options = [];
    listbox.replaceChildren(
      ...groups.map((group) => {
        const wrapper = document.createElement("div");
        wrapper.setAttribute("role", "group");
        const heading = document.createElement("div");
        heading.id = `search-group-${group.category}`;
        heading.className =
          "px-4 pt-2.5 pb-1 font-data text-xs font-semibold tracking-[0.08em] text-muted uppercase";
        heading.textContent = `${group.label} · ${String(group.tools.length)}`;
        wrapper.setAttribute("aria-labelledby", heading.id);
        wrapper.append(heading);
        for (const tool of group.tools) {
          const option = document.createElement("a");
          option.id = `search-option-${tool.slug}`;
          option.href = toolPath(tool.slug);
          option.setAttribute("role", "option");
          option.setAttribute("aria-selected", "false");
          option.tabIndex = -1;
          option.className =
            "group grid grid-cols-[1fr_auto] items-center gap-2.5 px-4 py-2.5 text-ink no-underline hover:bg-sunk aria-selected:bg-ink aria-selected:text-panel";
          const name = document.createElement("strong");
          name.className = "font-semibold";
          name.textContent = tool.name;
          const description = document.createElement("small");
          description.className = "text-sm";
          description.textContent = tool.description;
          const text = document.createElement("span");
          text.append(name, " ", description);
          const hint = document.createElement("span");
          hint.className = "hidden font-data text-xs group-aria-selected:inline";
          hint.textContent = "Enter";
          option.append(text, hint);
          options.push(option);
          wrapper.append(option);
        }
        return wrapper;
      }),
    );
    empty.hidden = options.length > 0;
    panel.hidden = false;
    input.setAttribute("aria-expanded", "true");
    select(options.length > 0 ? 0 : -1);
    updateScrim();
  }

  menuButton.addEventListener("click", () => {
    setMenu(!isShown(menu));
  });
  scrim.addEventListener("click", () => {
    setMenu(false);
    closeSearch();
  });

  input.addEventListener("input", renderResults);
  input.addEventListener("focus", () => {
    if (input.value.trim() !== "") renderResults();
  });
  input.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (options.length === 0) return;
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      select((selected + step + options.length) % options.length);
    } else if (event.key === "Enter") {
      const current = options[selected];
      if (!isShown(panel) || current === undefined) return;
      event.preventDefault();
      window.location.assign(current.href);
    } else if (event.key === "Escape" && isShown(panel)) {
      event.preventDefault();
      closeSearch();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && isShown(menu)) {
      setMenu(false);
      menuButton.focus();
    } else if (event.key === "/" && !isTyping(event.target)) {
      event.preventDefault();
      input.focus();
    }
  });
}
