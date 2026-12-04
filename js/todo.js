const STORAGE_KEY = 'tasks';
const COMPLETED_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

function isTask(task) {
  return task &&
    typeof task.id === 'string' &&
    typeof task.text === 'string' &&
    typeof task.completed === 'boolean' &&
    (task.completedAt === undefined || task.completedAt === null || Number.isFinite(task.completedAt));
}

function removeExpiredTasks(tasks, now = Date.now()) {
  return tasks.filter((task) =>
    !task.completed ||
    !Number.isFinite(task.completedAt) ||
    now - task.completedAt < COMPLETED_RETENTION_MS
  );
}

async function loadTasks() {
  const result = await chrome.storage.local.get(STORAGE_KEY);
  const stored = result[STORAGE_KEY];
  if (!Array.isArray(stored)) return [];

  const migrated = stored.filter(isTask).map((task) => ({
    ...task,
    completedAt: task.completed
      ? Number.isFinite(task.completedAt) ? task.completedAt : Date.now()
      : null
  }));
  return removeExpiredTasks(migrated);
}

function createId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export async function initTodo() {
  const form = document.querySelector('#todo-form');
  const input = document.querySelector('#todo-input');
  const pendingList = document.querySelector('#todo-list');
  const completedList = document.querySelector('#completed-todo-list');
  const count = document.querySelector('#task-count');
  const empty = document.querySelector('#todo-empty');
  const tabs = [...document.querySelectorAll('.todo-tab')];
  const pendingCountElement = document.querySelector('#pending-tab-count');
  const completedCountElement = document.querySelector('#completed-tab-count');
  const pendingPanel = document.querySelector('#pending-panel');
  const completedPanel = document.querySelector('#completed-panel');
  let tasks = await loadTasks();
  let currentView = 'pending';

  const save = () => chrome.storage.local.set({ [STORAGE_KEY]: tasks });

  const setView = (view) => {
    currentView = view;
    pendingPanel.hidden = view !== 'pending';
    completedPanel.hidden = view !== 'completed';
    tabs.forEach((tab) => {
      const active = tab.dataset.todoView === view;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', String(active));
    });
    renderEmptyState();
  };

  const renderEmptyState = () => {
    const visibleTasks = currentView === 'pending'
      ? tasks.filter((task) => !task.completed)
      : tasks.filter((task) => task.completed);
    empty.hidden = visibleTasks.length > 0;
    empty.textContent = currentView === 'pending'
      ? 'Nenhuma tarefa pendente. Aproveite o dia!'
      : 'Ainda não há tarefas concluídas.';
  };

  const createTaskItem = (task) => {
    const item = document.createElement('li');
    item.className = `todo-item${task.completed ? ' completed' : ''}`;

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = task.completed;
    checkbox.setAttribute('aria-label', `${task.completed ? 'Reabrir' : 'Concluir'} "${task.text}"`);

    const text = document.createElement('span');
    text.className = 'todo-text';
    text.textContent = task.text;

    const deleteButton = document.createElement('button');
    deleteButton.className = 'delete-task';
    deleteButton.type = 'button';
    deleteButton.textContent = '×';
    deleteButton.setAttribute('aria-label', `Excluir "${task.text}"`);

    checkbox.addEventListener('change', async () => {
      tasks = tasks.map((current) => current.id === task.id
        ? {
            ...current,
            completed: checkbox.checked,
            completedAt: checkbox.checked ? Date.now() : null
          }
        : current);
      await save();
      render();
      if (checkbox.checked) setView('completed');
    });

    deleteButton.addEventListener('click', async () => {
      tasks = tasks.filter((current) => current.id !== task.id);
      await save();
      render();
    });

    item.append(checkbox, text, deleteButton);
    return item;
  };

  const render = () => {
    pendingList.replaceChildren();
    completedList.replaceChildren();

    const pendingTasks = tasks.filter((task) => !task.completed);
    const completedTasks = tasks.filter((task) => task.completed);
    pendingTasks.forEach((task) => pendingList.append(createTaskItem(task)));
    completedTasks.forEach((task) => completedList.append(createTaskItem(task)));

    const pendingCount = pendingTasks.length;
    count.textContent = `${pendingCount} ${pendingCount === 1 ? 'pendente' : 'pendentes'}`;
    pendingCountElement.textContent = String(pendingTasks.length);
    completedCountElement.textContent = String(completedTasks.length);
    renderEmptyState();
  };

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => setView(tab.dataset.todoView));
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text) return;

    tasks = [{ id: createId(), text, completed: false, completedAt: null }, ...tasks];
    input.value = '';
    await save();
    setView('pending');
    render();
    input.focus();
  });

  const cleanExpiredTasks = async () => {
    const cleaned = removeExpiredTasks(tasks);
    if (cleaned.length === tasks.length) return;
    tasks = cleaned;
    await save();
    render();
  };

  setView('pending');
  render();
  await save();
  setInterval(cleanExpiredTasks, 60 * 60 * 1000);
}
