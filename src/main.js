import JSZip from 'jszip';
import './style.css';

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error) => {
      console.warn('Mode offline belum tersedia:', error);
    });
  });
}

const app = document.querySelector('#app');
const objectUrls = [];
const objectUrlCache = new Map();
const attachmentTypeCache = new Map();
const attachmentBlobCache = new Map();

app.innerHTML = `
  <main class="shell">
    <header class="topbar">
      <div class="brand-mark" aria-hidden="true">WA</div>
      <div><p class="eyebrow">ARSIP PRIBADI · VERSI 1.2.0</p><h1>Pembaca Arsip WhatsApp</h1></div>
      <button id="theme-toggle" class="theme-toggle" type="button" aria-label="Ganti ke tema gelap" aria-pressed="false"><span aria-hidden="true">🌙</span> Tema gelap</button>
    </header>
    <section class="intro">
      <p class="eyebrow">VERSI 1.2.0</p>
      <h2>Buka percakapan dari file ZIP</h2>
      <p>Pilih ZIP hasil ekspor WhatsApp. Isi arsip dibaca di browser ini dan tidak diunggah.</p>
      <label class="file-button" for="archive-file">Pilih file ZIP</label>
      <input id="archive-file" type="file" accept=".zip,application/zip" />
      <p id="status" class="status" role="status">Belum ada arsip yang dipilih.</p>
    </section>
    <section class="chat-card" aria-label="Percakapan">
      <div class="chat-heading"><div class="chat-heading-copy"><div class="avatar">WA</div><div><h2 id="chat-title">Pratinjau percakapan</h2><p id="chat-subtitle">Pesan akan muncul di sini</p></div></div><button id="media-library-open" class="media-library-open" type="button" hidden>Media, tautan &amp; dok</button></div>
      <div id="date-controls" class="date-controls" hidden>
        <div class="date-filter-field">
          <label for="start-date">Mulai melihat chat dari tanggal</label>
          <div class="date-filter-actions">
            <input id="start-date" type="date" />
            <button id="show-all-dates" type="button">Tampilkan semua</button>
          </div>
        </div>
        <p id="date-range" class="date-range" aria-live="polite"></p>
      </div>
      <div id="message-search-field" class="message-search-field" hidden>
        <label for="message-search">Cari pesan atau nama pengirim</label>
        <input id="message-search" type="search" placeholder="Ketik kata yang dicari…" autocomplete="off" />
        <details class="message-search-options">
          <summary>Opsi pencarian</summary>
          <div class="message-search-mode-field">
            <label for="message-search-mode">Cocokkan sebagai</label>
            <select id="message-search-mode">
              <option value="contains">Teks yang mengandung</option>
              <option value="whole">Kata/frasa utuh</option>
            </select>
          </div>
        </details>
        <div class="message-search-navigation">
          <span id="message-search-position" class="message-search-position" aria-live="polite"></span>
          <button id="message-search-previous" type="button" aria-label="Hasil sebelumnya" title="Hasil sebelumnya">↑</button>
          <button id="message-search-next" type="button" aria-label="Hasil berikutnya" title="Hasil berikutnya">↓</button>
        </div>
        <details id="message-search-results" class="message-search-results" hidden>
          <summary id="message-search-results-summary" class="message-search-results-summary" aria-live="polite">Daftar chat yang cocok</summary>
          <ul id="message-search-results-list" class="message-search-results-list" aria-label="Daftar hasil pencarian"></ul>
        </details>
      </div>
      <div id="messages" class="messages"><p class="empty">Pilih arsip ZIP untuk membaca pesannya.</p></div>
    </section>
    <footer class="app-footer"><span>Arsip dibaca secara lokal di perangkat ini.</span><span>Powered by <a href="https://github.com/adan-solutions" target="_blank" rel="noopener noreferrer">Adan Dev</a></span></footer>
    <dialog id="media-viewer" class="media-viewer" aria-label="Media diperbesar">
      <button class="media-viewer-close" type="button" aria-label="Tutup media">×</button>
      <button id="media-viewer-previous" class="media-viewer-nav media-viewer-nav-previous" type="button" aria-label="Media sebelumnya" title="Sebelumnya">‹</button>
      <button id="media-viewer-next" class="media-viewer-nav media-viewer-nav-next" type="button" aria-label="Media berikutnya" title="Berikutnya">›</button>
      <div class="media-viewer-toolbar" aria-label="Kontrol pembesaran">
        <button id="media-zoom-out" type="button" aria-label="Perkecil media" title="Perkecil">−</button>
        <span id="media-zoom-level" aria-live="polite">100%</span>
        <button id="media-zoom-in" type="button" aria-label="Perbesar media" title="Perbesar">+</button>
        <button id="media-zoom-reset" type="button">Atur ulang</button>
      </div>
      <p id="media-viewer-date" class="media-viewer-date"></p>
      <div id="media-viewer-stage" class="media-viewer-stage"></div>
      <p id="media-viewer-caption"></p>
    </dialog>
    <dialog id="archive-library" class="archive-library" aria-labelledby="archive-library-title">
      <div class="archive-library-heading">
        <h2 id="archive-library-title">Media, tautan &amp; dok</h2>
        <button id="archive-library-close" class="archive-library-close" type="button" aria-label="Tutup">×</button>
      </div>
      <div class="archive-library-tabs" role="tablist" aria-label="Jenis lampiran">
        <button type="button" role="tab" data-library-category="photos" aria-selected="true">Foto <span></span></button>
        <button type="button" role="tab" data-library-category="videos" aria-selected="false">Video <span></span></button>
        <button type="button" role="tab" data-library-category="docs" aria-selected="false">Dok <span></span></button>
        <button type="button" role="tab" data-library-category="links" aria-selected="false">Tautan <span></span></button>
      </div>
      <div id="archive-library-content" class="archive-library-content" role="tabpanel"></div>
    </dialog>
  </main>`;

const fileInput = document.querySelector('#archive-file');
const status = document.querySelector('#status');
const messageList = document.querySelector('#messages');
const themeToggle = document.querySelector('#theme-toggle');
const mediaViewer = document.querySelector('#media-viewer');
const mediaViewerStage = document.querySelector('#media-viewer-stage');
const mediaViewerCaption = document.querySelector('#media-viewer-caption');
const mediaViewerDate = document.querySelector('#media-viewer-date');
const closeMediaButton = document.querySelector('.media-viewer-close');
const mediaViewerPrevious = document.querySelector('#media-viewer-previous');
const mediaViewerNext = document.querySelector('#media-viewer-next');
const mediaZoomOut = document.querySelector('#media-zoom-out');
const mediaZoomIn = document.querySelector('#media-zoom-in');
const mediaZoomReset = document.querySelector('#media-zoom-reset');
const mediaZoomLevel = document.querySelector('#media-zoom-level');
const mediaLibraryOpen = document.querySelector('#media-library-open');
const archiveLibrary = document.querySelector('#archive-library');
const archiveLibraryClose = document.querySelector('#archive-library-close');
const archiveLibraryContent = document.querySelector('#archive-library-content');
const archiveLibraryTabs = [...document.querySelectorAll('[data-library-category]')];
const dateControls = document.querySelector('#date-controls');
const startDateInput = document.querySelector('#start-date');
const showAllDatesButton = document.querySelector('#show-all-dates');
const dateRangeText = document.querySelector('#date-range');
const messageSearchField = document.querySelector('#message-search-field');
const messageSearchInput = document.querySelector('#message-search');
const messageSearchMode = document.querySelector('#message-search-mode');
const messageSearchPosition = document.querySelector('#message-search-position');
const messageSearchPrevious = document.querySelector('#message-search-previous');
const messageSearchNext = document.querySelector('#message-search-next');
const messageSearchResults = document.querySelector('#message-search-results');
const messageSearchResultsSummary = document.querySelector('#message-search-results-summary');
const messageSearchResultsList = document.querySelector('#message-search-results-list');
const chatSubtitle = document.querySelector('#chat-subtitle');
const searchResultPageSize = 25;
let archiveMessages = [];
let archiveMedia = new Map();
let attachmentNameTrie = { children: new Map(), name: '' };
let messageMediaObserver = null;
let archiveMediaCount = 0;
let firstChatDate = '';
let visibleArchiveIndices = [];
let searchMatches = [];
let currentSearchResult = -1;
let renderedMessageElements = new Map();
let appliedSearchQuery = '';
let highlightedSearchIndex = -1;
let searchDebounceTimer = 0;
let renderedSearchQuery = '';
let renderedSearchMatches = null;
let renderedSearchPageStart = -1;

const savedTheme = localStorage.getItem('whatsapp-reader-theme');
const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
applyTheme(savedTheme || systemTheme);

themeToggle.addEventListener('click', () => {
  const nextTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  applyTheme(nextTheme);
  localStorage.setItem('whatsapp-reader-theme', nextTheme);
});

