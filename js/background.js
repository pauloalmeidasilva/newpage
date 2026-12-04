const TIMER_ALARM = 'pomodoro-finish';
const DEFAULT_STATE = Object.freeze({
  mode: 'focus',
  remainingSeconds: 25 * 60,
  endTime: null,
  running: false,
  completedAt: null
});
let completionInProgress = null;

async function completeTimer(expectedEndTime) {
  if (completionInProgress) return completionInProgress;
  completionInProgress = completeTimerOnce(expectedEndTime)
    .finally(() => {
      completionInProgress = null;
    });
  return completionInProgress;
}

async function completeTimerOnce(expectedEndTime) {
  const { pomodoroState = DEFAULT_STATE } = await chrome.storage.local.get('pomodoroState');
  if (!pomodoroState.running || !Number.isFinite(pomodoroState.endTime)) return;
  if (expectedEndTime && expectedEndTime !== pomodoroState.endTime) return;
  if (pomodoroState.endTime > Date.now()) return;

  await chrome.alarms.clear(TIMER_ALARM);
  await chrome.storage.local.set({
    pomodoroState: {
      ...pomodoroState,
      remainingSeconds: 0,
      endTime: null,
      running: false,
      completedAt: Date.now()
    }
  });

  const labels = {
    focus: 'Tempo de foco concluído!',
    shortBreak: 'Pausa curta concluída!',
    longBreak: 'Pausa longa concluída!'
  };
  await chrome.notifications.create(`pomodoro-${Date.now()}`, {
    type: 'basic',
    iconUrl: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=128&h=128&q=70',
    title: 'Pomodoro',
    message: labels[pomodoroState.mode] || 'Sua contagem terminou.',
    priority: 2,
    requireInteraction: true
  });
}

async function syncAlarm() {
  const { pomodoroState = DEFAULT_STATE } = await chrome.storage.local.get('pomodoroState');
  await chrome.alarms.clear(TIMER_ALARM);
  if (!pomodoroState.running || !Number.isFinite(pomodoroState.endTime)) return;

  if (pomodoroState.endTime <= Date.now()) {
    await completeTimer(pomodoroState.endTime);
    return;
  }

  await chrome.alarms.create(TIMER_ALARM, { when: pomodoroState.endTime });
}

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === TIMER_ALARM) completeTimer().catch(console.error);
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  const action = message?.type === 'pomodoro:complete'
    ? completeTimer(message.endTime)
    : message?.type === 'pomodoro:sync'
      ? syncAlarm()
      : null;

  if (!action) return false;
  action.then(() => sendResponse({ ok: true })).catch((error) => {
    console.error('Erro no Pomodoro:', error);
    sendResponse({ ok: false, error: error.message });
  });
  return true;
});

chrome.runtime.onStartup.addListener(() => syncAlarm().catch(console.error));
chrome.runtime.onInstalled.addListener(() => syncAlarm().catch(console.error));
syncAlarm().catch(console.error);
