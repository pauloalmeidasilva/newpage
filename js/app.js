import { initCalendar } from './calendar.js';
import { initPomodoro } from './pomodoro.js';
import { initSearch } from './search.js';
import { initTodo } from './todo.js';
import { initVerse } from './verse.js';

const WALLPAPERS = Object.freeze([
  {
    url: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=2400&q=88',
    author: 'Luca Bravo',
    authorUrl: 'https://unsplash.com/@lucabravo',
    sourceName: 'Unsplash',
    sourceUrl: 'https://unsplash.com'
  },
  {
    url: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=2400&q=88',
    author: 'Sebastian Unrau',
    authorUrl: 'https://unsplash.com/@sebastian_unrau',
    sourceName: 'Unsplash',
    sourceUrl: 'https://unsplash.com'
  },
  {
    url: 'https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&fit=crop&w=2400&q=88',
    author: 'Luca Bravo',
    authorUrl: 'https://unsplash.com/@lucabravo',
    sourceName: 'Unsplash',
    sourceUrl: 'https://unsplash.com'
  },
  {
    url: 'https://images.unsplash.com/photo-1497436072909-f5e4be1713c0?auto=format&fit=crop&w=2400&q=88',
    author: 'Luca Bravo',
    authorUrl: 'https://unsplash.com/@lucabravo',
    sourceName: 'Unsplash',
    sourceUrl: 'https://unsplash.com'
  }
]);

function updateDateAndGreeting() {
  const now = new Date();
  const hour = now.getHours();
  const greeting = hour >= 5 && hour < 12
    ? 'Bom dia'
    : hour >= 12 && hour < 18
      ? 'Boa tarde'
      : 'Boa noite';

  document.querySelector('#greeting').textContent = greeting;
  document.querySelector('#clock').textContent = new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(now);
  document.querySelector('#date').textContent = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(now);
}

async function initWallpaper() {
  const image = document.querySelector('#wallpaper-image');
  const author = document.querySelector('#photo-author');
  const source = document.querySelector('#photo-source');
  const changeButton = document.querySelector('#change-wallpaper');
  const { wallpaperIndex = 0 } = await chrome.storage.local.get('wallpaperIndex');
  let currentIndex = Number.isInteger(wallpaperIndex) ? wallpaperIndex % WALLPAPERS.length : 0;

  const setWallpaper = (index) => {
    const wallpaper = WALLPAPERS[index];
    image.classList.remove('loaded');

    const loader = new Image();
    loader.addEventListener('load', () => {
      image.src = wallpaper.url;
      author.textContent = wallpaper.author;
      author.href = wallpaper.authorUrl;
      source.textContent = wallpaper.sourceName;
      source.href = wallpaper.sourceUrl;
      requestAnimationFrame(() => image.classList.add('loaded'));
    }, { once: true });
    loader.src = wallpaper.url;
  };

  changeButton.addEventListener('click', async () => {
    currentIndex = (currentIndex + 1) % WALLPAPERS.length;
    await chrome.storage.local.set({ wallpaperIndex: currentIndex });
    setWallpaper(currentIndex);
  });

  setWallpaper(currentIndex);
}

async function initialize() {
  updateDateAndGreeting();
  window.setInterval(updateDateAndGreeting, 1000);

  initCalendar();
  initVerse();
  await Promise.all([
    initPomodoro(),
    initSearch(),
    initTodo(),
    initWallpaper()
  ]);
}

initialize().catch((error) => {
  console.error('Não foi possível inicializar a nova guia:', error);
  document.body.dataset.initializationError = 'true';
});