closeMediaButton.addEventListener('click', () => mediaViewer.close());
mediaViewer.addEventListener('click', (event) => {
  if (event.target === mediaViewer) mediaViewer.close();
});
mediaLibraryOpen.addEventListener('click', () => openArchiveLibrary('photos'));
archiveLibraryClose.addEventListener('click', () => archiveLibrary.close());
archiveLibrary.addEventListener('click', (event) => {
  if (event.target === archiveLibrary) archiveLibrary.close();
});
for (const tab of archiveLibraryTabs) {
  tab.addEventListener('click', () => openArchiveLibrary(tab.dataset.libraryCategory));
}
startDateInput.addEventListener('change', () => {
  currentSearchResult = 0;
  displayMessagesFrom(startDateInput.value);
});
messageSearchInput.addEventListener('input', () => {
  window.clearTimeout(searchDebounceTimer);
  messageSearchResultsList.setAttribute('aria-busy', 'true');
  messageSearchResultsSummary.textContent = 'Mencari…';
  messageSearchResultsList.replaceChildren();
  renderedSearchMatches = null;
  renderedSearchPageStart = -1;
  searchDebounceTimer = window.setTimeout(() => {
    currentSearchResult = 0;
    updateSearchResults();
  }, 120);
});
messageSearchMode.addEventListener('change', () => {
  window.clearTimeout(searchDebounceTimer);
  currentSearchResult = 0;
  updateSearchResults();
});
messageSearchPrevious.addEventListener('click', () => moveSearchResult(-1));
messageSearchNext.addEventListener('click', () => moveSearchResult(1));
messageSearchResultsList.addEventListener('click', (event) => {
  const resultButton = event.target.closest('[data-search-result-index]');
  if (!resultButton) return;
  selectSearchResult(Number(resultButton.dataset.searchResultIndex));
});
showAllDatesButton.addEventListener('click', () => {
  startDateInput.value = firstChatDate;
  currentSearchResult = 0;
  displayMessagesFrom(firstChatDate);
});

function applyTheme(theme) {
  const isDark = theme === 'dark';
  document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
  themeToggle.setAttribute('aria-pressed', String(isDark));
  themeToggle.setAttribute('aria-label', `Ganti ke tema ${isDark ? 'terang' : 'gelap'}`);
  themeToggle.innerHTML = `<span aria-hidden="true">${isDark ? '☀️' : '🌙'}</span> Tema ${isDark ? 'terang' : 'gelap'}`;
}

fileInput.addEventListener('change', async (event) => {
  clearObjectUrls();
  const file = event.target.files?.[0];
  if (!file) return;
  clearObjectUrls();
  attachmentTypeCache.clear();
  mediaLibraryOpen.hidden = true;
  if (archiveLibrary.open) archiveLibrary.close();
  status.textContent = 'Sedang membaca arsip di browser…';
  messageList.replaceChildren();
  dateControls.hidden = true;
  messageSearchField.hidden = true;
  messageSearchInput.value = '';
  messageSearchResults.hidden = true;
  messageSearchResultsSummary.textContent = '';
  messageSearchResultsList.replaceChildren();
  archiveMessages = [];
  visibleArchiveIndices = [];
  searchMatches = [];
  currentSearchResult = -1;
  renderedMessageElements = new Map();
  highlightedSearchIndex = -1;
  appliedSearchQuery = '';
  window.clearTimeout(searchDebounceTimer);
  renderedSearchQuery = '';
  renderedSearchMatches = null;
  renderedSearchPageStart = -1;
  try {
    const zip = await JSZip.loadAsync(file);
    const textFiles = Object.values(zip.files).filter((entry) => !entry.dir && entry.name.toLowerCase().endsWith('.txt'));
    if (textFiles.length === 0) throw new Error('ZIP ini tidak berisi file .txt percakapan.');
    const textFile = textFiles[0];
    const text = await textFile.async('string');
    const mediaFiles = Object.values(zip.files).filter((entry) => !entry.dir && entry !== textFile);
    const messages = parseChat(text);
    const mediaByName = new Map();
    for (const entry of mediaFiles) mediaByName.set(entry.name.split('/').at(-1).toLowerCase(), entry);
    attachmentNameTrie = buildAttachmentNameTrie(mediaByName);
    const chatName = textFile.name.split('/').at(-1).replace(/\.txt$/i, '');
    document.querySelector('#chat-title').textContent = chatName;
    archiveMessages = messages;
    archiveMedia = mediaByName;
    archiveMediaCount = mediaFiles.length;
    firstChatDate = configureDateFilter(messages);
    messageSearchField.hidden = false;
    mediaLibraryOpen.hidden = false;
    await displayMessagesFrom(firstChatDate);
    status.textContent = `Arsip dibaca di perangkat ini: ${file.name}`;
  } catch (error) {
    status.textContent = error instanceof Error ? error.message : 'Arsip tidak dapat dibaca.';
  }
});

function parseChat(text) {
  const result = [];
  const start = /^(\d{1,2}\/\d{1,2}\/\d{2,4},?\s+\d{1,2}[.:]\d{2}(?:\s*[AP]M)?\s+-\s+)([^:]+):\s?(.*)$/i;
  const systemStart = /^(\d{1,2}\/\d{1,2}\/\d{2,4},?\s+\d{1,2}[.:]\d{2}(?:\s*[AP]M)?\s+-\s+)(.*)$/i;
  for (const line of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const match = line.match(start);
    if (match) {
      const timestamp = match[1].trim().replace(/\s+-\s*$/, '');
      result.push({ timestamp, dateKey: parseDateKey(timestamp), sender: match[2].trim(), text: match[3] });
    }
    else if (line.match(systemStart)) {
      const systemMatch = line.match(systemStart);
      const timestamp = systemMatch[1].trim().replace(/\s+-\s*$/, '');
      result.push({ timestamp, dateKey: parseDateKey(timestamp), sender: '', text: systemMatch[2] });
    }
    else if (result.length && line.trim()) result[result.length - 1].text += `\n${line}`;
    else if (line.trim()) result.push({ timestamp: '', sender: '', text: line });
  }
  return result.map(detectMessageMarkers).map((message) => ({
    ...message,
    searchTextLower: `${message.sender} ${message.text}`.toLocaleLowerCase('id-ID')
  }));
}

