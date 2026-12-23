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

app.innerHTML = `
  <main class="shell">
    <header class="topbar">
      <div class="brand-mark" aria-hidden="true">WA</div>
      <div><p class="eyebrow">ARSIP PRIBADI · VERSI 1.1.0</p><h1>Pembaca Arsip WhatsApp</h1></div>
      <button id="theme-toggle" class="theme-toggle" type="button" aria-label="Ganti ke tema gelap" aria-pressed="false"><span aria-hidden="true">🌙</span> Tema gelap</button>
    </header>
    <section class="intro">
      <p class="eyebrow">VERSI 1.1.0</p>
      <h2>Buka percakapan dari file ZIP</h2>
      <p>Pilih ZIP hasil ekspor WhatsApp. Isi arsip dibaca di browser ini dan tidak diunggah.</p>
      <label class="file-button" for="archive-file">Pilih file ZIP</label>
      <input id="archive-file" type="file" accept=".zip,application/zip" />
      <p id="status" class="status" role="status">Belum ada arsip yang dipilih.</p>
    </section>
    <section class="chat-card" aria-label="Percakapan">
      <div class="chat-heading"><div class="avatar">WA</div><div><h2 id="chat-title">Pratinjau percakapan</h2><p id="chat-subtitle">Pesan akan muncul di sini</p></div></div>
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
        <div class="message-search-navigation">
          <span id="message-search-position" class="message-search-position" aria-live="polite"></span>
          <button id="message-search-previous" type="button" aria-label="Hasil sebelumnya" title="Hasil sebelumnya">↑</button>
          <button id="message-search-next" type="button" aria-label="Hasil berikutnya" title="Hasil berikutnya">↓</button>
        </div>
      </div>
      <div id="messages" class="messages"><p class="empty">Pilih arsip ZIP untuk membaca pesannya.</p></div>
    </section>
    <footer>Contoh ini membaca teks dan menampilkan media yang dapat dibuka browser. Klik foto untuk memperbesar; video bisa diputar dari kontrolnya. Audio .opus dan tipe lain mungkin perlu pemutar tambahan.</footer>
    <dialog id="photo-viewer" class="photo-viewer" aria-label="Foto diperbesar">
      <button class="photo-viewer-close" type="button" aria-label="Tutup foto">×</button>
      <img id="photo-viewer-image" alt="" />
      <p id="photo-viewer-caption"></p>
    </dialog>
  </main>`;

const fileInput = document.querySelector('#archive-file');
const status = document.querySelector('#status');
const messageList = document.querySelector('#messages');
const themeToggle = document.querySelector('#theme-toggle');
const photoViewer = document.querySelector('#photo-viewer');
const photoViewerImage = document.querySelector('#photo-viewer-image');
const photoViewerCaption = document.querySelector('#photo-viewer-caption');
const closePhotoButton = document.querySelector('.photo-viewer-close');
const dateControls = document.querySelector('#date-controls');
const startDateInput = document.querySelector('#start-date');
const showAllDatesButton = document.querySelector('#show-all-dates');
const dateRangeText = document.querySelector('#date-range');
const messageSearchField = document.querySelector('#message-search-field');
const messageSearchInput = document.querySelector('#message-search');
const messageSearchPosition = document.querySelector('#message-search-position');
const messageSearchPrevious = document.querySelector('#message-search-previous');
const messageSearchNext = document.querySelector('#message-search-next');
const chatSubtitle = document.querySelector('#chat-subtitle');
let archiveMessages = [];
let archiveMedia = new Map();
let archiveMediaCount = 0;
let firstChatDate = '';
let visibleArchiveIndices = [];
let searchMatches = [];
let currentSearchResult = -1;

const savedTheme = localStorage.getItem('whatsapp-reader-theme');
const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
applyTheme(savedTheme || systemTheme);

themeToggle.addEventListener('click', () => {
  const nextTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  applyTheme(nextTheme);
  localStorage.setItem('whatsapp-reader-theme', nextTheme);
});

