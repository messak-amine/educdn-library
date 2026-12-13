(() => {
  "use strict";

  const CFG = window.BIBLIOCLOUD_CONFIG || {};
  const STORAGE_KEYS = {
    theme: "bibliocloud_theme",
    favorites: "bibliocloud_favorites",
    viewMode: "bibliocloud_view_mode"
  };

  const state = {
    route: "catalogue",
    courses: [],
    catalogStatus: "loading",
    favorites: new Set(loadJson(STORAGE_KEYS.favorites, [])),
    filters: {
      quick: "all",
      module: null,
      category: null,
      search: ""
    },
    sort: "title-asc",
    viewMode: localStorage.getItem(STORAGE_KEYS.viewMode) || "grid",
    cdnBaseUrl: "",
    bucketBaseUrl: "",
    cdnTesting: false,
    cdnLogs: [],
    lastCdnTarget: null,
    activeModalCourse: null,
    previewTrigger: null
  };

  const els = {};

  document.addEventListener("DOMContentLoaded", init);

  async function init() {
    cacheDom();
    initTheme();
    bindEvents();
    syncRouteFromHash();
    els.cfgCdnUrl.value = CFG.cdnBaseUrl || "";
    els.cfgBucketUrl.value = CFG.bucketBaseUrl || "";
    els.cdnOriginText.textContent = window.location.origin === CFG.cdnBaseUrl
      ? `Cloud CDN · ${window.location.host}`
      : `Origine du site · ${window.location.host || "locale"}`;
    updateEndpoints();

    if (window.location.protocol === "file:") {
      els.fileProtocolNotice.hidden = false;
      state.catalogStatus = "error";
    } else {
      await loadCourses();
    }

    renderAllCatalogUI();
    populateCdnLabSelects();
  }

  function cacheDom() {
    const ids = [
      "mobileMenuBtn", "closeDrawerBtn",
      "sidebarDrawer", "drawerBackdrop", "globalSearch", "themeToggleBtn",
      "breadcrumbs", "cdnOriginText", "fileProtocolNotice", "quickFilterList",
      "countAll", "countFavorites", "moduleFilterList", "resetFiltersBtn",
      "typeFilterGroup", "statTotalDocs", "statTotalModules", "resultCount",
      "activeFiltersBar", "sortSelect",
      "coursesContainer", "emptyState", "emptyResetBtn", "cfgCdnUrl",
      "cfgBucketUrl", "cfgTargetPdf", "cacheBusterToggle", "runPairTestBtn",
      "runSingleCdnBtn", "clearCdnLogsBtn", "cdnLogBody", "curlCdnCmd", "copyCdnCmd",
      "testBucketDirectBtn", "openBucketDirectLink", "bucketResultBox", "curlBucketCmd", "copyBucketCmd",
      "pdfModal", "pdfModalBackdrop", "pdfModalClose", "pdfModalTitle",
      "pdfModalMeta", "pdfModalDownload", "pdfPreviewFrame", "pdfModalOpen",
      "pdfModalTestCdnBtn"
    ];
    ids.forEach((id) => {
      els[id] = document.getElementById(id);
    });
    els.appShell = document.querySelector(".app-shell");
    els.routeLinks = document.querySelectorAll("[data-route]");
    els.views = {
      catalogue: document.getElementById("view-catalogue"),
      "cdn-lab": document.getElementById("view-cdn-lab"),
      architecture: document.getElementById("view-architecture")
    };
    els.viewModeBtns = document.querySelectorAll("[data-view-mode]");
  }

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function buildPdfUrl(path, baseUrl) {
    const encodedPath = path.split("/").map(encodeURIComponent).join("/");
    return new URL(encodedPath, baseUrl ? `${baseUrl}/` : document.baseURI);
  }

  async function loadCourses() {
    try {
      const response = await fetch("data/catalog.json", { cache: "no-cache" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const catalog = await response.json();
      const fields = ["module", "category", "title", "path"];
      if (!Array.isArray(catalog) || !catalog.every((entry) =>
        fields.every((field) => typeof entry?.[field] === "string" && entry[field])
      )) {
        throw new Error("Format du catalogue invalide");
      }
      state.courses = catalog;
      state.catalogStatus = "ready";
    } catch (error) {
      state.catalogStatus = "error";
      console.error("Impossible de charger le catalogue.", error);
    }
  }

  /* ================= Thème ================= */
  function initTheme() {
    const saved = localStorage.getItem(STORAGE_KEYS.theme);
    const preferred = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
    setTheme(saved || preferred);
  }

  function setTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem(STORAGE_KEYS.theme, theme);
  }

  /* ================= Événements ================= */
  function bindEvents() {
    window.addEventListener("hashchange", syncRouteFromHash);

    els.themeToggleBtn.addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme");
      setTheme(current === "dark" ? "light" : "dark");
    });

    // Recherche globale + raccourcis clavier
    els.globalSearch.addEventListener("input", (e) => {
      state.filters.search = e.target.value.trim();
      if (state.route !== "catalogue" && state.filters.search) {
        navigateTo("catalogue");
      }
      renderCourses();
    });

    document.addEventListener("keydown", (e) => {
      const tag = document.activeElement?.tagName;
      const inInput = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";

      if ((e.key === "/" && !inInput) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k")) {
        e.preventDefault();
        els.globalSearch.focus();
        els.globalSearch.select();
      } else if (e.key === "Escape") {
        if (!els.pdfModal.hidden) closePdfModal();
        closeDrawer();
      }
    });

    // Tiroir mobile
    els.mobileMenuBtn.addEventListener("click", openDrawer);
    els.closeDrawerBtn.addEventListener("click", closeDrawer);
    els.drawerBackdrop.addEventListener("click", closeDrawer);

    // Accès rapide
    els.quickFilterList.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-quick]");
      if (!btn) return;
      state.filters.quick = btn.dataset.quick;
      renderAllCatalogUI();
      closeDrawer();
    });

    // Réinitialisation filtres
    els.resetFiltersBtn.addEventListener("click", resetFilters);
    els.emptyResetBtn.addEventListener("click", resetFilters);

    // Tri & mode vue
    els.sortSelect.addEventListener("change", (e) => {
      state.sort = e.target.value;
      renderCourses();
    });

    els.viewModeBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.viewMode = btn.dataset.viewMode;
        localStorage.setItem(STORAGE_KEYS.viewMode, state.viewMode);
        updateViewModeButtons();
        renderCourses();
      });
    });

    // Modale PDF
    els.pdfModalClose.addEventListener("click", closePdfModal);
    els.pdfModalBackdrop.addEventListener("click", closePdfModal);
    els.pdfModalTestCdnBtn.addEventListener("click", () => {
      els.cfgTargetPdf.value = state.activeModalCourse.path;
      resetCdnLogs();
      closePdfModal();
      navigateTo("cdn-lab");
    });

    // Inspecteur CDN
    els.cfgCdnUrl.addEventListener("input", () => {
      updateEndpoints();
      resetCdnLogs();
    });
    els.cfgBucketUrl.addEventListener("input", updateEndpoints);
    els.cfgTargetPdf.addEventListener("change", resetCdnLogs);

    els.runPairTestBtn.addEventListener("click", () => runCdnTest(2));
    els.runSingleCdnBtn.addEventListener("click", () => runCdnTest(1));
    els.clearCdnLogsBtn.addEventListener("click", resetCdnLogs);
    els.testBucketDirectBtn.addEventListener("click", runBucketDirectTest);

    document.querySelectorAll(".copy-curl-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const target = document.getElementById(btn.dataset.copyTarget);
        const old = "Copier";
        try {
          await navigator.clipboard.writeText(target.textContent);
          btn.textContent = "Copié !";
        } catch {
          // Sur le site en HTTP, le presse-papiers peut être indisponible.
          window.getSelection().selectAllChildren(target);
          btn.textContent = "Ctrl+C / ⌘C";
        }
        setTimeout(() => { btn.textContent = old; }, 1800);
      });
    });
  }

  /* ================= Navigation & Routing ================= */
  function syncRouteFromHash() {
    const raw = window.location.hash.replace("#", "") || "catalogue";
    const valid = ["catalogue", "cdn-lab", "architecture"].includes(raw) ? raw : "catalogue";
    setActiveRoute(valid);
  }

  function navigateTo(route) {
    window.location.hash = `#${route}`;
  }

  function setActiveRoute(route) {
    state.route = route;
    Object.entries(els.views).forEach(([name, section]) => {
      const active = name === route;
      section.hidden = !active;
      section.classList.toggle("is-active", active);
    });

    els.routeLinks.forEach((link) => {
      const isMatch = link.dataset.route === route;
      link.classList.toggle("is-active", isMatch);
      if (isMatch) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });

    els.appShell.classList.toggle("is-fullwidth", route !== "catalogue");
    els.mobileMenuBtn.hidden = route !== "catalogue";
    closeDrawer();
    renderBreadcrumbs();
  }

  function renderBreadcrumbs() {
    const labels = {
      catalogue: "Catalogue",
      "cdn-lab": "Démo CDN",
      architecture: "Architecture Google Cloud"
    };
    const parts = [
      `<a href="#catalogue">Accueil</a>`,
      `<span aria-hidden="true">/</span>`
    ];

    if (state.route === "catalogue" && state.filters.module !== null) {
      parts.push(`<a href="#catalogue" id="crumbResetModule">Catalogue</a>`);
      parts.push(`<span aria-hidden="true">/</span>`);
      parts.push(`<span class="breadcrumbs__current">${escapeHtml(state.filters.module)}</span>`);
    } else {
      parts.push(`<span class="breadcrumbs__current">${labels[state.route]}</span>`);
    }

    els.breadcrumbs.innerHTML = parts.join("");
    const resetLink = document.getElementById("crumbResetModule");
    if (resetLink) {
      resetLink.addEventListener("click", (e) => {
        e.preventDefault();
        state.filters.module = null;
        renderAllCatalogUI();
      });
    }
  }

  function openDrawer() {
    els.sidebarDrawer.classList.add("is-open");
    els.drawerBackdrop.hidden = false;
    els.mobileMenuBtn.setAttribute("aria-expanded", "true");
  }

  function closeDrawer() {
    els.sidebarDrawer.classList.remove("is-open");
    els.drawerBackdrop.hidden = true;
    els.mobileMenuBtn.setAttribute("aria-expanded", "false");
  }

  /* ================= Catalogue & Filtres ================= */
  function renderAllCatalogUI() {
    renderSidebarFilters();
    updateViewModeButtons();
    updateHeroStats();
    renderBreadcrumbs();
    renderCourses();
  }

  function updateHeroStats() {
    const modules = new Set(state.courses.map((c) => c.module));
    const favorites = state.courses.filter((course) => state.favorites.has(course.path));
    els.statTotalDocs.textContent = String(state.courses.length);
    els.statTotalModules.textContent = String(modules.size);
    els.countAll.textContent = String(state.courses.length);
    els.countFavorites.textContent = String(favorites.length);
  }

  function renderSidebarFilters() {
    // Accès rapide
    els.quickFilterList.querySelectorAll("[data-quick]").forEach((btn) => {
      btn.classList.toggle("is-selected", btn.dataset.quick === state.filters.quick);
    });

    // Modules
    const moduleCounts = countBy(state.courses, "module");
    const moduleEntries = [[null, state.courses.length], ...moduleCounts];
    els.moduleFilterList.innerHTML = "";
    moduleEntries.forEach(([mod, count]) => {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `filter-item ${state.filters.module === mod ? "is-selected" : ""}`;
      btn.innerHTML = `<span>${mod === null ? "Tous les modules" : escapeHtml(mod)}</span><span class="badge">${count}</span>`;
      btn.addEventListener("click", () => {
        state.filters.module = mod;
        renderAllCatalogUI();
        closeDrawer();
      });
      li.appendChild(btn);
      els.moduleFilterList.appendChild(li);
    });

    // Types de support issus des catégories du catalogue
    renderChipGroup(
      els.typeFilterGroup,
      [null, ...countBy(state.courses, "category").keys()],
      state.filters.category,
      (val) => {
        state.filters.category = val;
        renderAllCatalogUI();
      }
    );
  }

  function renderChipGroup(container, values, selected, onSelect) {
    container.innerHTML = "";
    values.forEach((val) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `chip ${selected === val ? "is-selected" : ""}`;
      btn.textContent = val ?? "Tous";
      btn.addEventListener("click", () => onSelect(val));
      container.appendChild(btn);
    });
  }

  function countBy(items, key) {
    const counts = new Map();
    items.forEach((item) => counts.set(item[key], (counts.get(item[key]) || 0) + 1));
    return counts;
  }

  function resetFilters() {
    state.filters = { quick: "all", module: null, category: null, search: "" };
    els.globalSearch.value = "";
    renderAllCatalogUI();
  }

  function normalizeSearch(text) {
    return text.normalize("NFD").replace(/\p{M}/gu, "").replace(/[’‘]/g, "'").toLocaleLowerCase("fr");
  }

  function getFilteredCourses() {
    const { quick, module, category, search } = state.filters;
    const query = normalizeSearch(search);
    const list = state.courses.filter((course) => {
      const searchable = `${course.title} ${course.module} ${course.category}`;
      return (quick !== "favorites" || state.favorites.has(course.path))
        && (module === null || course.module === module)
        && (category === null || course.category === category)
        && normalizeSearch(searchable).includes(query);
    });

    return list.sort((a, b) => {
      if (state.sort === "module") {
        return a.module.localeCompare(b.module, "fr") || a.title.localeCompare(b.title, "fr");
      }
      return a.title.localeCompare(b.title, "fr");
    });
  }

  function renderActiveFilterChips() {
    const chips = [];
    if (state.filters.quick === "favorites") chips.push({ key: "quick", label: "Favoris" });
    if (state.filters.module !== null) chips.push({ key: "module", label: state.filters.module });
    if (state.filters.category !== null) chips.push({ key: "category", label: state.filters.category });
    if (state.filters.search) chips.push({ key: "search", label: `"${state.filters.search}"` });

    els.activeFiltersBar.innerHTML = "";
    chips.forEach((chip) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "active-chip";
      btn.innerHTML = `<span>${escapeHtml(chip.label)}</span><span aria-hidden="true">×</span>`;
      btn.title = "Retirer ce filtre";
      btn.addEventListener("click", () => {
        if (chip.key === "search") {
          state.filters.search = "";
          els.globalSearch.value = "";
        } else {
          state.filters[chip.key] = chip.key === "quick" ? "all" : null;
        }
        renderAllCatalogUI();
      });
      els.activeFiltersBar.appendChild(btn);
    });
  }

  function updateViewModeButtons() {
    els.coursesContainer.classList.toggle("is-list", state.viewMode === "list");
    els.viewModeBtns.forEach((btn) => {
      const active = btn.dataset.viewMode === state.viewMode;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
  }

  function renderCourses() {
    renderActiveFilterChips();
    if (state.catalogStatus !== "ready") {
      if (state.catalogStatus === "error") {
        els.resultCount.textContent = "Impossible de charger le catalogue.";
      }
      return;
    }

    const filtered = getFilteredCourses();
    const total = state.courses.length;
    els.resultCount.textContent = total === 0
      ? "Le catalogue ne contient aucun support."
      : `${filtered.length} support${filtered.length > 1 ? "s" : ""} affiché${filtered.length > 1 ? "s" : ""} sur ${total}`;

    els.coursesContainer.innerHTML = "";
    els.emptyState.hidden = total === 0 || filtered.length > 0;

    filtered.forEach((course) => {
      const pdfUrl = buildPdfUrl(course.path);
      const isFav = state.favorites.has(course.path);

      const card = document.createElement("article");
      card.className = "course-card";
      card.innerHTML = `
        <div class="course-card__body">
          <div class="course-card__top">
            <div class="course-card__tags">
              <span class="tag tag--module">${escapeHtml(course.module)}</span>
              <span class="tag tag--type">${escapeHtml(course.category)}</span>
            </div>
            <button type="button" class="fav-btn ${isFav ? "is-fav" : ""}" aria-label="${isFav ? "Retirer des favoris" : "Ajouter aux favoris"}" title="Favori">
              <svg viewBox="0 0 20 20" class="icon-sm" fill="${isFav ? "currentColor" : "none"}">
                <path d="m10 2.5 2.3 4.7 5.2.7-3.8 3.6.9 5.2-4.6-2.4-4.6 2.4.9-5.2-3.8-3.6 5.2-.7L10 2.5Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
              </svg>
            </button>
          </div>
          <h3 class="course-card__title">${escapeHtml(course.title)}</h3>
        </div>
        <div class="course-card__actions">
          <button type="button" class="btn btn--secondary btn--sm preview-btn">Aperçu PDF</button>
          <a href="${escapeAttr(pdfUrl)}" class="btn btn--primary btn--sm" download="${escapeAttr(course.path.split("/").pop())}">Télécharger</a>
        </div>
      `;

      card.querySelector(".fav-btn").addEventListener("click", () => toggleFavorite(course.path));
      card.querySelector(".preview-btn").addEventListener("click", (event) => openPdfModal(course, event.currentTarget));
      els.coursesContainer.appendChild(card);
    });
  }

  function toggleFavorite(path) {
    if (state.favorites.has(path)) {
      state.favorites.delete(path);
    } else {
      state.favorites.add(path);
    }
    localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify([...state.favorites]));
    updateHeroStats();
    renderCourses();
  }

  /* ================= Modale Aperçu PDF ================= */
  function openPdfModal(course, trigger) {
    state.activeModalCourse = course;
    state.previewTrigger = trigger;
    const url = buildPdfUrl(course.path);
    els.pdfModalMeta.textContent = `${course.module} · ${course.category}`;
    els.pdfModalTitle.textContent = course.title;
    els.pdfModalDownload.href = url;
    els.pdfModalDownload.download = course.path.split("/").pop();
    els.pdfModalOpen.href = url;
    els.pdfPreviewFrame.src = url;
    els.pdfModal.hidden = false;
    els.pdfModalClose.focus();
  }

  function closePdfModal() {
    els.pdfModal.hidden = true;
    els.pdfPreviewFrame.src = "about:blank";
    state.activeModalCourse = null;
    state.previewTrigger?.focus();
    state.previewTrigger = null;
  }

  /* ================= Inspecteur CDN & Test du bucket ================= */
  function populateCdnLabSelects() {
    state.courses.forEach((course) => {
      els.cfgTargetPdf.add(new Option(`${course.module} — ${course.title}`, course.path));
    });
    if (!state.courses.length) {
      els.cfgTargetPdf.add(new Option("Aucun PDF disponible", ""));
    }
    updateCurlCommands();
  }

  function readBaseUrl(input) {
    input.setCustomValidity("");
    if (!input.value.trim()) return "";

    try {
      const url = new URL(input.value);
      if (["http:", "https:"].includes(url.protocol) && !url.username && !url.password && !url.search && !url.hash) {
        return url.origin + url.pathname.replace(/\/+$/, "");
      }
    } catch {
      // Le champ reste modifiable pendant la saisie.
    }
    input.setCustomValidity("Saisissez une URL HTTP(S) sans paramètres ni fragment.");
    return "";
  }

  function updateEndpoints() {
    state.cdnBaseUrl = readBaseUrl(els.cfgCdnUrl);
    state.bucketBaseUrl = readBaseUrl(els.cfgBucketUrl);
    updateCurlCommands();
  }

  function updateCurlCommands() {
    const path = els.cfgTargetPdf.value;
    const cdnTarget = state.lastCdnTarget ||
      (path && els.cfgCdnUrl.validity.valid && buildPdfUrl(path, state.cdnBaseUrl));
    const bucketTarget = path && state.bucketBaseUrl && buildPdfUrl(path, state.bucketBaseUrl);
    const previousBucketTarget = els.openBucketDirectLink.href;

    els.cfgTargetPdf.disabled = !path || state.cdnTesting;
    els.cfgCdnUrl.disabled = els.clearCdnLogsBtn.disabled = state.cdnTesting;
    els.pdfModalTestCdnBtn.disabled = state.cdnTesting;
    els.runPairTestBtn.disabled = els.runSingleCdnBtn.disabled = !cdnTarget || state.cdnTesting;
    els.copyCdnCmd.disabled = !cdnTarget;
    els.testBucketDirectBtn.disabled = els.copyBucketCmd.disabled = !bucketTarget;
    els.openBucketDirectLink.hidden = !bucketTarget;

    els.curlCdnCmd.textContent = cdnTarget
      ? `curl -sS -D - -o /dev/null ${quoteUrl(cdnTarget)}`
      : "Sélectionnez un PDF et vérifiez l’URL Cloud CDN.";
    els.curlBucketCmd.textContent = bucketTarget
      ? `curl -i ${quoteUrl(bucketTarget)}`
      : "Sélectionnez un PDF et renseignez l’URL du bucket.";

    if (bucketTarget) {
      els.openBucketDirectLink.href = bucketTarget;
    } else {
      els.openBucketDirectLink.removeAttribute("href");
    }
    if (!bucketTarget || bucketTarget.href !== previousBucketTarget) {
      els.bucketResultBox.textContent = bucketTarget
        ? "Lancez le test pour vérifier le statut HTTP de la réponse."
        : "Renseignez l’URL du bucket Cloud Storage et sélectionnez un PDF.";
    }
  }

  function quoteUrl(url) {
    return `'${url.href.replace(/'/g, "'\\''")}'`;
  }

  function resetCdnLogs() {
    state.lastCdnTarget = null;
    state.cdnLogs = [];
    renderCdnLogs();
    updateCurlCommands();
  }

  async function runCdnTest(requestCount) {
    const target = buildPdfUrl(els.cfgTargetPdf.value, state.cdnBaseUrl);
    if (requestCount === 2 && els.cacheBusterToggle.checked) {
      target.searchParams.set("demo", Date.now());
    }
    state.lastCdnTarget = target;
    state.cdnTesting = true;
    updateCurlCommands();
    try {
      for (let i = 0; i < requestCount; i += 1) {
        await runCdnFetch(target);
      }
    } finally {
      state.cdnTesting = false;
      updateCurlCommands();
    }
  }

  // Même convention que le rapport de monitoring, uniquement pour le CDN configuré.
  function estimateCache(response) {
    if (response.status !== 200 || new URL(response.url).origin !== CFG.cdnBaseUrl) {
      return "Indéterminé";
    }
    const age = response.headers.get("Age");
    if (age !== null) return /^\d+$/.test(age) ? "HIT probable" : "Indéterminé";
    // En CORS, l’absence d’un en-tête peut simplement signifier qu’il est masqué.
    return response.type === "cors" ? "Indéterminé" : "MISS probable";
  }

  async function runCdnFetch(targetUrl) {
    const started = performance.now();
    let entry;
    try {
      const res = await fetch(targetUrl, { cache: "no-store", credentials: "omit" });
      await res.arrayBuffer();
      entry = {
        status: `${res.status} ${res.statusText}`.trim(),
        ok: res.ok,
        cache: estimateCache(res),
        age: res.headers.get("Age") ?? "—",
        cacheControl: res.headers.get("Cache-Control") ?? "—"
      };
    } catch {
      entry = {
        status: "Réseau ou CORS",
        ok: false,
        cache: "Indéterminé",
        age: "—",
        cacheControl: "—"
      };
    }

    entry.latency = `${Math.round(performance.now() - started)} ms`;
    state.cdnLogs.push(entry);
    renderCdnLogs();
  }

  function renderCdnLogs() {
    if (!state.cdnLogs.length) {
      els.cdnLogBody.innerHTML = `<tr class="log-table__empty"><td colspan="6">Aucune requête envoyée. Cliquez sur « Lancer 2 requêtes successives ».</td></tr>`;
      return;
    }

    els.cdnLogBody.innerHTML = state.cdnLogs.map((row, index) => {
      const cachePillClass = row.cache === "HIT probable" ? "pill--success"
        : row.cache === "MISS probable" ? "pill--warning" : "pill--info";
      return `
        <tr>
          <td>#${index + 1}</td>
          <td><span class="pill ${row.ok ? "pill--success" : "pill--danger"}">${escapeHtml(row.status)}</span></td>
          <td><span class="pill ${cachePillClass}">${row.cache}</span></td>
          <td>${escapeHtml(String(row.age))}</td>
          <td>${escapeHtml(row.latency)}</td>
          <td>${escapeHtml(row.cacheControl)}</td>
        </tr>
      `;
    }).join("");
  }

  async function runBucketDirectTest() {
    const bucketUrl = els.openBucketDirectLink.href;
    els.bucketResultBox.innerHTML = `<p>Requête directe vers <code>${escapeHtml(bucketUrl)}</code> en cours...</p>`;

    try {
      const res = await fetch(bucketUrl, { cache: "no-store", credentials: "omit" });
      if (bucketUrl !== els.openBucketDirectLink.href) return;
      if (res.status === 403) {
        els.bucketResultBox.innerHTML = `
          <p><span class="pill pill--danger">HTTP 403 Forbidden</span> — Accès direct au PDF refusé.</p>
        `;
      } else {
        els.bucketResultBox.innerHTML = `
          <p><span class="pill pill--warning">HTTP ${res.status}</span> — Un statut 403 est attendu pour ce test.</p>
        `;
      }
    } catch {
      if (bucketUrl !== els.openBucketDirectLink.href) return;
      els.bucketResultBox.innerHTML = `
        <p><span class="pill pill--warning">Statut HTTP indisponible</span> — La requête a échoué (réseau ou CORS).</p>
        <p>Ouvrez l’URL du bucket dans un onglet ou utilisez la commande <code>curl</code> pour vérifier la réponse directe.</p>
      `;
    }
  }

  /* ================= Utilitaires ================= */
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function escapeAttr(str) {
    return escapeHtml(str).replace(/'/g, "&#39;");
  }
})();