function parseDateKey(timestamp) {
  const match = timestamp.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (!match) return '';
  const day = Number(match[1]);
  const month = Number(match[2]);
  let year = Number(match[3]);
  if (year < 100) year += year < 70 ? 2000 : 1900;
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return '';
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function formatDate(dateKey) {
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${dateKey}T00:00:00`));
}

function configureDateFilter(messages) {
  const dates = messages.map((message) => message.dateKey).filter(Boolean).sort();
  if (!dates.length) {
    dateControls.hidden = true;
    return '';
  }
  const earliest = dates[0];
  const latest = dates[dates.length - 1];
  startDateInput.min = earliest;
  startDateInput.max = latest;
  startDateInput.value = earliest;
  dateRangeText.textContent = `Chat tersedia ${formatDate(earliest)}–${formatDate(latest)} (${dates.length} pesan bertanggal).`;
  dateControls.hidden = false;
  return earliest;
}

async function displayMessagesFrom(startDate) {
  window.clearTimeout(searchDebounceTimer);
  const visibleMessages = [];
  for (let archiveIndex = 0; archiveIndex < archiveMessages.length; archiveIndex += 1) {
    const message = archiveMessages[archiveIndex];
    const matchesDate = !startDate || (message.dateKey ? message.dateKey >= startDate : startDate === firstChatDate);
    if (matchesDate) visibleMessages.push({ ...message, archiveIndex });
  }
  visibleArchiveIndices = visibleMessages.map((message) => message.archiveIndex);
  clearObjectUrls();
  if (!visibleMessages.length) {
    const empty = document.createElement('p');
    empty.className = 'empty';
    empty.textContent = 'Tidak ada pesan pada rentang tanggal ini.';
    messageList.replaceChildren(empty);
    renderedMessageElements = new Map();
    updateSearchResults();
    return;
  }
  await renderMessages(visibleMessages, archiveMedia);
  updateSearchResults();
}

function updateSearchResults() {
  const query = messageSearchInput.value.trim();
  const normalizedQuery = query.toLocaleLowerCase('id-ID');
  const queryPattern = normalizedQuery && messageSearchMode.value === 'whole'
    ? createSearchPattern(normalizedQuery, 'whole')
    : null;
  clearSearchHighlight(highlightedSearchIndex);
  const nextMatches = normalizedQuery
    ? visibleArchiveIndices.filter((archiveIndex) => {
      const searchText = archiveMessages[archiveIndex].searchTextLower;
      return queryPattern ? queryPattern.test(searchText) : searchText.includes(normalizedQuery);
    })
    : [];
  const highlightPattern = normalizedQuery
    ? createSearchPattern(normalizedQuery, messageSearchMode.value, true)
    : null;

  searchMatches = nextMatches;

  if (!searchMatches.length) currentSearchResult = -1;
  else if (currentSearchResult < 0 || currentSearchResult >= searchMatches.length) currentSearchResult = 0;

  messageSearchPrevious.disabled = !searchMatches.length;
  messageSearchNext.disabled = !searchMatches.length;
  messageSearchPosition.textContent = !normalizedQuery
    ? ''
    : searchMatches.length
      ? `${currentSearchResult + 1} dari ${searchMatches.length}`
      : '0 hasil';
  chatSubtitle.textContent = normalizedQuery
    ? `${searchMatches.length} hasil pencarian · ${visibleArchiveIndices.length} pesan ditampilkan`
    : `${visibleArchiveIndices.length} dari ${archiveMessages.length} pesan · ${archiveMediaCount} file media`;

  if (currentSearchResult >= 0) {
    const activeArchiveIndex = searchMatches[currentSearchResult];
    applySearchHighlight(activeArchiveIndex, normalizedQuery, highlightPattern);
    scrollToSearchResult(activeArchiveIndex);
  }
  renderSearchResultsList(query);
  appliedSearchQuery = normalizedQuery;
}

function moveSearchResult(direction) {
  window.clearTimeout(searchDebounceTimer);
  const query = messageSearchInput.value.trim().toLocaleLowerCase('id-ID');
  if (query !== appliedSearchQuery) {
    currentSearchResult = 0;
    updateSearchResults();
  }
  if (!searchMatches.length) return;
  const nextResult = (currentSearchResult + direction + searchMatches.length) % searchMatches.length;
  selectSearchResult(nextResult);
}

function selectSearchResult(resultIndex) {
  if (resultIndex < 0 || resultIndex >= searchMatches.length) return;
  clearSearchHighlight(highlightedSearchIndex);
  currentSearchResult = resultIndex;
  const query = messageSearchInput.value.trim().toLocaleLowerCase('id-ID');
  const activeArchiveIndex = searchMatches[currentSearchResult];
  const highlightPattern = createSearchPattern(query, messageSearchMode.value, true);
  applySearchHighlight(activeArchiveIndex, query, highlightPattern);
  messageSearchPosition.textContent = `${currentSearchResult + 1} dari ${searchMatches.length}`;
  scrollToSearchResult(activeArchiveIndex);
  renderSearchResultsList(messageSearchInput.value.trim());
}

function renderSearchResultsList(query) {
  const hasQuery = Boolean(query);
  const wasHidden = messageSearchResults.hidden;
  messageSearchResults.hidden = !hasQuery;
  if (!hasQuery) messageSearchResults.open = false;
  else if (wasHidden) messageSearchResults.open = true;
  messageSearchResultsList.setAttribute('aria-busy', 'false');
  if (!hasQuery) {
    messageSearchResultsSummary.textContent = '';
    messageSearchResultsList.replaceChildren();
    renderedSearchMatches = null;
    renderedSearchPageStart = -1;
    return;
  }
  if (!searchMatches.length) {
    messageSearchResultsSummary.textContent = 'Tidak ada hasil yang cocok.';
    messageSearchResultsList.replaceChildren();
    renderedSearchQuery = query;
    renderedSearchMatches = searchMatches;
    renderedSearchPageStart = -1;
    return;
  }

  const pageStart = Math.floor(currentSearchResult / searchResultPageSize) * searchResultPageSize;
  const pageEnd = Math.min(pageStart + searchResultPageSize, searchMatches.length);
  if (renderedSearchQuery === query && renderedSearchMatches === searchMatches && renderedSearchPageStart === pageStart) {
    for (const button of messageSearchResultsList.querySelectorAll('[data-search-result-index]')) {
      button.setAttribute('aria-current', String(Number(button.dataset.searchResultIndex) === currentSearchResult));
    }
    messageSearchResultsList.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest' });
    return;
  }

  const snippetPattern = createSearchPattern(query, messageSearchMode.value);
  const highlightPattern = createSearchPattern(query, messageSearchMode.value, true);
  const fragment = document.createDocumentFragment();
  for (let resultIndex = pageStart; resultIndex < pageEnd; resultIndex += 1) {
    const archiveIndex = searchMatches[resultIndex];
    const message = archiveMessages[archiveIndex];
    const row = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'message-search-result';
    button.dataset.searchResultIndex = String(resultIndex);
    button.setAttribute('aria-current', String(resultIndex === currentSearchResult));

    const heading = document.createElement('span');
    heading.className = 'message-search-result-heading';
    heading.textContent = [message.timestamp || 'Waktu tidak tersedia', message.sender || 'Pesan sistem'].join(' · ');
    appendHighlightedText(heading, heading.textContent, query, highlightPattern);
    const snippet = document.createElement('span');
    snippet.className = 'message-search-result-snippet';
    snippet.textContent = createSearchSnippet(message.text, snippetPattern);
    appendHighlightedText(snippet, snippet.textContent, query, highlightPattern);
    button.append(heading, snippet);
    row.append(button);
    fragment.append(row);
  }
  messageSearchResultsSummary.textContent = `Hasil ${pageStart + 1}–${pageEnd} dari ${searchMatches.length}`;
  messageSearchResultsList.replaceChildren(fragment);
  renderedSearchQuery = query;
  renderedSearchMatches = searchMatches;
  renderedSearchPageStart = pageStart;
  messageSearchResultsList.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest' });
}

function createSearchSnippet(text, pattern) {
  const cleanText = text.replace(/\s+/g, ' ').trim();
  if (!cleanText) return 'Pesan ini cocok pada nama pengirim.';
  const match = pattern.exec(cleanText);
  if (!match) return cleanText.length > 110 ? `${cleanText.slice(0, 110)}…` : cleanText;
  const matchStart = match.index + (match[1]?.length || 0);
  const start = Math.max(0, matchStart - 34);
  const end = Math.min(cleanText.length, start + 110);
  return `${start > 0 ? '…' : ''}${cleanText.slice(start, end)}${end < cleanText.length ? '…' : ''}`;
}

function createSearchPattern(query, mode, global = false) {
  const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const flags = global ? 'giu' : 'iu';
  return mode === 'whole'
    ? new RegExp(`(^|[^\\p{L}\\p{N}_])(${escapedQuery})(?=$|[^\\p{L}\\p{N}_])`, flags)
    : new RegExp(escapedQuery, flags);
}

function clearSearchHighlight(archiveIndex) {
  if (archiveIndex < 0) return;
  const rendered = renderedMessageElements.get(archiveIndex);
  if (rendered) {
    rendered.item.classList.remove('search-result', 'search-current');
    if (rendered.sender) appendHighlightedText(rendered.sender, rendered.sender.dataset.searchText || '', '');
    appendHighlightedText(rendered.body, rendered.body.dataset.searchText || '', '');
  }
  highlightedSearchIndex = -1;
}

function applySearchHighlight(archiveIndex, query, highlightPattern) {
  const rendered = renderedMessageElements.get(archiveIndex);
  if (!rendered) return;
  rendered.item.classList.add('search-current');
  if (rendered.sender) appendHighlightedText(rendered.sender, rendered.sender.dataset.searchText || '', query, highlightPattern);
  appendHighlightedText(rendered.body, rendered.body.dataset.searchText || '', query, highlightPattern);
  highlightedSearchIndex = archiveIndex;
}

async function copyTextToClipboard(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {}

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.append(textarea);
  textarea.select();
  const copied = document.execCommand('copy');
  textarea.remove();
  return copied;
}

function scrollToSearchResult(archiveIndex) {
  renderedMessageElements.get(archiveIndex)?.item.scrollIntoView({ block: 'center', behavior: 'auto' });
}

function appendHighlightedText(element, text, query, highlightPattern = null) {
  element.replaceChildren();
  if (!query) {
    element.textContent = text;
    return;
  }

  const matches = [...text.matchAll(highlightPattern || createSearchPattern(query, messageSearchMode.value, true))];
  let cursor = 0;
  for (const match of matches) {
    const index = (match.index ?? 0) + (match[1]?.length || 0);
    const matchedText = match[2] || match[0];
    element.append(document.createTextNode(text.slice(cursor, index)));
    const highlight = document.createElement('mark');
    highlight.className = 'search-highlight';
    highlight.textContent = matchedText;
    element.append(highlight);
    cursor = index + matchedText.length;
  }
  element.append(document.createTextNode(text.slice(cursor)));
}

function detectMessageMarkers(message) {
  let text = message.text;
  const markers = [];
  const call = parseCallEvent(text);
  if (call) text = '';

  const editedMarker = /\s*(?:<\s*)?(?:this message was edited|pesan ini (?:telah )?diedit)(?:\s*>)?\s*$/i;
  if (editedMarker.test(text)) {
    text = text.replace(editedMarker, '').trimEnd();
    markers.push({ label: 'Diedit', kind: 'edited' });
  }

  const forwardedPrefix = /^\s*[\u200e\u200f\u202a-\u202e]*(?:<\s*)?(forwarded many times|forwarded|diteruskan berkali-kali|sering diteruskan|diteruskan)(?:\s*>)?(?:\s*:\s*|[ \t]+|\r?\n)/i;
  const forwardedMatch = text.match(forwardedPrefix);
  if (forwardedMatch) {
    text = text.slice(forwardedMatch[0].length);
    markers.push({ label: /many times|berkali-kali|sering/i.test(forwardedMatch[1]) ? 'Sering diteruskan' : 'Diteruskan', kind: 'forwarded' });
  }

  const exactText = text.replace(/^[\u200e\u200f\u202a-\u202e]+/, '').trim();
  const disappearingOn = /(?:disappearing messages.*(?:turned on|enabled|activated)|(?:turned on|enabled|activated).*disappearing messages|messages? (?:to|in) this chat (?:now )?(?:will )?disappear|pesan sementara.*(?:diaktifkan|dinyalakan)|pesan baru.*(?:akan menghilang|akan terhapus))/i.test(exactText);
  const disappearingOff = /(?:disappearing messages.*(?:turned off|disabled)|(?:turned off|disabled).*disappearing messages|pesan sementara.*(?:dinonaktifkan|dimatikan))/i.test(exactText);
  if (!message.sender && disappearingOn) {
    markers.push({ label: 'Pesan sementara aktif', kind: 'disappearing' });
  } else if (!message.sender && disappearingOff) {
    markers.push({ label: 'Pesan sementara nonaktif', kind: 'disappearing' });
  }

  if (/^(?:<\s*)?video note omitted(?:\s*>)?$/i.test(exactText)) {
    markers.push({ label: 'Video note tidak disertakan', kind: 'video-note' });
  } else if (/^(?:<\s*)?(?:file not revealed|this message was sent using view once|this is a view once message|media sekali lihat|pesan sekali lihat|foto sekali lihat|video sekali lihat|pesan ini dikirim dengan fitur sekali lihat)(?:\s*>)?$/i.test(exactText)) {
    markers.push({ label: 'Sekali lihat · tidak diekspor', kind: 'view-once' });
  } else if (/^(?:<\s*)?(?:this message was deleted|you deleted this message|pesan ini (?:telah )?dihapus|anda menghapus pesan ini)(?:\s*>)?$/i.test(exactText)) {
    markers.push({ label: 'Pesan dihapus', kind: 'deleted' });
  } else if (/^(?:<\s*)?(?:media omitted|image omitted|photo omitted|video omitted|audio omitted|sticker omitted|document omitted|media tidak disertakan|gambar tidak disertakan|video tidak disertakan|audio tidak disertakan)(?:\s*>)?$/i.test(exactText)) {
    markers.push({ label: 'Media tidak disertakan', kind: 'omitted' });
  }

  return { ...message, text, markers, call };
}

function parseCallEvent(value) {
  const text = value.replace(/^[\u200e\u200f\u202a-\u202e]+/, '').trim();
  const match = text.match(/^(?:(missed|declined)\s+)?(panggilan(?:\s+(?:suara|video))?|voice call|video call)(?:\s*[,·:]\s*|\s+)?(.*)$/i);
  if (!match) return null;

  const kind = /video/i.test(match[2]) ? 'video' : 'voice';
  const detail = `${match[1] || ''} ${match[3]}`.trim();
  const missed = /(?:tidak terjawab|tak terjawab|missed|declined|tidak dijawab)/i.test(detail);
  const durationParts = [];
  const durationPattern = /(\d+)\s*(jam|hours?|hrs?|hr|h|menit|minutes?|mins?|min|m|detik|seconds?|secs?|sec|s)\b/gi;
  for (const duration of detail.matchAll(durationPattern)) {
    const amount = Number(duration[1]);
    const unit = duration[2].toLowerCase();
    const unitLabel = /^(?:jam|hours?|hrs?|hr|h)$/.test(unit) ? 'jam'
      : /^(?:menit|minutes?|mins?|min|m)$/.test(unit) ? 'menit' : 'detik';
    durationParts.push(`${amount} ${unitLabel}`);
  }
  return { kind, missed, duration: durationParts.join(' ') };
}

async function renderMessages(messages, mediaByName) {
  messageMediaObserver?.disconnect();
  let fragment = document.createDocumentFragment();
  const renderedElements = new Map();
  messageList.replaceChildren();
  for (let messageIndex = 0; messageIndex < messages.length; messageIndex += 1) {
    const message = messages[messageIndex];
    const item = document.createElement('article');
    item.className = `message${message.sender ? '' : ' system-message'}`;
    if (Number.isInteger(message.archiveIndex)) item.dataset.archiveIndex = String(message.archiveIndex);
    if (message.sender) {
      const sender = document.createElement('strong');
      sender.className = 'sender';
      sender.dataset.searchText = message.sender;
      sender.textContent = message.sender;
      item.append(sender);
    }
    if (message.markers.length) {
      const markerList = document.createElement('div');
      markerList.className = 'message-labels';
      for (const marker of message.markers) {
        const badge = document.createElement('span');
        badge.className = `message-badge badge-${marker.kind}`;
        badge.textContent = marker.label;
        markerList.append(badge);
      }
      item.append(markerList);
    }
    if (message.call) {
      const callCard = document.createElement('div');
      callCard.className = `call-event call-event-${message.call.kind}`;
      const icon = document.createElement('span');
      icon.className = 'call-event-icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = message.call.kind === 'video' ? '▣' : '☎';
      const details = document.createElement('span');
      details.className = 'call-event-details';
      const title = document.createElement('strong');
      title.textContent = message.call.kind === 'video' ? 'Panggilan video' : 'Panggilan suara';
      details.append(title);
      const subtitle = document.createElement('span');
      subtitle.textContent = message.call.missed ? 'Tidak terjawab' : message.call.duration || 'Durasi tidak tercantum';
      details.append(subtitle);
      callCard.append(icon, details);
      item.append(callCard);
    }
    const hasMissingVideoNote = message.markers.some((marker) => marker.kind === 'video-note');
    if (hasMissingVideoNote) {
      const placeholder = document.createElement('div');
      placeholder.className = 'video-note-placeholder';
      placeholder.setAttribute('role', 'img');
      placeholder.setAttribute('aria-label', 'Video note berbentuk bulat, tetapi media tidak disertakan di arsip');
      placeholder.innerHTML = '<span class="video-note-circle" aria-hidden="true"><span class="video-note-play">▶</span></span><span class="video-note-caption">Video note tidak tersedia di arsip</span>';
      item.append(placeholder);
    }
    const body = document.createElement('p');
    body.className = 'message-text';
    const attachmentMatches = findArchiveAttachments(message.text);
    const fileNames = attachmentMatches.names;
    body.dataset.searchText = attachmentMatches.text;
    body.textContent = body.dataset.searchText;
    if (!hasMissingVideoNote && !message.call && body.dataset.searchText) item.append(body);
    for (const name of fileNames) {
      const entry = mediaByName.get(name.toLowerCase());
      const label = document.createElement('p');
      label.className = 'attachment-label';
      if (!entry) {
        label.textContent = `Lampiran tidak ditemukan: ${name}`;
        item.append(label);
        continue;
      }
      const type = await getAttachmentType(name, entry);
      const { mime } = type;
      if (mime.startsWith('image/')) {
        const image = document.createElement('img');
        image.alt = name; image.loading = 'lazy';
        image.dataset.archiveMediaName = name;
        image.dataset.archiveTimestamp = message.timestamp || '';
        image.draggable = false;
        image.tabIndex = 0;
        image.setAttribute('role', 'button');
        image.setAttribute('aria-label', 'Klik untuk memperbesar foto');
        const openImage = async () => {
          const url = await getAttachmentUrl(name, entry, type);
          openMediaViewer(image, url, image.alt);
        };
        image.addEventListener('click', openImage);
        image.addEventListener('keydown', async (event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            await openImage();
          }
        });
        item.append(image);
      } else if (mime.startsWith('video/')) {
        const videoFrame = document.createElement('div');
        videoFrame.className = 'video-frame';
        const video = document.createElement('video');
        video.preload = 'none';
        video.dataset.archiveMediaName = name;
        video.dataset.archiveMediaType = mime;
        video.dataset.archiveTimestamp = message.timestamp || '';
        video.controls = true;
        videoFrame.append(video);
        const zoomButton = document.createElement('button');
        zoomButton.type = 'button';
        zoomButton.className = 'video-zoom-button';
        zoomButton.textContent = '⤢';
        zoomButton.setAttribute('aria-label', 'Buka video dengan pembesar');
        zoomButton.title = 'Perbesar video';
        zoomButton.addEventListener('click', async () => {
          const url = await getAttachmentUrl(name, entry, type);
          openMediaViewer(video, url, `Video ${name}`);
        });
        videoFrame.append(zoomButton);
        item.append(videoFrame);
      } else if (mime.startsWith('audio/')) {
        const audio = document.createElement('audio');
        audio.controls = true;
        audio.preload = 'none';
        audio.dataset.archiveMediaName = name;
        item.append(audio);
      } else if (mime === 'text/vcard') {
        const blob = await getAttachmentBlob(name, entry);
        const contacts = parseVCard(await blob.text());
        if (contacts.length) {
          for (const contact of contacts) item.append(createVCardCard(contact));
        } else {
          const link = document.createElement('a');
          link.href = URL.createObjectURL(new Blob([blob], { type: mime }));
          objectUrls.push(link.href);
          link.download = attachmentDownloadName(name, type);
          link.textContent = `Buka atau unduh ${formatAttachmentName(name, type)}`;
          item.append(link);
        }
      } else {
        const link = document.createElement('a');
        link.rel = 'noreferrer';
        if (mime === 'application/pdf') link.target = '_blank';
        else link.download = attachmentDownloadName(name, type);
        link.textContent = mime === 'application/pdf' ? `Buka ${formatAttachmentName(name, type)}` : `Buka atau unduh ${formatAttachmentName(name, type)}`;
        link.addEventListener('click', async (event) => {
          event.preventDefault();
          const popup = mime === 'application/pdf' ? window.open('about:blank', '_blank') : null;
          const url = await getAttachmentUrl(name, entry, type);
          if (mime === 'application/pdf') {
            if (popup) popup.location.href = url;
          }
          else {
            const download = document.createElement('a');
            download.href = url;
            download.download = attachmentDownloadName(name, type);
            download.click();
          }
        });
        item.append(link);
      }
      const attachmentName = document.createElement('p');
      attachmentName.className = 'attachment-name';
      attachmentName.textContent = formatAttachmentName(name, type);
      item.append(attachmentName);
      if (!mime.startsWith('image/') && !mime.startsWith('video/') && !mime.startsWith('audio/') && mime !== 'text/vcard') {
        const copyFileButton = document.createElement('button');
        copyFileButton.type = 'button';
        copyFileButton.className = 'attachment-copy-button';
        copyFileButton.textContent = 'Salin nama file';
        copyFileButton.setAttribute('aria-label', `Salin nama file ${name}`);
        copyFileButton.addEventListener('click', async (event) => {
          event.stopPropagation();
          const copied = await copyTextToClipboard(name);
          copyFileButton.textContent = copied ? 'Nama file tersalin' : 'Gagal menyalin';
          window.setTimeout(() => {
            if (copyFileButton.isConnected) copyFileButton.textContent = 'Salin nama file';
          }, 1400);
        });
        item.append(copyFileButton);
      }
    }
    if (body.dataset.searchText.trim() && !hasMissingVideoNote) {
      const copyButton = document.createElement('button');
      copyButton.type = 'button';
      copyButton.className = 'message-copy-button';
      copyButton.textContent = 'Salin';
      copyButton.setAttribute('aria-label', 'Salin teks pesan');
      copyButton.addEventListener('click', async (event) => {
        event.stopPropagation();
        const copied = await copyTextToClipboard(body.dataset.searchText);
        copyButton.textContent = copied ? 'Tersalin' : 'Gagal';
        copyButton.setAttribute('aria-label', copied ? 'Teks pesan tersalin' : 'Gagal menyalin teks pesan');
        window.setTimeout(() => {
          if (!copyButton.isConnected) return;
          copyButton.textContent = 'Salin';
          copyButton.setAttribute('aria-label', 'Salin teks pesan');
        }, 1400);
      });
      item.append(copyButton);
    }
    if (message.timestamp) {
      const time = document.createElement('time');
      time.className = 'timestamp'; time.textContent = message.timestamp;
      item.append(time);
    }
    fragment.append(item);
    if (Number.isInteger(message.archiveIndex)) {
      renderedElements.set(message.archiveIndex, { item, sender: item.querySelector('.sender'), body });
    }
    if ((messageIndex + 1) % 300 === 0 && messageIndex + 1 < messages.length) {
      messageList.append(fragment);
      fragment = document.createDocumentFragment();
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
  }
  messageList.append(fragment);
  renderedMessageElements = renderedElements;
  observeVisibleMessageMedia();
}

function observeVisibleMessageMedia() {
  messageMediaObserver?.disconnect();
  const media = messageList.querySelectorAll('[data-archive-media-name]');
  if (!media.length) return;
  messageMediaObserver = new IntersectionObserver(async (entries, observer) => {
    const visibleTargets = entries.filter((observed) => observed.isIntersecting);
    visibleTargets.forEach((observed) => observer.unobserve(observed.target));
    await Promise.all(visibleTargets.map(async (observed) => {
      const element = observed.target;
      const name = element.dataset.archiveMediaName;
      const entry = archiveMedia.get(name.toLocaleLowerCase('id-ID'));
      if (!entry || !element.isConnected) return;
      const url = await getAttachmentUrl(name, entry);
      if (!element.isConnected) return;
      element.src = url;
      if (element instanceof HTMLVideoElement) element.preload = 'metadata';
    }));
  }, { root: messageList, rootMargin: '320px 0px' });
  media.forEach((element) => messageMediaObserver.observe(element));
}

function getAttachmentMime(name) {
  const extension = name.split('.').at(-1).toLowerCase();
  return ({
    jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp',
    bmp: 'image/bmp', tif: 'image/tiff', tiff: 'image/tiff', heic: 'image/heic', heif: 'image/heif', avif: 'image/avif', svg: 'image/svg+xml',
    mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', '3gp': 'video/3gpp', webm: 'video/webm', avi: 'video/x-msvideo', mkv: 'video/x-matroska',
    opus: 'audio/ogg; codecs=opus', ogg: 'audio/ogg', mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', flac: 'audio/flac', aac: 'audio/aac', amr: 'audio/amr',
    pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    csv: 'text/csv', txt: 'text/plain', rtf: 'application/rtf', zip: 'application/zip', vcf: 'text/vcard', json: 'application/json', xml: 'application/xml'
  })[extension] || 'application/octet-stream';
}

function parseVCard(content) {
  const unfolded = content.replace(/\r?\n[ \t]/g, '');
  const contacts = [];
  for (const block of unfolded.split(/BEGIN:VCARD/i).slice(1)) {
    const card = block.split(/END:VCARD/i)[0];
    const fields = card.split(/\r?\n/);
    const getValue = (prefix) => {
      const line = fields.find((field) => field.split(':', 1)[0].split(';', 1)[0].toUpperCase() === prefix);
      return line ? unescapeVCardValue(line.slice(line.indexOf(':') + 1).replace(/^"|"$/g, '').trim()) : '';
    };
    const structuredName = getValue('N').split(';').filter(Boolean).reverse().join(' ').trim();
    const name = getValue('FN') || structuredName || 'Kontak tanpa nama';
    const phones = fields
      .filter((field) => /^(?:item\d+\.)?TEL(?:;|:)/i.test(field))
      .map((field) => {
        const value = field.includes(':') ? field.slice(field.indexOf(':') + 1).trim() : '';
        const phoneFromValue = unescapeVCardValue(value.replace(/^tel:/i, '').replace(/^"|"$/g, '').trim());
        if (phoneFromValue) return phoneFromValue;
        const waid = field.match(/(?:^|;)waid=([^;:]+)/i)?.[1];
        return waid ? `+${waid.replace(/[^\d]/g, '')}` : '';
      })
      .filter(Boolean);
    contacts.push({ name, phones: [...new Set(phones)] });
  }
  return contacts;
}

function unescapeVCardValue(value) {
  return value.replace(/\\([\\,;nN])/g, (_, escaped) => escaped.toLowerCase() === 'n' ? '\n' : escaped);
}

function createVCardCard(contact) {
  const card = document.createElement('section');
  card.className = 'vcard-card';
  const avatar = document.createElement('span');
  avatar.className = 'vcard-avatar';
  avatar.setAttribute('aria-hidden', 'true');
  avatar.textContent = contact.name.trim().charAt(0).toLocaleUpperCase('id-ID') || '👤';
  const info = document.createElement('div');
  info.className = 'vcard-info';
  const name = document.createElement('strong');
  name.className = 'vcard-name';
  name.textContent = contact.name;
  info.append(name);
  if (contact.phones.length) {
    for (const phone of contact.phones) {
      const number = document.createElement('a');
      number.className = 'vcard-phone';
      number.href = `tel:${phone.replace(/[^+\d*#;,]/g, '')}`;
      number.textContent = phone;
      info.append(number);
    }
  } else {
    const missing = document.createElement('span');
    missing.className = 'vcard-phone vcard-no-phone';
    missing.textContent = 'Nomor telepon tidak tercantum';
    info.append(missing);
  }
  const copyButton = document.createElement('button');
  copyButton.type = 'button';
  copyButton.className = 'vcard-copy-button';
  copyButton.textContent = 'Salin';
  copyButton.setAttribute('aria-label', `Salin nama dan nomor ${contact.name}`);
  copyButton.addEventListener('click', async (event) => {
    event.stopPropagation();
    if (!contact.phones.length) return;
    const copied = await copyTextToClipboard(`${contact.name}\n${contact.phones[0]}`);
    copyButton.textContent = copied ? 'Tersalin' : 'Gagal';
    window.setTimeout(() => {
      if (copyButton.isConnected) copyButton.textContent = 'Salin';
    }, 1400);
  });
  card.append(avatar, info, copyButton);
  return card;
}

async function getAttachmentType(name, entry) {
  const key = name.toLocaleLowerCase('id-ID');
  if (attachmentTypeCache.has(key)) return attachmentTypeCache.get(key);
  const extension = name.includes('.') ? name.split('.').at(-1).toLowerCase() : '';
  let type = { mime: getAttachmentMime(name), extension, inferred: false };
  if (type.mime === 'application/octet-stream') {
    try {
      const blob = await getAttachmentBlob(name, entry);
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const detected = await sniffAttachmentType(bytes);
      if (detected) type = { ...detected, inferred: !extension || detected.extension !== extension };
    } catch { /* Keep the filename-based fallback when content cannot be read. */ }
  }
  attachmentTypeCache.set(key, type);
  return type;
}

async function sniffAttachmentType(bytes) {
  const textAt = (start, length) => String.fromCharCode(...bytes.subarray(start, start + length));
  const starts = (...values) => values.every((value, index) => bytes[index] === value);
  if (textAt(0, 5) === '%PDF-') return { mime: 'application/pdf', extension: 'pdf' };
  if (starts(0xff, 0xd8, 0xff)) return { mime: 'image/jpeg', extension: 'jpg' };
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return { mime: 'image/png', extension: 'png' };
  if (['GIF87a', 'GIF89a'].includes(textAt(0, 6))) return { mime: 'image/gif', extension: 'gif' };
  if (textAt(0, 4) === 'RIFF' && textAt(8, 4) === 'WEBP') return { mime: 'image/webp', extension: 'webp' };
  if (textAt(0, 2) === 'BM') return { mime: 'image/bmp', extension: 'bmp' };
  if (starts(0x49, 0x49, 0x2a, 0x00) || starts(0x4d, 0x4d, 0x00, 0x2a)) return { mime: 'image/tiff', extension: 'tif' };
  if (textAt(0, 4) === 'fLaC') return { mime: 'audio/flac', extension: 'flac' };
  if (textAt(0, 4) === 'OggS') {
    const marker = textAt(0, Math.min(bytes.length, 128));
    return marker.includes('OpusHead') ? { mime: 'audio/ogg; codecs=opus', extension: 'opus' } : { mime: 'audio/ogg', extension: 'ogg' };
  }
  if (textAt(0, 4) === 'RIFF' && textAt(8, 4) === 'WAVE') return { mime: 'audio/wav', extension: 'wav' };
  if (textAt(0, 3) === 'ID3' || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)) return { mime: 'audio/mpeg', extension: 'mp3' };
  if (textAt(0, 6) === '#!AMR\n') return { mime: 'audio/amr', extension: 'amr' };
  if (textAt(0, 4) === '{\\rtf') return { mime: 'application/rtf', extension: 'rtf' };
  if (starts(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1)) {
    const hasAscii = (needle) => {
      const pattern = [...needle].map((character) => character.charCodeAt(0));
      outer: for (let index = 0; index <= bytes.length - pattern.length; index++) {
        for (let offset = 0; offset < pattern.length; offset++) if (bytes[index + offset] !== pattern[offset]) continue outer;
        return true;
      }
      return false;
    };
    if (hasAscii('WordDocument')) return { mime: 'application/msword', extension: 'doc' };
    if (hasAscii('Workbook') || hasAscii('Book')) return { mime: 'application/vnd.ms-excel', extension: 'xls' };
    if (hasAscii('PowerPoint Document')) return { mime: 'application/vnd.ms-powerpoint', extension: 'ppt' };
  }
  if (textAt(0, 4) === 'PK\x03\x04') {
    try {
      const nestedZip = await JSZip.loadAsync(bytes);
      const paths = Object.keys(nestedZip.files);
      const macroEnabled = paths.includes('xl/vbaProject.bin') || paths.includes('word/vbaProject.bin') || paths.includes('ppt/vbaProject.bin');
      if (paths.includes('word/document.xml')) return { mime: macroEnabled ? 'application/vnd.ms-word.document.macroEnabled.12' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', extension: macroEnabled ? 'docm' : 'docx' };
      if (paths.includes('xl/workbook.xml')) return { mime: macroEnabled ? 'application/vnd.ms-excel.sheet.macroEnabled.12' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', extension: macroEnabled ? 'xlsm' : 'xlsx' };
      if (paths.includes('ppt/presentation.xml')) return { mime: macroEnabled ? 'application/vnd.ms-powerpoint.presentation.macroEnabled.12' : 'application/vnd.openxmlformats-officedocument.presentationml.presentation', extension: macroEnabled ? 'pptm' : 'pptx' };
      const mimeFile = nestedZip.file('mimetype');
      if (mimeFile) {
        const embeddedMime = (await mimeFile.async('string')).trim();
        const openDocument = {
          'application/vnd.oasis.opendocument.text': ['application/vnd.oasis.opendocument.text', 'odt'],
          'application/vnd.oasis.opendocument.spreadsheet': ['application/vnd.oasis.opendocument.spreadsheet', 'ods'],
          'application/vnd.oasis.opendocument.presentation': ['application/vnd.oasis.opendocument.presentation', 'odp'],
          'application/epub+zip': ['application/epub+zip', 'epub']
        }[embeddedMime];
        if (openDocument) return { mime: openDocument[0], extension: openDocument[1] };
      }
      return { mime: 'application/zip', extension: 'zip' };
    } catch { return { mime: 'application/zip', extension: 'zip' }; }
  }
  if (starts(0x52, 0x61, 0x72, 0x21, 0x1a, 0x07)) return { mime: 'application/vnd.rar', extension: 'rar' };
  if (starts(0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c)) return { mime: 'application/x-7z-compressed', extension: '7z' };
  if (starts(0x1f, 0x8b)) return { mime: 'application/gzip', extension: 'gz' };
  if (textAt(4, 4) === 'ftyp') {
    const brand = textAt(8, 4).toLowerCase();
    if (brand.startsWith('m4a')) return { mime: 'audio/mp4', extension: 'm4a' };
    if (brand.startsWith('3gp')) return { mime: 'video/3gpp', extension: '3gp' };
    if (['heic', 'heix', 'hevc', 'mif1'].includes(brand)) return { mime: 'image/heic', extension: 'heic' };
    if (brand.startsWith('avif')) return { mime: 'image/avif', extension: 'avif' };
    if (brand === 'qt  ') return { mime: 'video/quicktime', extension: 'mov' };
    return { mime: 'video/mp4', extension: 'mp4' };
  }
  const sample = bytes.subarray(0, Math.min(bytes.length, 4096));
  if (sample.length && !sample.includes(0)) {
    try {
      const textSample = new TextDecoder('utf-8', { fatal: true }).decode(sample);
      if (/^\s*BEGIN:VCARD\s*$/im.test(textSample)) return { mime: 'text/vcard', extension: 'vcf' };
      return { mime: 'text/plain', extension: 'txt' };
    } catch { /* Unknown binary format. */ }
  }
  return null;
}

function formatAttachmentName(name, type) {
  return type.inferred ? `${name} (terdeteksi .${type.extension})` : name;
}

function attachmentDownloadName(name, type) {
  if (!type.inferred) return name;
  const lastDot = name.lastIndexOf('.');
  const base = lastDot > 0 && lastDot < name.length - 1 ? name.slice(0, lastDot) : name.replace(/[. ]+$/, '');
  return `${base}.${type.extension}`;
}

async function getAttachmentUrl(name, entry, knownType = null) {
  const key = name.toLocaleLowerCase('id-ID');
  if (objectUrlCache.has(key)) return objectUrlCache.get(key);
  const type = knownType || await getAttachmentType(name, entry);
  const blob = await getAttachmentBlob(name, entry);
  const url = URL.createObjectURL(new Blob([blob], { type: type.mime }));
  objectUrlCache.set(key, url);
  objectUrls.push(url);
  return url;
}

async function getAttachmentBlob(name, entry) {
  const key = name.toLocaleLowerCase('id-ID');
  if (attachmentBlobCache.has(key)) return attachmentBlobCache.get(key);
  const blob = await entry.async('blob');
  attachmentBlobCache.set(key, blob);
  return blob;
}

function findArchiveAttachments(text) {
  const normalizedText = text.toLocaleLowerCase('id-ID');
  const matches = [];
  for (let position = 0; position < normalizedText.length;) {
    let node = attachmentNameTrie;
    let cursor = position;
    let longestMatch = null;
    while (cursor < normalizedText.length) {
      node = node.children.get(normalizedText[cursor]);
      if (!node) break;
      cursor += 1;
      if (node.name) longestMatch = { start: position, end: cursor, name: node.name };
    }
    if (longestMatch) {
      matches.push(longestMatch);
      position = longestMatch.end;
    } else {
      position += 1;
    }
  }
  const names = [...new Set(matches.map((match) => match.name))];
  let visibleText = text;
  for (const match of [...matches].reverse()) {
    visibleText = `${visibleText.slice(0, match.start)}${visibleText.slice(match.end)}`;
  }
  visibleText = visibleText
    .replace(/\s*\((?:file terlampir|file attached)\)/gi, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{2,}/g, '\n')
    .trim();
  return { names, text: visibleText };
}

function buildAttachmentNameTrie(mediaByName) {
  const root = { children: new Map(), name: '' };
  for (const [name, entry] of mediaByName) {
    let node = root;
    const normalizedName = name.toLocaleLowerCase('id-ID');
    for (let index = 0; index < normalizedName.length; index += 1) {
      const character = normalizedName[index];
      if (!node.children.has(character)) node.children.set(character, { children: new Map(), name: '' });
      node = node.children.get(character);
    }
    node.name = entry.name.split('/').at(-1);
  }
  return root;
}

async function collectArchiveLibraryItems() {
  const items = { photos: [], videos: [], docs: [], links: [] };
  for (const [archiveIndex, message] of archiveMessages.entries()) {
    const { names } = findArchiveAttachments(message.text);
    for (const name of names) {
      const entry = archiveMedia.get(name.toLocaleLowerCase('id-ID'));
      if (!entry) continue;
      const type = await getAttachmentType(name, entry);
      const item = { name, entry, type, mime: type.mime, archiveIndex, timestamp: message.timestamp, sender: message.sender };
      if (type.mime.startsWith('image/')) items.photos.push(item);
      else if (type.mime.startsWith('video/')) items.videos.push(item);
      else if (!type.mime.startsWith('audio/')) items.docs.push(item);
    }
    const links = message.text.match(/https?:\/\/[^\s<>]+/gi) || [];
    for (const rawUrl of links) {
      const url = rawUrl.replace(/[.,;!?)}\]]+$/g, '');
      items.links.push({ url, archiveIndex, timestamp: message.timestamp, sender: message.sender, text: message.text });
    }
  }
  return items;
}

