// Prototype wiring for the static mockups. Links the pages together so the flow can be clicked through.
// Not product code: the real site builds these behaviours from docs/DESIGN.md.
(() => {
  const page = location.pathname.split("/").pop().replace(/\.html$/, "") || "index";
  const isDark = page.endsWith("-dark");
  const base = page.replace(/-dark$/, "");
  const hasDark = new Set(["index", "compress", "crop"]);
  // The menu and search boards are drawn over the Merge PDF page.
  const underlay = "merge";

  const urlFor = (name, hash = "") => (isDark && hasDark.has(name) ? `${name}-dark` : name) + ".html" + hash;
  const go = (name, hash) => { location.href = urlFor(name, hash); };

  const toast = (text) => {
    let el = document.getElementById("proto-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "proto-toast";
      el.setAttribute("role", "status");
      el.style.cssText = "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:100;padding:12px 18px;background:var(--header-bg);color:var(--header-fg);border:1px solid var(--header-edge);font:600 15px var(--font-body)";
      document.body.append(el);
    }
    el.textContent = text;
    el.hidden = false;
    clearTimeout(el.dataset.t);
    el.dataset.t = setTimeout(() => { el.hidden = true; }, 1800);
  };

  const routes = {
    "Merge PDF": ["merge"],
    "Split PDF": ["pages"],
    "Organize pages": ["organize"],
    "Compress PDF": ["compress"],
    "Crop image": ["crop"],
    "PDF tools": ["index", "#c-pdf"],
    "Image tools": ["index", "#c-image"],
  };
  const label = (a) => (a.querySelector("strong")?.textContent ?? a.textContent).replace(/\s+/g, " ").trim();

  for (const a of document.querySelectorAll('a[href="#"]')) {
    if (a.classList.contains("brand")) { a.href = urlFor("index"); continue; }
    const route = routes[label(a)];
    if (route) { a.href = urlFor(route[0], route[1] ?? ""); continue; }
    a.addEventListener("click", (e) => { e.preventDefault(); toast(`"${label(a)}" is not in the mockup yet`); });
  }

  for (const b of document.querySelectorAll("button.hdr-btn")) {
    if (b.getAttribute("aria-controls") === "tools-menu") {
      b.addEventListener("click", () => go(base === "menu" ? underlay : "menu"));
    } else if (b.getAttribute("aria-label")?.startsWith("Theme")) {
      b.addEventListener("click", () => {
        if (!hasDark.has(base)) { toast("No dark mockup for this page"); return; }
        location.href = (isDark ? base : `${base}-dark`) + ".html" + location.hash;
      });
    }
  }

  for (const input of document.querySelectorAll('input[type="search"]')) {
    if (base === "search") continue;
    input.addEventListener("click", () => go("search"));
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") go("search"); });
  }

  const overlay = base === "menu" || base === "search";
  document.querySelector(".scrim")?.addEventListener("click", () => go(underlay));
  document.addEventListener("keydown", (e) => {
    const typing = e.target instanceof HTMLInputElement;
    if (e.key === "Escape" && overlay) go(underlay);
    if (e.key === "/" && !typing && base !== "search") { e.preventDefault(); go("search"); }
  });
})();
