const ENGINES = Object.freeze({
  google: 'https://www.google.com/search?q=',
  duckduckgo: 'https://duckduckgo.com/?q=',
  bing: 'https://www.bing.com/search?q=',
  brave: 'https://search.brave.com/search?q=',
  youtube: 'https://www.youtube.com/results?search_query=',
  github: 'https://github.com/search?q=',
  wikipedia: 'https://pt.wikipedia.org/wiki/Special:Search?search='
});

async function getStoredEngine() {
  const result = await chrome.storage.local.get('searchEngine');
  return ENGINES[result.searchEngine] ? result.searchEngine : 'google';
}

export async function initSearch() {
  const form = document.querySelector('#search-form');
  const engineSelect = document.querySelector('#search-engine');
  const input = document.querySelector('#search-input');

  engineSelect.value = await getStoredEngine();

  engineSelect.addEventListener('change', () => {
    chrome.storage.local.set({ searchEngine: engineSelect.value });
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const query = input.value.trim();

    if (!query) {
      input.focus();
      return;
    }

    const destination = ENGINES[engineSelect.value] || ENGINES.google;
    window.location.assign(`${destination}${encodeURIComponent(query)}`);
  });
}