let archiveLibraryItems = null;
let libraryImageObserver = null;

async function openArchiveLibrary(category) {
  if (!archiveLibraryItems) archiveLibraryItems = await collectArchiveLibraryItems();
  for (const tab of archiveLibraryTabs) {
    tab.setAttribute('aria-selected', String(tab.dataset.libraryCategory === category));
    const count = archiveLibraryItems[tab.dataset.libraryCategory].length;
    tab.querySelector('span').textContent = String(count);
  }
  if (!archiveLibrary.open) archiveLibrary.showModal();
  renderArchiveLibraryCategory(category);
}

async function renderArchiveLibraryCategory(category) {
  libraryImageObserver?.disconnect();
  archiveLibraryContent.replaceChildren();
  const items = archiveLibraryItems?.[category] || [];
  if (!items.length) {
    const empty = document.createElement('p');
    empty.className = 'archive-library-empty';
    empty.textContent = category === 'links' ? 'Tidak ada tautan di arsip ini.' : 'Tidak ada lampiran di kategori ini.';
    archiveLibraryContent.append(empty);
    return;
  }

  if (category === 'photos' || category === 'videos') {
    const grid = document.createElement('div');
    grid.className = 'archive-library-grid';
    for (const item of items) {
      const card = document.createElement('article');
      card.className = 'archive-library-media-card';
      const openButton = document.createElement('button');
      openButton.type = 'button';
      openButton.className = 'archive-library-media-open';
      openButton.setAttribute('aria-label', `${category === 'photos' ? 'Buka foto' : 'Putar video'} ${item.name}`);
      if (category === 'photos') {
        const image = document.createElement('img');
        image.alt = '';
        image.loading = 'lazy';
        image.dataset.libraryMediaName = item.name;
        openButton.append(image);
      } else {
        openButton.classList.add('archive-library-video-open');
        const video = document.createElement('video');
        video.className = 'archive-library-video-thumb';
        video.muted = true;
        video.playsInline = true;
        video.preload = 'metadata';
        video.dataset.libraryMediaName = item.name;
        const videoGlyph = document.createElement('span');
        videoGlyph.className = 'archive-library-video-glyph';
        videoGlyph.setAttribute('aria-hidden', 'true');
        videoGlyph.textContent = '▶';
        openButton.append(video, videoGlyph);
      }
      const filename = document.createElement('span');
      filename.className = 'archive-library-filename';
      filename.textContent = item.name;
      openButton.append(filename);
      openButton.addEventListener('click', async () => {
        const url = await getAttachmentUrl(item.name, item.entry);
        if (category === 'photos') {
          const image = document.createElement('img');
          image.src = url;
          image.alt = formatAttachmentName(item.name, item.type);
          image.draggable = false;
          const viewerItems = getArchiveLibraryViewerItems('photos');
          const viewerIndex = viewerItems.findIndex((candidate) => candidate.name === item.name && candidate.archiveIndex === item.archiveIndex);
          openMediaViewer(image, url, formatAttachmentName(item.name, item.type), viewerItems, viewerIndex);
        } else {
          const video = document.createElement('video');
          video.src = url;
          video.controls = true;
          video.preload = 'metadata';
          const viewerItems = getArchiveLibraryViewerItems('videos');
          const viewerIndex = viewerItems.findIndex((candidate) => candidate.name === item.name && candidate.archiveIndex === item.archiveIndex);
          openMediaViewer(video, url, formatAttachmentName(item.name, item.type), viewerItems, viewerIndex);
        }
      });
      card.append(openButton);
      appendLibraryItemMeta(card, item);
      grid.append(card);
    }
    archiveLibraryContent.append(grid);
    const thumbnails = [...grid.querySelectorAll('[data-library-media-name]')];
    libraryImageObserver = new IntersectionObserver(async (entries, observer) => {
      const visibleTargets = entries.filter((observed) => observed.isIntersecting);
      visibleTargets.forEach((observed) => observer.unobserve(observed.target));
      await Promise.all(visibleTargets.map(async (observed) => {
        const item = items.find((candidate) => candidate.name === observed.target.dataset.libraryMediaName);
        if (!item || !observed.target.isConnected) return;
        const url = await getAttachmentUrl(item.name, item.entry);
        if (!observed.target.isConnected) return;
        if (observed.target instanceof HTMLVideoElement) {
          const video = observed.target;
          video.addEventListener('loadedmetadata', () => {
            if (Number.isFinite(video.duration) && video.duration > 0) {
              try { video.currentTime = Math.min(0.1, video.duration / 2); } catch { /* Keep the video's default preview frame. */ }
            }
          }, { once: true });
          video.src = url;
        } else {
          observed.target.src = url;
        }
      }));
    }, { root: archiveLibraryContent, rootMargin: '180px' });
    thumbnails.forEach((thumbnail) => libraryImageObserver.observe(thumbnail));
    return;
  }

  const list = document.createElement('div');
  list.className = 'archive-library-list';
  for (const item of items) {
    const row = document.createElement('article');
    row.className = 'archive-library-row';
    const link = document.createElement('a');
    link.className = category === 'links' ? 'archive-library-url' : 'archive-library-file-link';
      link.textContent = category === 'links' ? item.url : formatAttachmentName(item.name, item.type);
    if (category === 'links') {
      link.href = item.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    } else {
      link.href = await getAttachmentUrl(item.name, item.entry, item.type);
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      if (item.mime !== 'application/pdf') link.download = attachmentDownloadName(item.name, item.type);
    }
    row.append(link);
    appendLibraryItemMeta(row, item);
    list.append(row);
  }
  archiveLibraryContent.append(list);
}

