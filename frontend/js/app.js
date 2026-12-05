(() => {
  "use strict";

  const CFG = window.BIBLIOCLOUD_CONFIG || {};
  const STORAGE_KEYS = {
    theme: "bibliocloud_theme",
    favorites: "bibliocloud_favorites",
    viewMode: "bibliocloud_view_mode"
  };

  /** Données de secours si ouvert en file:// (CORS empêche fetch sur fichier local). */
  const FALLBACK_COURSES = [
    {
      id: "cloud-01",
      title: "Architecture AWS S3 & CloudFront avec OAC",
      module: "Cloud Computing",
      type: "Cours",
      semester: "S3",
      instructor: "Pr. El Amrani",
      pages: 24,
      sizeMb: 1.4,
      updatedAt: "2026-11-28",
      description: "Principes des réseaux de diffusion de contenu (CDN), sécurisation d'un bucket S3 privé via Origin Access Control et politiques de cache Miss/Hit.",
      file: "pdfs/cloud-01-s3-cloudfront-oac.pdf"
    },
    {
      id: "cloud-02",
      title: "TP : Déploiement CDN & Validation X-Cache",
      module: "Cloud Computing",
      type: "TP",
      semester: "S3",
      instructor: "Équipe Cloud",
      pages: 12,
      sizeMb: 0.9,
      updatedAt: "2026-12-01",
      description: "Travaux pratiques guidés : configuration du bucket S3, création de la distribution CloudFront et tests curl des en-têtes Miss puis Hit.",
      file: "pdfs/cloud-02-tp-cdn-cache.pdf"
    },
    {
      id: "net-01",
      title: "HTTP/2, TLS 1.3 et En-têtes de Cache",
      module: "Réseaux & Sécurité",
      type: "Cours",
      semester: "S3",
      instructor: "Pr. Benali",
      pages: 32,
      sizeMb: 2.1,
      updatedAt: "2026-11-20",
      description: "Fonctionnement détaillé de Cache-Control, ETag, Age, X-Cache et terminaison TLS aux points de présence (Edge POP).",
      file: "pdfs/net-01-http-cache-tls.pdf"
    },
    {
      id: "net-02",
      title: "TD : Politiques IAM, Bucket Policies & CORS",
      module: "Réseaux & Sécurité",
      type: "TD",
      semester: "S2",
      instructor: "Pr. Benali",
      pages: 16,
      sizeMb: 1.1,
      updatedAt: "2026-10-15",
      description: "Exercices corrigés sur le principe du moindre privilège, le blocage d'accès public S3 et les en-têtes CORS.",
      file: "pdfs/net-02-iam-cors-td.pdf"
    },
    {
      id: "dist-01",
      title: "Systèmes Distribués : Cohérence & Réplication",
      module: "Systèmes Distribués",
      type: "Cours",
      semester: "S3",
      instructor: "Pr. Haddad",
      pages: 40,
      sizeMb: 2.8,
      updatedAt: "2026-11-12",
      description: "Théorème CAP, invalidation de cache distribué, TTL adaptatif et tolérance aux pannes à l'échelle mondiale.",
      file: "pdfs/dist-01-coherence-replication.pdf"
    },
    {
      id: "devops-01",
      title: "CI/CD : Synchronisation S3 & Invalidation CloudFront",
      module: "DevOps & CI/CD",
      type: "Fiche",
      semester: "S3",
      instructor: "M. Tazi",
      pages: 8,
      sizeMb: 0.6,
      updatedAt: "2026-12-03",
      description: "Fiche mémo pour automatiser aws s3 sync et create-invalidation lors de la fusion des branches Git.",
      file: "pdfs/devops-01-cicd-cloudfront.pdf"
    },
    {
      id: "db-01",
      title: "Stockage Objet vs Bases Relationnelles & NoSQL",
      module: "Bases de Données",
      type: "Cours",
      semester: "S1",
      instructor: "Pr. Chraïbi",
      pages: 28,
      sizeMb: 1.8,
      updatedAt: "2026-09-25",
      description: "Comparatif d'architectures pour stocker des métadonnées structurées et des fichiers binaires volumineux (PDF, médias).",
      file: "pdfs/db-01-stockage-objet-nosql.pdf"
    },
    {
      id: "cloud-03",
      title: "Fiche Synthèse : Préparer la Soutenance AWS",
      module: "Cloud Computing",
      type: "Fiche",
      semester: "S3",
      instructor: "Équipe Projet",
      pages: 6,
      sizeMb: 0.5,
      updatedAt: "2026-12-04",
      description: "Checklist de démonstration : preuve de téléchargement CloudFront, refus 403 sur S3 et capture Miss/Hit.",
      file: "pdfs/cloud-03-soutenance-checklist.pdf"
    }
  ];

  const state = {
    route: "catalogue",
    courses: [],
    favorites: new Set(loadJson(STORAGE_KEYS.favorites, [])),
    filters: {
      quick: "all",
      module: "all",
      type: "all",
      semester: "all",
      search: ""
    },
    sort: "recent",
    viewMode: localStorage.getItem(STORAGE_KEYS.viewMode) || "grid",
    cfBaseUrl: normalizeBaseUrl(CFG.cloudFrontBaseUrl || ""),
    s3BaseUrl: normalizeBaseUrl(CFG.s3DirectBaseUrl || ""),
    cfLogs: [],
    activeModalCourse: null
  };

  const els = {};

  document.addEventListener("DOMContentLoaded", init);

  async function init() {
    cacheDom();
    applyBranding();
    initTheme();
    bindEvents();

    if (window.location.protocol === "file:") {
      els.fileProtocolNotice.hidden = false;
    }

    await loadCourses();
    renderAllCatalogUI();
    populateCdnLabSelects();
    updateCdnOriginBadge();
    syncRouteFromHash();
  }

  function cacheDom() {
    const ids = [
      "appBrandName", "appBrandSubtitle", "mobileMenuBtn", "closeDrawerBtn",
      "sidebarDrawer", "drawerBackdrop", "globalSearch", "themeToggleBtn",
      "breadcrumbs", "cdnOriginText", "fileProtocolNotice", "quickFilterList",
      "countAll", "countFavorites", "moduleFilterList", "resetFiltersBtn",
      "typeFilterGroup", "semesterFilterGroup", "statTotalDocs", "statTotalModules",
      "statTotalSize", "resultCount", "activeFiltersBar", "sortSelect",
      "coursesContainer", "emptyState", "emptyResetBtn", "cfgCloudFrontUrl",
      "cfgS3Url", "cfgTargetPdf", "cacheBusterToggle", "runPairTestBtn",
      "runSingleCfBtn", "clearCfLogsBtn", "cfLogBody", "curlCfCmd",
      "testS3DirectBtn", "openS3DirectLink", "s3ResultBox", "curlS3Cmd",
      "pdfModal", "pdfModalBackdrop", "pdfModalClose", "pdfModalTitle",
      "pdfModalMeta", "pdfModalDownload", "pdfPreviewFrame", "pdfModalUrl",
      "pdfModalTestCdnBtn", "main-content"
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

  function applyBranding() {
    if (CFG.appName) els.appBrandName.textContent = CFG.appName;
    if (CFG.subtitle) els.appBrandSubtitle.textContent = CFG.subtitle;
  }

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function normalizeBaseUrl(url) {
    return (url || "").trim().replace(/\/+$/, "");
  }

  function buildCloudFrontUrl(filePath) {
    const clean = filePath.replace(/^\/+/, "");
    return state.cfBaseUrl ? `${state.cfBaseUrl}/${clean}` : clean;
  }

  function buildS3DirectUrl(filePath) {
    const clean = filePath.replace(/^\/+/, "");
    return state.s3BaseUrl ? `${state.s3BaseUrl}/${clean}` : clean;
  }

  async function loadCourses() {
    const manifestPath = CFG.coursesManifestPath || "data/courses.json";
    try {
      const response = await fetch(manifestPath, { cache: "no-cache" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = await response.json();
      state.courses = Array.isArray(payload.courses) ? payload.courses : FALLBACK_COURSES;
    } catch {
      state.courses = FALLBACK_COURSES;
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
      if (state.activeModalCourse) {
        els.cfgTargetPdf.value = state.activeModalCourse.file;
        updateCurlCommands();
      }
      closePdfModal();
      navigateTo("cdn-lab");
    });

    // Inspecteur CDN
    els.cfgCloudFrontUrl.addEventListener("input", () => {
      state.cfBaseUrl = normalizeBaseUrl(els.cfgCloudFrontUrl.value);
      updateCdnOriginBadge();
      updateCurlCommands();
      renderCourses();
    });

    els.cfgS3Url.addEventListener("input", () => {
      state.s3BaseUrl = normalizeBaseUrl(els.cfgS3Url.value);
      updateCurlCommands();
    });

    els.cfgTargetPdf.addEventListener("change", updateCurlCommands);

    els.runPairTestBtn.addEventListener("click", runSequentialMissHitDemo);
    els.runSingleCfBtn.addEventListener("click", () => runCloudFrontFetch(false));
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
        });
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
    closeDrawer();
    renderBreadcrumbs();
  }

  function renderBreadcrumbs() {
    const labels = {
      catalogue: "Catalogue",
      "cdn-lab": "Démo CDN (Miss / Hit & S3)",
      architecture: "Architecture AWS"
    };
    const parts = [
      `<a href="#catalogue">Accueil</a>`,
      `<span aria-hidden="true">/</span>`
    ];

    if (state.route === "catalogue" && state.filters.module !== "all") {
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
        state.filters.module = "all";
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
    const totalMb = state.courses.reduce((acc, c) => acc + (Number(c.sizeMb) || 0), 0);
    els.statTotalDocs.textContent = String(state.courses.length);
    els.statTotalModules.textContent = String(modules.size);
    els.statTotalSize.textContent = `${totalMb.toFixed(1)} Mo`;
    els.countAll.textContent = String(state.courses.length);
    els.countFavorites.textContent = String(state.favorites.size);
  }

  function renderSidebarFilters() {
    // Accès rapide
    els.quickFilterList.querySelectorAll("[data-quick]").forEach((btn) => {
      btn.classList.toggle("is-selected", btn.dataset.quick === state.filters.quick);
    });

    // Modules
    const moduleCounts = countBy(state.courses, "module");
    const moduleEntries = [["all", state.courses.length], ...Object.entries(moduleCounts)];
    els.moduleFilterList.innerHTML = "";
    moduleEntries.forEach(([mod, count]) => {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `filter-item ${state.filters.module === mod ? "is-selected" : ""}`;
      btn.innerHTML = `<span>${mod === "all" ? "Tous les modules" : escapeHtml(mod)}</span><span class="badge">${count}</span>`;
      btn.addEventListener("click", () => {
        state.filters.module = mod;
        renderAllCatalogUI();
        closeDrawer();
      });
      li.appendChild(btn);
      els.moduleFilterList.appendChild(li);
    });

    // Chips Type & Semestre
    renderChipGroup(
      els.typeFilterGroup,
      ["all", ...Object.keys(countBy(state.courses, "type"))],
      state.filters.type,
      (val) => {
        state.filters.type = val;
        renderAllCatalogUI();
      }
    );

    renderChipGroup(
      els.semesterFilterGroup,
      ["all", ...Object.keys(countBy(state.courses, "semester")).sort()],
      state.filters.semester,
      (val) => {
        state.filters.semester = val;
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
      btn.textContent = val === "all" ? "Tous" : val;
      btn.addEventListener("click", () => onSelect(val));
      container.appendChild(btn);
    });
  }

  function countBy(items, key) {
    return items.reduce((acc, item) => {
      const val = item[key];
      if (val) acc[val] = (acc[val] || 0) + 1;
      return acc;
    }, {});
  }

  function resetFilters() {
    state.filters = { quick: "all", module: "all", type: "all", semester: "all", search: "" };
    els.globalSearch.value = "";
    renderAllCatalogUI();
  }

  function getFilteredCourses() {
    const q = state.filters.search.toLowerCase();
    const list = state.courses.filter((course) => {
      if (state.filters.quick === "favorites" && !state.favorites.has(course.id)) return false;
      if (state.filters.module !== "all" && course.module !== state.filters.module) return false;
      if (state.filters.type !== "all" && course.type !== state.filters.type) return false;
      if (state.filters.semester !== "all" && course.semester !== state.filters.semester) return false;
      if (q) {
        const hay = `${course.title} ${course.module} ${course.type} ${course.instructor} ${course.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      switch (state.sort) {
        case "title-asc":
          return a.title.localeCompare(b.title, "fr");
        case "module":
          return a.module.localeCompare(b.module, "fr");
        case "size-desc":
          return (b.sizeMb || 0) - (a.sizeMb || 0);
        case "recent":
        default:
          return String(b.updatedAt).localeCompare(String(a.updatedAt));
      }
    });
  }

  function renderActiveFilterChips() {
    const chips = [];
    if (state.filters.quick === "favorites") chips.push({ key: "quick", label: "Favoris" });
    if (state.filters.module !== "all") chips.push({ key: "module", label: state.filters.module });
    if (state.filters.type !== "all") chips.push({ key: "type", label: state.filters.type });
    if (state.filters.semester !== "all") chips.push({ key: "semester", label: state.filters.semester });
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
          state.filters[chip.key] = "all";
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
    const filtered = getFilteredCourses();
    const total = state.courses.length;
    els.resultCount.textContent = `${filtered.length} support${filtered.length > 1 ? "s" : ""} affiché${filtered.length > 1 ? "s" : ""} sur ${total}`;

    els.coursesContainer.innerHTML = "";
    els.emptyState.hidden = filtered.length > 0;

    filtered.forEach((course) => {
      const pdfUrl = buildCloudFrontUrl(course.file);
      const isFav = state.favorites.has(course.id);

      const card = document.createElement("article");
      card.className = "course-card";
      card.innerHTML = `
        <div class="course-card__body">
          <div class="course-card__top">
            <div class="course-card__tags">
              <span class="tag tag--module">${escapeHtml(course.module)}</span>
              <span class="tag tag--type">${escapeHtml(course.type)}</span>
              <span class="tag tag--sem">${escapeHtml(course.semester)}</span>
            </div>
            <button type="button" class="fav-btn ${isFav ? "is-fav" : ""}" aria-label="${isFav ? "Retirer des favoris" : "Ajouter aux favoris"}" title="Favori">
              <svg viewBox="0 0 20 20" class="icon-sm" fill="${isFav ? "currentColor" : "none"}">
                <path d="m10 2.5 2.3 4.7 5.2.7-3.8 3.6.9 5.2-4.6-2.4-4.6 2.4.9-5.2-3.8-3.6 5.2-.7L10 2.5Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
              </svg>
            </button>
          </div>
          <h3 class="course-card__title">${escapeHtml(course.title)}</h3>
          <p class="course-card__desc">${escapeHtml(course.description)}</p>
        </div>
        <div>
          <div class="course-card__meta">
            <span>${escapeHtml(course.instructor)}</span>
            <span>${course.pages} pages</span>
            <span>${course.sizeMb} Mo</span>
            <span>MAJ ${escapeHtml(course.updatedAt)}</span>
          </div>
          <div class="course-card__actions" style="margin-top: 12px;">
            <button type="button" class="btn btn--secondary btn--sm preview-btn">Aperçu PDF</button>
            <a href="${escapeAttr(pdfUrl)}" class="btn btn--primary btn--sm" download>Télécharger</a>
          </div>
        </div>
      `;

      card.querySelector(".fav-btn").addEventListener("click", () => toggleFavorite(course.id));
      card.querySelector(".preview-btn").addEventListener("click", () => openPdfModal(course));
      els.coursesContainer.appendChild(card);
    });
  }

  function toggleFavorite(id) {
    if (state.favorites.has(id)) {
      state.favorites.delete(id);
    } else {
      state.favorites.add(id);
    }
    localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify([...state.favorites]));
    updateHeroStats();
    renderCourses();
  }

  /* ================= Modale Aperçu PDF ================= */
  function openPdfModal(course) {
    state.activeModalCourse = course;
    const url = buildCloudFrontUrl(course.file);
    els.pdfModalMeta.textContent = `${course.module} · ${course.type} · ${course.semester}`;
    els.pdfModalTitle.textContent = course.title;
    els.pdfModalDownload.href = url;
    els.pdfModalUrl.textContent = url;
    els.pdfPreviewFrame.src = url;
    els.pdfModal.hidden = false;
    els.pdfModalClose.focus();
  }

  function closePdfModal() {
    els.pdfModal.hidden = true;
    els.pdfPreviewFrame.src = "about:blank";
  }

  /* ================= Inspecteur CDN & Test S3 ================= */
  function populateCdnLabSelects() {
    els.cfgCloudFrontUrl.value = state.cfBaseUrl;
    els.cfgS3Url.value = state.s3BaseUrl;

    els.cfgTargetPdf.innerHTML = "";
    state.courses.forEach((course) => {
      const opt = document.createElement("option");
      opt.value = course.file;
      opt.textContent = `${course.module} — ${course.title}`;
      els.cfgTargetPdf.appendChild(opt);
    });
    if (CFG.defaultCourseFile) {
      els.cfgTargetPdf.value = CFG.defaultCourseFile;
    }
    updateCurlCommands();
  }

  function updateCdnOriginBadge() {
    els.cdnOriginText.textContent = state.cfBaseUrl
      ? `CloudFront : ${state.cfBaseUrl}`
      : `Origine active (${window.location.origin === "null" ? "locale" : window.location.host})`;
  }

  function updateCurlCommands() {
    const file = els.cfgTargetPdf.value || "pdfs/cloud-01-s3-cloudfront-oac.pdf";
    const cfTarget = state.cfBaseUrl
      ? `${state.cfBaseUrl}/${file}`
      : (window.location.origin !== "null"
        ? `${window.location.origin}/${file}`
        : `https://VOTRE-DISTRIBUTION.cloudfront.net/${file}`);
    const s3Target = buildS3DirectUrl(file);

    els.curlCfCmd.textContent = `curl -I "${cfTarget}"`;
    els.curlS3Cmd.textContent = `curl -i "${s3Target}"`;
    els.openS3DirectLink.href = s3Target;
  }

  async function runSequentialMissHitDemo() {
    const querySuffix = els.cacheBusterToggle.checked ? `?demo=${Date.now()}` : "";
    await runCloudFrontFetch(true, querySuffix);
    await new Promise((r) => setTimeout(r, 250));
    await runCloudFrontFetch(true, querySuffix);
  }

  async function runCloudFrontFetch(_fromPair, forcedQuery = "") {
    const file = els.cfgTargetPdf.value || "pdfs/cloud-01-s3-cloudfront-oac.pdf";
    const suffix = forcedQuery || (els.cacheBusterToggle.checked && !_fromPair ? `?demo=${Date.now()}` : "");
    const targetUrl = `${buildCloudFrontUrl(file)}${suffix}`;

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
        status: `${res.status} ${res.statusText || "OK"}`,
        ok: res.ok,
        xCache: xCache || (window.location.hostname.includes("cloudfront") ? "Absent" : "Non exposé (local/CORS)"),
        age: age ?? "—",
        latency: `${elapsed} ms`,
        info: pop || "Utilisez curl -I si CORS masque X-Cache"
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
    const file = els.cfgTargetPdf.value || "pdfs/cloud-01-s3-cloudfront-oac.pdf";
    const s3Url = buildS3DirectUrl(file);
    els.s3ResultBox.innerHTML = `<p>Requête directe vers <code>${escapeHtml(s3Url)}</code> en cours...</p>`;

    try {
      const res = await fetch(s3Url, { method: "GET", mode: "cors", cache: "no-store" });
      const text = await res.text();
      if (res.status === 403) {
        els.s3ResultBox.innerHTML = `
          <p><span class="pill pill--danger">HTTP 403 Forbidden</span> — <strong>Accès direct au bucket S3 refusé (conforme).</strong></p>
          <p style="margin-bottom:0">Le bucket privé bloque l'accès direct ; seul CloudFront (via OAC) est autorisé à lire le PDF.</p>
        `;
      } else {
        els.s3ResultBox.innerHTML = `
          <p><span class="pill pill--warning">HTTP ${res.status}</span> — Réponse reçue (${text.length} octets). Vérifiez que <em>Block Public Access</em> est activé si un 200 apparaît.</p>
        `;
      }
    } catch {
      els.s3ResultBox.innerHTML = `
        <p><span class="pill pill--danger">Accès direct bloqué / Refusé (403 ou CORS S3)</span></p>
        <p style="margin-bottom:0">
          Le navigateur a été bloqué lors de l'appel direct à S3. Cliquez sur <strong>« Ouvrir l'URL S3 dans un onglet »</strong> ou exécutez la commande <code>curl -i</code> ci-dessous pour afficher le message XML <code>&lt;Code&gt;AccessDenied&lt;/Code&gt;</code>.
        </p>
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
