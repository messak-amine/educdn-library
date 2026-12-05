'use strict';

const controls = document.querySelector('#catalog-controls');
const searchInput = document.querySelector('#catalog-search');
const moduleFilter = document.querySelector('#catalog-module');
const categoryFilter = document.querySelector('#catalog-category');
const catalogStatus = document.querySelector('#catalog-status');
const results = document.querySelector('#catalog-results');
const itemTemplate = document.querySelector('#catalog-item');

function normalizeSearch(text) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('fr');
}

function fillFilter(select, values) {
  const options = [...new Set(values)].sort((a, b) => a.localeCompare(b, 'fr'));
  for (const option of options) {
    select.add(new Option(option, option));
  }
}

function createCatalogItem(entry) {
  const item = itemTemplate.content.cloneNode(true);
  const url = entry.path.split('/').map(encodeURIComponent).join('/');
  item.querySelector('[data-title]').textContent = entry.title;
  item.querySelector('[data-details]').textContent = `${entry.module} · ${entry.category}`;

  const viewLink = item.querySelector('[data-view]');
  viewLink.href = url;
  viewLink.setAttribute('aria-label', `Consulter « ${entry.title} » (nouvel onglet)`);

  const downloadLink = item.querySelector('[data-download]');
  downloadLink.href = url;
  downloadLink.setAttribute('aria-label', `Télécharger « ${entry.title} »`);
  return item;
}

function renderCatalog(catalog) {
  const query = normalizeSearch(searchInput.value.trim());
  const selectedModule = moduleFilter.value;
  const selectedCategory = categoryFilter.value;
  const matches = catalog.filter((entry) => {
    const matchesSearch = normalizeSearch(entry.title).includes(query)
      || normalizeSearch(entry.module).includes(query);
    return matchesSearch
      && (!selectedModule || entry.module === selectedModule)
      && (!selectedCategory || entry.category === selectedCategory);
  });

  results.replaceChildren(...matches.map(createCatalogItem));
  if (catalog.length === 0) {
    catalogStatus.textContent = '0 document dans le catalogue.';
  } else if (matches.length === 0) {
    catalogStatus.textContent = `Aucun résultat sur ${catalog.length} documents.`;
  } else {
    const label = matches.length === 1 ? 'document affiché' : 'documents affichés';
    catalogStatus.textContent = `${matches.length} ${label} sur ${catalog.length}.`;
  }
}

async function loadCatalog() {
  try {
    const response = await fetch('data/catalog.json');
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const catalog = await response.json();
    fillFilter(moduleFilter, catalog.map((entry) => entry.module));
    fillFilter(categoryFilter, catalog.map((entry) => entry.category));

    const updateResults = () => renderCatalog(catalog);
    searchInput.addEventListener('input', updateResults);
    moduleFilter.addEventListener('change', updateResults);
    categoryFilter.addEventListener('change', updateResults);
    updateResults();
    controls.disabled = catalog.length === 0;
  } catch (error) {
    catalogStatus.textContent = 'Impossible de charger le catalogue.';
    console.error(error);
  }
}

loadCatalog();