function appendLibraryItemMeta(container, item) {
  const meta = document.createElement('div');
  meta.className = 'archive-library-item-meta';
  const description = document.createElement('span');
  description.textContent = [item.sender, item.timestamp].filter(Boolean).join(' · ');
  meta.append(description);
  const jump = document.createElement('button');
  jump.type = 'button';
  jump.className = 'archive-library-jump';
  jump.textContent = 'Lihat pesan';
  jump.addEventListener('click', () => jumpToArchiveMessage(item.archiveIndex));
  meta.append(jump);
  container.append(meta);
}

async function jumpToArchiveMessage(archiveIndex) {
  const message = archiveMessages[archiveIndex];
  if (!message) return;
  if (message.dateKey && message.dateKey < startDateInput.value) startDateInput.value = message.dateKey;
  archiveLibrary.close();
  await displayMessagesFrom(startDateInput.value || firstChatDate);
  requestAnimationFrame(() => scrollToSearchResult(archiveIndex));
}

let mediaZoom = 1;
let movedMedia = null;
let movedMediaAnchor = null;
let mediaViewerItems = [];
let mediaViewerIndex = -1;
let mediaViewerLoading = false;
let mediaGesture = null;
let touchTapCandidate = null;
let lastMediaTap = null;

function updateMediaZoom() {
  const media = mediaViewerStage.firstElementChild;
  if (!media) return;
  media.style.transform = `scale(${mediaZoom})`;
  mediaViewerStage.classList.toggle('is-zoomed', mediaZoom > 1);
  mediaZoomLevel.textContent = `${Math.round(mediaZoom * 100)}%`;
  mediaZoomOut.disabled = mediaZoom <= 0.5;
  mediaZoomIn.disabled = mediaZoom >= 3;
}