closePhotoButton.addEventListener('click', () => photoViewer.close());
photoViewer.addEventListener('click', (event) => {
  if (event.target === photoViewer) photoViewer.close();
});
startDateInput.addEventListener('change', () => {
  currentSearchResult = 0;
  displayMessagesFrom(startDateInput.value);
});
messageSearchInput.addEventListener('input', () => {
  currentSearchResult = 0;
  updateSearchResults();
});
messageSearchPrevious.addEventListener('click', () => moveSearchResult(-1));
messageSearchNext.addEventListener('click', () => moveSearchResult(1));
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
  status.textContent = 'Sedang membaca arsip di browser…';
  messageList.replaceChildren();
  dateControls.hidden = true;
  messageSearchField.hidden = true;
  messageSearchInput.value = '';
  archiveMessages = [];
    visibleArchiveIndices = [];
    searchMatches = [];
    currentSearchResult = -1;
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
    const chatName = textFile.name.split('/').at(-1).replace(/\.txt$/i, '');
    document.querySelector('#chat-title').textContent = chatName;
    archiveMessages = messages;
    archiveMedia = mediaByName;
    archiveMediaCount = mediaFiles.length;
    firstChatDate = configureDateFilter(messages);
    messageSearchField.hidden = false;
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
  return result.map(detectMessageMarkers);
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
  const visibleMessages = archiveMessages.map((message, archiveIndex) => ({ ...message, archiveIndex })).filter((message) => {
    const matchesDate = !startDate || (message.dateKey ? message.dateKey >= startDate : startDate === firstChatDate);
    return matchesDate;
  });
  visibleArchiveIndices = visibleMessages.map((message) => message.archiveIndex);
  clearObjectUrls();
  if (!visibleMessages.length) {
    const empty = document.createElement('p');
    empty.className = 'empty';
    empty.textContent = 'Tidak ada pesan pada rentang tanggal ini.';
    messageList.replaceChildren(empty);
    updateSearchResults();
    return;
  }
  await renderMessages(visibleMessages, archiveMedia);
  updateSearchResults();
}

