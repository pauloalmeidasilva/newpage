const DEFAULT_DURATIONS = Object.freeze({
  focus: 25,
  shortBreak: 5,
  longBreak: 15
});

const MODE_LABELS = Object.freeze({
  focus: 'Foco',
  shortBreak: 'Pausa curta',
  longBreak: 'Pausa longa'
});

const ORIGINAL_TITLE = 'Meu Espaço';
const STORAGE_KEYS = ['pomodoroDurations', 'pomodoroState'];

function validDurations(value) {
  return value &&
    ['focus', 'shortBreak', 'longBreak'].every((mode) =>
      Number.isInteger(value[mode]) && value[mode] >= 1 && value[mode] <= 180
    );
}

function validState(value, durations) {
  return value &&
    Object.hasOwn(MODE_LABELS, value.mode) &&
    Number.isFinite(value.remainingSeconds) &&
    typeof value.running === 'boolean' &&
    value.remainingSeconds >= 0 &&
    value.remainingSeconds <= durations[value.mode] * 60;
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
}

export async function initPomodoro() {
  const display = document.querySelector('#timer-display');
  const toggleButton = document.querySelector('#timer-toggle');
  const resetButton = document.querySelector('#timer-reset');
  const modeButtons = [...document.querySelectorAll('.mode-button')];
  const settingsOpen = document.querySelector('#timer-settings-open');
  const settingsDialog = document.querySelector('#timer-settings-dialog');
  const settingsForm = document.querySelector('#timer-settings-form');

  const stored = await chrome.storage.local.get(STORAGE_KEYS);
  let durations = validDurations(stored.pomodoroDurations)
    ? stored.pomodoroDurations
    : { ...DEFAULT_DURATIONS };
  let state = validState(stored.pomodoroState, durations)
    ? stored.pomodoroState
    : {
        mode: 'focus',
        remainingSeconds: durations.focus * 60,
        endTime: null,
        running: false,
        completedAt: null
      };
  let intervalId = null;
  let lastCompletion = state.completedAt;
  let audioContext = null;

  const currentSeconds = () => state.running && Number.isFinite(state.endTime)
    ? Math.max(0, Math.ceil((state.endTime - Date.now()) / 1000))
    : state.remainingSeconds;

  const persistState = async (value) => {
    state = value;
    await chrome.storage.local.set({ pomodoroState: state });
    await chrome.runtime.sendMessage({ type: 'pomodoro:sync' });
  };

  const playCompletionSound = async () => {
    audioContext ||= new AudioContext();
    await audioContext.resume();
    const startAt = audioContext.currentTime;

    [0, 0.28, 0.56].forEach((delay, index) => {
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.value = index === 2 ? 880 : 660;
      gain.gain.setValueAtTime(0, startAt + delay);
      gain.gain.linearRampToValueAtTime(0.14, startAt + delay + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, startAt + delay + 0.2);
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start(startAt + delay);
      oscillator.stop(startAt + delay + 0.22);
    });
  };

  const stopTicker = () => {
    if (intervalId !== null) {
      clearInterval(intervalId);
      intervalId = null;
    }
  };

  const render = () => {
    const seconds = currentSeconds();
    display.textContent = formatTime(seconds);
    toggleButton.textContent = state.running ? 'Pausar' : seconds === 0 ? 'Reiniciar' : 'Iniciar';
    document.title = state.running
      ? `${formatTime(seconds)} — ${MODE_LABELS[state.mode]}`
      : ORIGINAL_TITLE;
    modeButtons.forEach((button) => {
      const active = button.dataset.mode === state.mode;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
  };

  const finishIfDue = async () => {
    if (!state.running || !Number.isFinite(state.endTime) || state.endTime > Date.now()) {
      return;
    }
    await chrome.runtime.sendMessage({ type: 'pomodoro:complete', endTime: state.endTime });
  };

  const startTicker = () => {
    stopTicker();
    intervalId = setInterval(() => {
      render();
      finishIfDue().catch(() => {});
    }, 250);
  };

  const reset = async () => {
    stopTicker();
    await persistState({
      mode: state.mode,
      remainingSeconds: durations[state.mode] * 60,
      endTime: null,
      running: false,
      completedAt: null
    });
    render();
  };

  const start = async () => {
    const seconds = currentSeconds() || durations[state.mode] * 60;
    audioContext ||= new AudioContext();
    await persistState({
      ...state,
      remainingSeconds: seconds,
      endTime: Date.now() + seconds * 1000,
      running: true,
      completedAt: null
    });
    startTicker();
    render();
  };

  const pause = async () => {
    const seconds = currentSeconds();
    stopTicker();
    await persistState({
      ...state,
      remainingSeconds: seconds,
      endTime: null,
      running: false
    });
    render();
  };

  toggleButton.addEventListener('click', () => {
    (state.running ? pause() : start()).catch(console.error);
  });

  resetButton.addEventListener('click', () => reset().catch(console.error));

  modeButtons.forEach((button) => {
    button.addEventListener('click', async () => {
      stopTicker();
      state = {
        mode: button.dataset.mode,
        remainingSeconds: durations[button.dataset.mode] * 60,
        endTime: null,
        running: false,
        completedAt: null
      };
      await persistState(state);
      render();
    });
  });

  settingsOpen.addEventListener('click', () => {
    Object.entries(durations).forEach(([mode, minutes]) => {
      document.querySelector(`#duration-${mode}`).value = minutes;
    });
    settingsDialog.showModal();
  });

  settingsForm.addEventListener('submit', async (event) => {
    const submitter = event.submitter;
    if (submitter?.value !== 'save') return;
    event.preventDefault();

    const nextDurations = Object.fromEntries(
      Object.keys(DEFAULT_DURATIONS).map((mode) => [
        mode,
        Number(document.querySelector(`#duration-${mode}`).value)
      ])
    );

    if (!validDurations(nextDurations)) {
      settingsForm.reportValidity();
      return;
    }

    durations = nextDurations;
    await chrome.storage.local.set({ pomodoroDurations: durations });
    await reset();
    settingsDialog.close();
  });

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'local' || !changes.pomodoroState?.newValue) return;
    const nextState = changes.pomodoroState.newValue;
    if (!validState(nextState, durations)) return;
    state = nextState;

    if (state.completedAt && state.completedAt !== lastCompletion) {
      lastCompletion = state.completedAt;
      stopTicker();
      playCompletionSound().catch(() => {});
    } else if (state.running) {
      startTicker();
    } else {
      stopTicker();
    }
    render();
  });

  await chrome.runtime.sendMessage({ type: 'pomodoro:sync' });
  if (state.running) startTicker();
  render();
}