function zoomMediaAt(nextZoom, clientX, clientY) {
  const media = mediaViewerStage.firstElementChild;
  if (!media) return;
  const stageRect = mediaViewerStage.getBoundingClientRect();
  const pointX = clientX ?? stageRect.left + stageRect.width / 2;
  const pointY = clientY ?? stageRect.top + stageRect.height / 2;
  const oldRect = media.getBoundingClientRect();
  const localX = (pointX - oldRect.left) / mediaZoom;
  const localY = (pointY - oldRect.top) / mediaZoom;
  mediaZoom = Math.max(0.5, Math.min(3, nextZoom));
  updateMediaZoom();
  const newRect = media.getBoundingClientRect();
  mediaViewerStage.scrollLeft += newRect.left + localX * mediaZoom - pointX;
  mediaViewerStage.scrollTop += newRect.top + localY * mediaZoom - pointY;
}

function touchDistance(first, second) {
  return Math.hypot(second.clientX - first.clientX, second.clientY - first.clientY);
}

function handleMediaTouchStart(event) {
  if (event.touches.length === 2) {
    const [first, second] = event.touches;
    mediaGesture = { type: 'pinch', distance: touchDistance(first, second), zoom: mediaZoom };
    touchTapCandidate = null;
  } else if (event.touches.length === 1) {
    const touch = event.touches[0];
    mediaGesture = mediaZoom > 1
      ? { type: 'pan', x: touch.clientX, y: touch.clientY, scrollLeft: mediaViewerStage.scrollLeft, scrollTop: mediaViewerStage.scrollTop, moved: false }
      : { type: 'swipe', x: touch.clientX, y: touch.clientY, moved: false };
    touchTapCandidate = { at: performance.now(), x: touch.clientX, y: touch.clientY };
  } else {
    mediaGesture = null;
    touchTapCandidate = null;
  }
}

