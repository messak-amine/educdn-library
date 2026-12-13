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
    cfBaseUrl: "",
    s3BaseUrl: "",
    cfTesting: false,
    cfLogs: [],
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
    els.cfgCloudFrontUrl.value = CFG.cloudFrontBaseUrl || "";
    els.cfgS3Url.value = CFG.s3DirectBaseUrl || "";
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
      "activeFiltersBar", "sortSelect", "catalogDownloadError",
      "coursesContainer", "emptyState", "emptyResetBtn", "cfgCloudFrontUrl",
      "cfgS3Url", "cfgTargetPdf", "cacheBusterToggle", "runPairTestBtn",
      "runSingleCfBtn", "clearCfLogsBtn", "cfLogBody", "curlCfCmd", "copyCfCmd",
      "testS3DirectBtn", "openS3DirectLink", "s3ResultBox", "curlS3Cmd", "copyS3Cmd",
      "pdfModal", "pdfModalBackdrop", "pdfModalClose", "pdfModalTitle",
      "pdfModalMeta", "pdfModalDownload", "pdfPreviewFrame", "pdfModalOpen",
      "pdfModalDownloadError", "pdfModalTestCdnBtn"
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
    els.pdfModalDownload.addEventListener("click", downloadPdf);
    els.pdfModalTestCdnBtn.addEventListener("click", () => {
      els.cfgTargetPdf.value = state.activeModalCourse.path;
      updateCurlCommands();
      closePdfModal();
      navigateTo("cdn-lab");
    });

    // Inspecteur CDN
    els.cfgCloudFrontUrl.addEventListener("input", () => {
      updateEndpoints();
      renderCourses();
    });
    els.cfgS3Url.addEventListener("input", updateEndpoints);
    els.cfgTargetPdf.addEventListener("change", updateCurlCommands);

    els.runPairTestBtn.addEventListener("click", () => runCloudFrontTest(2));
    els.runSingleCfBtn.addEventListener("click", () => runCloudFrontTest(1));
    els.clearCfLogsBtn.addEventListener("click", () => {
      state.cfLogs = [];
      renderCfLogs();
    });
    els.testS3DirectBtn.addEventListener("click", runS3DirectTest);

    document.querySelectorAll(".copy-curl-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = document.getElementById(btn.dataset.copyTarget);
        if (!target) return;
        navigator.clipboard?.writeText(target.textContent).then(() => {
          const old = btn.textContent;
          btn.textContent = "Copié !";
          setTimeout(() => { btn.textContent = old; }, 1400);
        }).catch(() => {});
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
      "cdn-lab": "Démo CDN (Miss / Hit & bucket)",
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
      const pdfUrl = buildPdfUrl(course.path, state.cfBaseUrl);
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
      card.querySelector("a[download]").addEventListener("click", downloadPdf);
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
    const url = buildPdfUrl(course.path, state.cfBaseUrl);
    els.pdfModalMeta.textContent = `${course.module} · ${course.category}`;
    els.pdfModalTitle.textContent = course.title;
    els.pdfModalDownload.href = url;
    els.pdfModalDownload.download = course.path.split("/").pop();
    els.pdfModalOpen.href = url;
    els.pdfModalDownloadError.hidden = true;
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

  async function downloadPdf(event) {
    const link = event.currentTarget;
    const error = link === els.pdfModalDownload ? els.pdfModalDownloadError : els.catalogDownloadError;
    error.hidden = true;
    if (link.origin === window.location.origin) return;

    // L'attribut download seul ne déclenche pas de téléchargement depuis une autre origine.
    event.preventDefault();
    try {
      const response = await fetch(link.href);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const objectUrl = URL.createObjectURL(await response.blob());
      const download = document.createElement("a");
      download.href = objectUrl;
      download.download = link.download;
      download.click();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch {
      error.hidden = false;
    }
  }

  /* ================= Inspecteur CDN & Test S3 ================= */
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
    state.cfBaseUrl = readBaseUrl(els.cfgCloudFrontUrl);
    state.s3BaseUrl = readBaseUrl(els.cfgS3Url);
    els.cdnOriginText.textContent = state.cfBaseUrl
      ? `Cloud CDN : ${state.cfBaseUrl}`
      : `Origine active (${window.location.host || "locale"})`;
    updateCurlCommands();
  }

  function updateCurlCommands() {
    const path = els.cfgTargetPdf.value;
    const cfTarget = path && els.cfgCloudFrontUrl.validity.valid && buildPdfUrl(path, state.cfBaseUrl);
    const s3Target = path && state.s3BaseUrl && buildPdfUrl(path, state.s3BaseUrl);
    const previousS3Target = els.openS3DirectLink.href;

    els.cfgTargetPdf.disabled = !path;
    els.runPairTestBtn.disabled = els.runSingleCfBtn.disabled = !cfTarget || state.cfTesting;
    els.copyCfCmd.disabled = !cfTarget;
    els.testS3DirectBtn.disabled = els.copyS3Cmd.disabled = !s3Target;
    els.openS3DirectLink.hidden = !s3Target;

    els.curlCfCmd.textContent = cfTarget
      ? `curl -sS -D - -o /dev/null ${quoteUrl(cfTarget)}`
      : "Sélectionnez un PDF et vérifiez l’URL Cloud CDN.";
    els.curlS3Cmd.textContent = s3Target
      ? `curl -i ${quoteUrl(s3Target)}`
      : "Sélectionnez un PDF et renseignez l’URL du bucket.";

    if (s3Target) {
      els.openS3DirectLink.href = s3Target;
    } else {
      els.openS3DirectLink.removeAttribute("href");
    }
    if (!s3Target || s3Target.href !== previousS3Target) {
      els.s3ResultBox.textContent = s3Target
        ? "Lancez le test pour vérifier le statut HTTP de la réponse."
        : "Renseignez l’URL du bucket Cloud Storage et sélectionnez un PDF.";
    }
  }

  function quoteUrl(url) {
    return `'${url.href.replace(/'/g, "'\\''")}'`;
  }

  async function runCloudFrontTest(requestCount) {
    const target = buildPdfUrl(els.cfgTargetPdf.value, state.cfBaseUrl);
    if (requestCount === 2 && els.cacheBusterToggle.checked) {
      target.searchParams.set("demo", Date.now());
    }
    state.cfTesting = true;
    updateCurlCommands();
    try {
      for (let i = 0; i < requestCount; i += 1) {
        await runCloudFrontFetch(target);
      }
    } finally {
      state.cfTesting = false;
      updateCurlCommands();
    }
  }

  async function runCloudFrontFetch(targetUrl) {
    const started = performance.now();
    let entry;

    try {
      const res = await fetch(targetUrl, { method: "GET", cache: "no-store" });
      const elapsed = Math.round(performance.now() - started);
      const xCache = res.headers.get("x-cache");
      const age = res.headers.get("age");
      const pop = res.headers.get("x-amz-cf-pop");

      await res.arrayBuffer();

      entry = {
        index: state.cfLogs.length + 1,
        status: `${res.status} ${res.statusText}`.trim(),
        ok: res.ok,
        xCache: xCache || "Absent ou non exposé",
        age: age ?? "—",
        latency: `${elapsed} ms`,
        info: pop || "Vérifiez les en-têtes avec curl."
      };
    } catch (err) {
      const elapsed = Math.round(performance.now() - started);
      entry = {
        index: state.cfLogs.length + 1,
        status: "Erreur réseau",
        ok: false,
        xCache: "—",
        age: "—",
        latency: `${elapsed} ms`,
        info: err.message || "Échec fetch (vérifiez HTTP / CORS)"
      };
    }

    state.cfLogs.push(entry);
    renderCfLogs();
  }

  function renderCfLogs() {
    if (!state.cfLogs.length) {
      els.cfLogBody.innerHTML = `<tr class="log-table__empty"><td colspan="6">Aucune requête envoyée. Cliquez sur « Lancer 2 requêtes successives ».</td></tr>`;
      return;
    }

    els.cfLogBody.innerHTML = state.cfLogs.map((row) => {
      const isHit = /hit/i.test(row.xCache);
      const isMiss = /miss/i.test(row.xCache);
      const cachePillClass = isHit ? "pill--success" : (isMiss ? "pill--warning" : "pill--info");
      return `
        <tr>
          <td>#${row.index}</td>
          <td><span class="pill ${row.ok ? "pill--success" : "pill--danger"}">${escapeHtml(row.status)}</span></td>
          <td><span class="pill ${cachePillClass}">${escapeHtml(row.xCache)}</span></td>
          <td>${escapeHtml(String(row.age))}</td>
          <td>${escapeHtml(row.latency)}</td>
          <td>${escapeHtml(row.info)}</td>
        </tr>
      `;
    }).join("");
  }

  async function runS3DirectTest() {
    const s3Url = els.openS3DirectLink.href;
    els.s3ResultBox.innerHTML = `<p>Requête directe vers <code>${escapeHtml(s3Url)}</code> en cours...</p>`;

    try {
      const res = await fetch(s3Url, { method: "GET", mode: "cors", cache: "no-store" });
      if (s3Url !== els.openS3DirectLink.href) return;
      if (res.status === 403) {
        els.s3ResultBox.innerHTML = `
          <p><span class="pill pill--danger">HTTP 403 Forbidden</span> — Accès direct au PDF refusé.</p>
        `;
      } else {
        els.s3ResultBox.innerHTML = `
          <p><span class="pill pill--warning">HTTP ${res.status}</span> — Un statut 403 est attendu pour ce test.</p>
        `;
      }
    } catch {
      if (s3Url !== els.openS3DirectLink.href) return;
      els.s3ResultBox.innerHTML = `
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
