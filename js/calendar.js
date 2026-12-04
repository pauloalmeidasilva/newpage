const CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.readonly';
const FIFTEEN_DAYS = 15 * 24 * 60 * 60 * 1000;
const SELECTED_CALENDARS_KEY = 'selectedCalendarIds';

function requestAuthToken(interactive) {
  return new Promise((resolve, reject) => {
    chrome.identity.getAuthToken({ interactive, scopes: [CALENDAR_SCOPE] }, (token) => {
      const error = chrome.runtime.lastError;
      if (error) {
        reject(new Error(error.message));
        return;
      }
      if (!token) {
        reject(new Error('Não foi possível autenticar sua conta Google.'));
        return;
      }
      resolve(token);
    });
  });
}

function removeCachedToken(token) {
  return new Promise((resolve) => chrome.identity.removeCachedAuthToken({ token }, resolve));
}

async function googleRequest(path, token) {
  const response = await fetch(`https://www.googleapis.com/calendar/v3/${path}`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!response.ok) {
    const error = new Error(`A Google Agenda respondeu com status ${response.status}.`);
    error.status = response.status;
    throw error;
  }
  return response.json();
}

function parseDateOnly(value) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function eventStart(event) {
  return event.start.date ? parseDateOnly(event.start.date) : new Date(event.start.dateTime);
}

function formatEventDate(event) {
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  const eventDate = eventStart(event);
  const key = new Date(eventDate.getFullYear(), eventDate.getMonth(), eventDate.getDate()).getTime();
  const todayKey = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const tomorrowKey = new Date(tomorrow.getFullYear(), tomorrow.getMonth(), tomorrow.getDate()).getTime();

  if (key === todayKey) return 'Hoje';
  if (key === tomorrowKey) return 'Amanhã';
  return new Intl.DateTimeFormat('pt-BR', {
    weekday: 'short',
    day: '2-digit',
    month: 'short'
  }).format(eventDate).replace('.', '');
}

function formatEventTime(event) {
  if (event.start.date) return 'Dia inteiro';
  const formatter = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const start = new Date(event.start.dateTime);
  const end = event.end?.dateTime ? new Date(event.end.dateTime) : null;
  return end ? `${formatter.format(start)}–${formatter.format(end)}` : formatter.format(start);
}

function isSafeCalendarUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname === 'calendar.google.com';
  } catch {
    return false;
  }
}

function renderEvents(events, eventList) {
  eventList.replaceChildren();
  events.forEach((event) => {
    const item = document.createElement('li');
    item.className = 'event-item';

    const date = document.createElement('p');
    date.className = 'event-date';
    date.textContent = formatEventDate(event);

    const title = document.createElement('h3');
    title.className = 'event-title';
    title.textContent = event.summary || 'Evento sem título';

    const calendarName = document.createElement('p');
    calendarName.className = 'event-calendar-name';
    calendarName.textContent = event.calendarName || '';

    const description = document.createElement('p');
    description.className = 'event-description';
    description.textContent = event.description?.trim() || '';

    const metadata = document.createElement('div');
    metadata.className = 'event-meta';
    const time = document.createElement('span');
    time.className = 'event-time';
    time.textContent = formatEventTime(event);
    metadata.append(time);

    if (isSafeCalendarUrl(event.htmlLink)) {
      const link = document.createElement('a');
      link.className = 'event-link';
      link.href = event.htmlLink;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = 'Abrir no Google Agenda';
      metadata.append(link);
    }

    item.append(date, title);
    if (calendarName.textContent) item.append(calendarName);
    if (description.textContent) item.append(description);
    item.append(metadata);
    eventList.append(item);
  });
}

async function fetchCalendars(token) {
  const payload = await googleRequest('users/me/calendarList?minAccessRole=reader&showHidden=false', token);
  return Array.isArray(payload.items) ? payload.items : [];
}

async function fetchCalendarEvents(token, calendars) {
  const now = new Date();
  const timeMax = new Date(now.getTime() + FIFTEEN_DAYS);
  const common = {
    timeMin: now.toISOString(),
    timeMax: timeMax.toISOString(),
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '50'
  };

  const responses = await Promise.all(calendars.map(async (calendar) => {
    const params = new URLSearchParams(common);
    const payload = await googleRequest(
      `calendars/${encodeURIComponent(calendar.id)}/events?${params}`,
      token
    );
    return (Array.isArray(payload.items) ? payload.items : []).map((event) => ({
      ...event,
      calendarName: calendar.summary,
      calendarColor: calendar.backgroundColor
    }));
  }));
  return responses.flat().sort((a, b) => eventStart(a) - eventStart(b));
}