function handleMediaTouchMove(event) {
  if (!mediaGesture) return;
  if (mediaGesture.type === 'pinch' && event.touches.length >= 2) {
    event.preventDefault();
    const [first, second] = event.touches;
    const nextZoom = Math.max(0.5, Math.min(3, mediaGesture.zoom * touchDistance(first, second) / mediaGesture.distance));
    zoomMediaAt(nextZoom, (first.clientX + second.clientX) / 2, (first.clientY + second.clientY) / 2);
  } else if (mediaGesture.type === 'pan' && event.touches.length === 1) {
    event.preventDefault();
    const touch = event.touches[0];
    if (Math.hypot(touch.clientX - mediaGesture.x, touch.clientY - mediaGesture.y) > 4) mediaGesture.moved = true;
    if (mediaGesture.moved) {
      touchTapCandidate = null;
      mediaViewerStage.scrollLeft = mediaGesture.scrollLeft - (touch.clientX - mediaGesture.x);
      mediaViewerStage.scrollTop = mediaGesture.scrollTop - (touch.clientY - mediaGesture.y);
    }
  } else if (mediaGesture.type === 'swipe' && event.touches.length === 1) {
    const touch = event.touches[0];
    const deltaX = touch.clientX - mediaGesture.x;
    const deltaY = touch.clientY - mediaGesture.y;
    if (Math.abs(deltaX) > 10 && Math.abs(deltaX) > Math.abs(deltaY) * 1.2) {
      mediaGesture.moved = true;
      touchTapCandidate = null;
      event.preventDefault();
    }
  }
}