function updateSearchResults() {
  const query = messageSearchInput.value.trim();
  const normalizedQuery = query.toLocaleLowerCase('id-ID');
  searchMatches = normalizedQuery
    ? visibleArchiveIndices.filter((archiveIndex) => {
      const message = archiveMessages[archiveIndex];
      return `${message.sender} ${message.text}`.toLocaleLowerCase('id-ID').includes(normalizedQuery);
    })
    : [];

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

  const matchingIndices = new Set(searchMatches);
  const activeArchiveIndex = currentSearchResult >= 0 ? searchMatches[currentSearchResult] : -1;
  for (const item of messageList.querySelectorAll('.message[data-archive-index]')) {
    const archiveIndex = Number(item.dataset.archiveIndex);
    const match = matchingIndices.has(archiveIndex);
    item.classList.toggle('search-result', match);
    item.classList.toggle('search-current', match && archiveIndex === activeArchiveIndex);
    const sender = item.querySelector('.sender');
    if (sender) appendHighlightedText(sender, sender.dataset.searchText || '', normalizedQuery);
    const body = item.querySelector('.message-text');
    if (body) appendHighlightedText(body, body.dataset.searchText || '', normalizedQuery);
  }

  if (activeArchiveIndex >= 0) {
    messageList.querySelector(`[data-archive-index="${activeArchiveIndex}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
}

function moveSearchResult(direction) {
  if (!searchMatches.length) return;
  currentSearchResult = (currentSearchResult + direction + searchMatches.length) % searchMatches.length;
  updateSearchResults();
}

function appendHighlightedText(element, text, query) {
  element.replaceChildren();
  if (!query) {
    element.textContent = text;
    return;
  }

  const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const matches = [...text.matchAll(new RegExp(escapedQuery, 'giu'))];
  let cursor = 0;
  for (const match of matches) {
    const index = match.index ?? 0;
    element.append(document.createTextNode(text.slice(cursor, index)));
    const highlight = document.createElement('mark');
    highlight.className = 'search-highlight';
    highlight.textContent = match[0];
    element.append(highlight);
    cursor = index + match[0].length;
  }
  element.append(document.createTextNode(text.slice(cursor)));
}

function detectMessageMarkers(message) {
  let text = message.text;
  const markers = [];

  const editedMarker = /\s*(?:<\s*)?(?:this message was edited|pesan ini (?:telah )?diedit)(?:\s*>)?\s*$/i;
  if (editedMarker.test(text)) {
    text = text.replace(editedMarker, '').trimEnd();
    markers.push({ label: 'Diedit', kind: 'edited' });
  }

  const forwardedPrefix = /^\s*[\u200e\u200f\u202a-\u202e]*(?:<\s*)?(forwarded many times|forwarded|diteruskan berkali-kali|sering diteruskan|diteruskan)(?:\s*>)?(?:\s*:\s*|\s*\r?\n)/i;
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

  return { ...message, text, markers };
}

async function renderMessages(messages, mediaByName) {
  const fragment = document.createDocumentFragment();
  const mediaPattern = /\b(?:IMG|VID|PTT|STK|AUD|DOC)-[\w-]+\.(?:jpe?g|png|gif|mp4|opus|webp|pdf|mp3|m4a|docx?|xlsx?|pptx?|csv|txt|rtf|zip|vcf|json|xml)\b/gi;
  for (const message of messages) {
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
    const fileNames = [...message.text.matchAll(mediaPattern)].map((match) => match[0]);
    body.dataset.searchText = fileNames.length ? message.text.replace(mediaPattern, '').trim() : message.text;
    body.textContent = body.dataset.searchText;
    if (!hasMissingVideoNote) item.append(body);
    for (const name of fileNames) {
      const entry = mediaByName.get(name.toLowerCase());
      const label = document.createElement('p');
      label.className = 'attachment-label';
      if (!entry) {
        label.textContent = `Lampiran tidak ditemukan: ${name}`;
        item.append(label);
        continue;
      }
      const extension = name.split('.').at(-1).toLowerCase();
      const mime = ({
        jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp',
        mp4: 'video/mp4', opus: 'audio/ogg; codecs=opus', mp3: 'audio/mpeg', m4a: 'audio/mp4',
        pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        csv: 'text/csv', txt: 'text/plain', rtf: 'application/rtf', zip: 'application/zip', vcf: 'text/vcard', json: 'application/json', xml: 'application/xml'
      })[extension] || 'application/octet-stream';
      const blob = await entry.async('blob');
      const url = URL.createObjectURL(new Blob([blob], { type: mime }));
      objectUrls.push(url);
      if (mime.startsWith('image/')) {
        const image = document.createElement('img');
        image.src = url; image.alt = `Lampiran ${extension}`; image.loading = 'lazy';
        image.tabIndex = 0;
        image.setAttribute('role', 'button');
        image.setAttribute('aria-label', 'Klik untuk memperbesar foto');
        image.addEventListener('click', () => openPhotoViewer(url, image.alt));
        image.addEventListener('keydown', (event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            openPhotoViewer(url, image.alt);
          }
        });
        item.append(image);
      } else if (mime.startsWith('video/')) {
        const video = document.createElement('video');
        video.src = url; video.controls = true; video.preload = 'metadata';
        item.append(video);
      } else if (mime.startsWith('audio/')) {
        const audio = document.createElement('audio');
        audio.src = url; audio.controls = true;
        item.append(audio);
      } else {
        const link = document.createElement('a');
        link.href = url; link.target = '_blank'; link.rel = 'noreferrer'; link.textContent = mime === 'application/pdf' ? `Buka ${name}` : `Buka atau unduh ${name}`;
        item.append(link);
      }
    }
    if (message.timestamp) {
      const time = document.createElement('time');
      time.className = 'timestamp'; time.textContent = message.timestamp;
      item.append(time);
    }
    fragment.append(item);
  }
  messageList.replaceChildren(fragment);
}

function openPhotoViewer(url, description) {
  photoViewerImage.src = url;
  photoViewerImage.alt = description;
  photoViewerCaption.textContent = description;
  photoViewer.showModal();
}

function clearObjectUrls() {
  if (photoViewer.open) photoViewer.close();
  for (const url of objectUrls) URL.revokeObjectURL(url);
  objectUrls.length = 0;
}