export function initCalendar() {
  const status = document.querySelector('#calendar-status');
  const connectButton = document.querySelector('#calendar-connect');
  const refreshButton = document.querySelector('#calendar-refresh');
  const settingsButton = document.querySelector('#calendar-settings-open');
  const settingsDialog = document.querySelector('#calendar-settings-dialog');
  const settingsForm = document.querySelector('#calendar-settings-form');
  const calendarOptions = document.querySelector('#calendar-options');
  const loading = document.querySelector('#calendar-loading');
  const eventList = document.querySelector('#event-list');
  const manifest = chrome.runtime.getManifest();
  const oauthNotConfigured = manifest.oauth2?.client_id === 'YOUR_CLIENT_ID.apps.googleusercontent.com';
  let token = null;
  let calendars = [];
  let selectedCalendarIds = [];

  const setLoading = (isLoading) => {
    loading.hidden = !isLoading;
    refreshButton.disabled = isLoading || !token;
    settingsButton.disabled = isLoading || calendars.length === 0;
    connectButton.disabled = isLoading;
    eventList.hidden = isLoading;
  };

  const updateMessage = (message, isError = false) => {
    status.textContent = message;
    status.classList.toggle('error', isError);
  };

  const renderCalendarOptions = () => {
    calendarOptions.replaceChildren();
    calendars.forEach((calendar) => {
      const label = document.createElement('label');
      label.className = 'calendar-option';
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.value = calendar.id;
      checkbox.checked = selectedCalendarIds.includes(calendar.id);
      const color = document.createElement('span');
      color.className = 'calendar-color';
      color.style.backgroundColor = calendar.backgroundColor || '#8c7dff';
      const name = document.createElement('span');
      name.textContent = calendar.summary || calendar.id;
      label.append(checkbox, color, name);
      calendarOptions.append(label);
    });
  };

  const getSelectedCalendars = () => calendars.filter((calendar) =>
    selectedCalendarIds.includes(calendar.id)
  );

  const withFreshToken = async (request) => {
    try {
      return await request(token);
    } catch (error) {
      if (error.status !== 401) throw error;
      await removeCachedToken(token);
      token = await requestAuthToken(false);
      return request(token);
    }
  };

  const loadEvents = async ({ interactive }) => {
    setLoading(true);
    updateMessage('');
    try {
      token = await requestAuthToken(interactive);
      calendars = await withFreshToken(fetchCalendars);
      const stored = await chrome.storage.local.get(SELECTED_CALENDARS_KEY);
      const availableIds = new Set(calendars.map((calendar) => calendar.id));
      const savedIds = Array.isArray(stored[SELECTED_CALENDARS_KEY])
        ? stored[SELECTED_CALENDARS_KEY].filter((id) => availableIds.has(id))
        : [];
      selectedCalendarIds = savedIds.length ? savedIds : calendars.filter((calendar) => calendar.primary).map((calendar) => calendar.id);
      if (!selectedCalendarIds.length && calendars.length) selectedCalendarIds = [calendars[0].id];

      const events = await withFreshToken((authToken) =>
        fetchCalendarEvents(authToken, getSelectedCalendars())
      );
      connectButton.hidden = true;
      settingsButton.disabled = false;
      renderCalendarOptions();
      renderEvents(events, eventList);
      updateMessage(events.length
        ? `${events.length} ${events.length === 1 ? 'evento encontrado' : 'eventos encontrados'} nas agendas selecionadas.`
        : 'Nenhum evento nos próximos 15 dias nas agendas selecionadas.');
    } catch (error) {
      eventList.replaceChildren();
      connectButton.hidden = false;
      if (!navigator.onLine) {
        updateMessage('Sem conexão. Verifique sua internet e tente novamente.', true);
      } else if (!interactive) {
        updateMessage('Conecte sua conta para ver os próximos compromissos.');
      } else {
        updateMessage('Não foi possível acessar a agenda. Autorize a conexão e tente novamente.', true);
      }
      console.error('Falha ao carregar a Google Agenda:', error);
    } finally {
      setLoading(false);
    }
  };

  connectButton.addEventListener('click', () => loadEvents({ interactive: true }));
  refreshButton.addEventListener('click', () => loadEvents({ interactive: false }));
  settingsButton.addEventListener('click', () => {
    renderCalendarOptions();
    settingsDialog.showModal();
  });
  settingsForm.addEventListener('submit', async (event) => {
    if (event.submitter?.value !== 'save') return;
    event.preventDefault();
    const checked = [...calendarOptions.querySelectorAll('input:checked')].map((input) => input.value);
    if (!checked.length) {
      calendarOptions.querySelector('input')?.focus();
      return;
    }
    selectedCalendarIds = checked;
    await chrome.storage.local.set({ [SELECTED_CALENDARS_KEY]: selectedCalendarIds });
    settingsDialog.close();
    await loadEvents({ interactive: false });
  });

  if (oauthNotConfigured) {
    updateMessage('A Agenda ainda não foi configurada. Substitua o client_id do Google no manifest.json e recarregue a extensão.', true);
    connectButton.textContent = 'Configuração OAuth necessária';
    connectButton.disabled = true;
    refreshButton.disabled = true;
  } else {
    loadEvents({ interactive: false });
  }
}