function handleMediaTouchEnd(event) {
  if (mediaGesture?.type === 'swipe') {
    const touch = event.changedTouches[0];
    let navigated = false;
    if (touch) {
      const deltaX = touch.clientX - mediaGesture.x;
      const deltaY = touch.clientY - mediaGesture.y;
      if (Math.abs(deltaX) >= 55 && Math.abs(deltaX) > Math.abs(deltaY) * 1.2) {
        event.preventDefault();
        void navigateMediaViewer(deltaX < 0 ? 1 : -1);
        navigated = true;
      }
    }
    mediaGesture = null;
    if (navigated) {
      touchTapCandidate = null;
      return;
    }
  }
  if (event.touches.length === 0 && touchTapCandidate) {
    const tap = touchTapCandidate;
    touchTapCandidate = null;
    if (performance.now() - tap.at < 320 && !mediaGesture?.moved) {
      if (lastMediaTap && performance.now() - lastMediaTap.at < 320 && Math.hypot(tap.x - lastMediaTap.x, tap.y - lastMediaTap.y) < 32) {
        event.preventDefault();
        zoomMediaAt(mediaZoom > 1 ? 1 : 2, tap.x, tap.y);
        lastMediaTap = null;
      } else {
        lastMediaTap = tap;
      }
    } else {
      lastMediaTap = null;
    }
  }
  if (event.touches.length === 1 && mediaZoom > 1) {
    const touch = event.touches[0];
    mediaGesture = { type: 'pan', x: touch.clientX, y: touch.clientY, scrollLeft: mediaViewerStage.scrollLeft, scrollTop: mediaViewerStage.scrollTop, moved: false };
  } else if (event.touches.length === 0) {
    mediaGesture = null;
  }
}

function getMessageViewerItems(sourceType) {
  const selector = sourceType === 'image' ? '.message img' : '.message .video-frame video';
  return [...messageList.querySelectorAll(selector)].map((source) => ({
    source,
    url: source.currentSrc || source.src,
    name: source.dataset.archiveMediaName,
    entry: archiveMedia.get(source.dataset.archiveMediaName?.toLocaleLowerCase('id-ID')),
    mime: source.dataset.archiveMediaType || (source instanceof HTMLImageElement ? 'image/*' : 'video/*'),
    timestamp: source.dataset.archiveTimestamp || '',
    description: source instanceof HTMLImageElement
      ? source.alt
      : `Video ${source.closest('.message')?.querySelector('.attachment-name')?.textContent || ''}`.trim()
  }));
}

function getArchiveLibraryViewerItems(category) {
  return [...(archiveLibraryItems?.[category] || [])]
    .sort((first, second) => first.archiveIndex - second.archiveIndex)
    .map((item) => ({ ...item, description: formatAttachmentName(item.name, item.type) }));
}

function openMediaViewer(source, url, description, items = null, initialIndex = -1) {
  if (mediaViewer.open) return;
  mediaZoom = 1;
  mediaGesture = null;
  lastMediaTap = null;
  touchTapCandidate = null;
  const sourceType = source instanceof HTMLImageElement ? 'image' : 'video';
  mediaViewerItems = items?.length ? [...items] : getMessageViewerItems(sourceType);
  const foundIndex = initialIndex >= 0 ? initialIndex : mediaViewerItems.findIndex((item) => item.source === source);
  mediaViewerIndex = foundIndex >= 0 ? foundIndex : 0;
  if (!mediaViewerItems.length) mediaViewerItems = [{ source, url, description }];
  if (!mediaViewerItems[mediaViewerIndex]) mediaViewerItems[mediaViewerIndex] = { source, url, description };
  mediaViewer.showModal();
  updateMediaNavigation();
  void showMediaViewerItem(mediaViewerIndex, { source, url, description });
}

async function showMediaViewerItem(index, override = null) {
  const item = mediaViewerItems[index];
  if (!item) return;
  mediaViewerLoading = true;
  updateMediaNavigation();
  restoreCurrentMedia();
  try {
    let source = override?.source || item.source;
    let url = override?.url || item.url;
    if (!url && item.name && item.entry) url = await getAttachmentUrl(item.name, item.entry, item.type);
    if (!source) {
      url = url || await getAttachmentUrl(item.name, item.entry, item.type);
      source = item.mime?.startsWith('image/') ? document.createElement('img') : document.createElement('video');
      if (source instanceof HTMLImageElement) {
        source.alt = item.description;
        source.draggable = false;
      } else {
        source.controls = true;
        source.preload = 'metadata';
      }
    }
    if (url && (source instanceof HTMLImageElement ? source.src !== url : source.src !== url)) source.src = url;
    if (source instanceof HTMLImageElement) source.draggable = false;
    if (source.parentNode) {
      movedMediaAnchor = document.createComment('Posisi media dalam pesan');
      source.before(movedMediaAnchor);
    } else {
      movedMediaAnchor = null;
    }
    movedMedia = source;
    mediaViewerStage.replaceChildren(source);
    mediaViewerStage.scrollLeft = 0;
    mediaViewerStage.scrollTop = 0;
    mediaZoom = 1;
    mediaViewerCaption.textContent = override?.description || item.description || '';
    mediaViewerDate.textContent = override?.timestamp || item.timestamp || '';
    updateMediaZoom();
  } finally {
    mediaViewerLoading = false;
    updateMediaNavigation();
  }
}

function restoreCurrentMedia() {
  if (movedMedia) movedMedia.style.transform = '';
  if (movedMedia && movedMediaAnchor?.isConnected) movedMediaAnchor.replaceWith(movedMedia);
  else if (movedMedia) movedMedia.remove();
  movedMedia = null;
  movedMediaAnchor = null;
  mediaViewerStage.replaceChildren();
}

function updateMediaNavigation() {
  const multipleItems = mediaViewerItems.length > 1;
  mediaViewerPrevious.hidden = !multipleItems;
  mediaViewerNext.hidden = !multipleItems;
  mediaViewerPrevious.disabled = mediaViewerLoading || mediaViewerIndex <= 0;
  mediaViewerNext.disabled = mediaViewerLoading || mediaViewerIndex >= mediaViewerItems.length - 1;
}

async function navigateMediaViewer(direction) {
  if (!mediaViewer.open || mediaViewerLoading) return;
  const nextIndex = mediaViewerIndex + direction;
  if (nextIndex < 0 || nextIndex >= mediaViewerItems.length) return;
  pauseChatMediaPlayback();
  mediaViewerIndex = nextIndex;
  await showMediaViewerItem(mediaViewerIndex);
}

function pauseChatMediaPlayback() {
  for (const media of messageList.querySelectorAll('audio, video')) media.pause();
  if (movedMedia instanceof HTMLMediaElement) movedMedia.pause();
}

function restoreMovedMedia() {
  restoreCurrentMedia();
  mediaViewerItems = [];
  mediaViewerIndex = -1;
  mediaViewerLoading = false;
}

mediaViewerPrevious.addEventListener('click', () => void navigateMediaViewer(-1));
mediaViewerNext.addEventListener('click', () => void navigateMediaViewer(1));
mediaViewer.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowLeft') {
    event.preventDefault();
    void navigateMediaViewer(-1);
  } else if (event.key === 'ArrowRight') {
    event.preventDefault();
    void navigateMediaViewer(1);
  }
});
mediaZoomOut.addEventListener('click', () => zoomMediaAt(mediaZoom - 0.25));
mediaZoomIn.addEventListener('click', () => zoomMediaAt(mediaZoom + 0.25));
mediaZoomReset.addEventListener('click', () => { mediaViewerStage.scrollLeft = 0; mediaViewerStage.scrollTop = 0; zoomMediaAt(1); });
mediaViewerStage.addEventListener('touchstart', handleMediaTouchStart, { passive: true });
mediaViewerStage.addEventListener('touchmove', handleMediaTouchMove, { passive: false });
mediaViewerStage.addEventListener('touchend', handleMediaTouchEnd, { passive: false });
mediaViewerStage.addEventListener('touchcancel', handleMediaTouchEnd, { passive: true });
mediaViewerStage.addEventListener('dblclick', (event) => {
  event.preventDefault();
  zoomMediaAt(mediaZoom > 1 ? 1 : 2, event.clientX, event.clientY);
});
mediaViewerStage.addEventListener('dragstart', (event) => event.preventDefault());
mediaViewerStage.addEventListener('pointerdown', (event) => {
  if (event.pointerType !== 'mouse' || mediaZoom <= 1 || event.button !== 0) return;
  mediaGesture = { type: 'mouse-pan', pointerId: event.pointerId, x: event.clientX, y: event.clientY, scrollLeft: mediaViewerStage.scrollLeft, scrollTop: mediaViewerStage.scrollTop, dragging: false };
});
window.addEventListener('pointermove', (event) => {
  if (mediaGesture?.type !== 'mouse-pan' || mediaGesture.pointerId !== event.pointerId) return;
  if (!mediaGesture.dragging && Math.hypot(event.clientX - mediaGesture.x, event.clientY - mediaGesture.y) < 4) return;
  mediaGesture.dragging = true;
  event.preventDefault();
  mediaViewerStage.scrollLeft = mediaGesture.scrollLeft - (event.clientX - mediaGesture.x);
  mediaViewerStage.scrollTop = mediaGesture.scrollTop - (event.clientY - mediaGesture.y);
});
const endMouseMediaPan = (event) => {
  if (mediaGesture?.type === 'mouse-pan' && mediaGesture.pointerId === event.pointerId) mediaGesture = null;
};
window.addEventListener('pointerup', endMouseMediaPan);
window.addEventListener('pointercancel', endMouseMediaPan);
mediaViewer.addEventListener('close', restoreMovedMedia);

function clearObjectUrls() {
  if (mediaViewer.open) mediaViewer.close();
  if (archiveLibrary.open) archiveLibrary.close();
  libraryImageObserver?.disconnect();
  archiveLibraryItems = null;
  for (const url of objectUrls) URL.revokeObjectURL(url);
  objectUrls.length = 0;
  objectUrlCache.clear();
  attachmentBlobCache.clear();
}

