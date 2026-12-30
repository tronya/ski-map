// First-launch guide: a few steps on how to use the map, then (on a phone, outside the installed app)
// how to put Ski Map on the home screen. Shown once per browser; the menu's "How to use" opens it again.
// ?guide=ios or ?guide=android shows it at once with that platform's install step (for checking on a computer).
import { LANG } from './i18n.js';

const KEY = 'ski-map:guide-seen';
const ua = navigator.userAgent;
const force = new URLSearchParams(location.search).get('guide');
const ios = force === 'ios' || (!force && (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)));
const android = force === 'android' || (!force && /Android/.test(ua));
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

let installEvt = null; // Chrome/Edge on Android: its own install dialog, opened from our button
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; });
addEventListener('appinstalled', () => { installEvt = null; });

const uk = LANG === 'uk';
const S = uk ? {
  next: 'Далі', back: 'Назад', skip: 'Пропустити', done: 'Зрозуміло', install: 'Встановити', of: 'з', open: 'Як користуватись',
} : {
  next: 'Next', back: 'Back', skip: 'Skip', done: 'Got it', install: 'Install', of: 'of', open: 'How to use',
};

const STEPS = [
  {
    t: uk ? 'Мапа курорту в 3D' : 'The resort in 3D',
    p: uk ? 'Тягніть мапу одним пальцем, наближайте щипком, двома пальцями нахиляйте й обертайте. Торкніться траси чи підйомника, щоб побачити назву й складність.'
          : 'Drag to move, pinch to zoom, use two fingers to tilt and turn. Tap a run or lift to see its name and difficulty.',
  },
  {
    sel: '.brand',
    t: uk ? 'Меню' : 'Menu',
    p: uk ? 'Тут інший курорт, мова, тема, сніг і що показувати на мапі: 3D-підйомники, будинки, ялинки.'
          : 'Switch resort, language and theme, and choose what the map shows: 3D lifts, buildings, trees.',
  },
  {
    sel: '.ctrls',
    t: uk ? 'Кнопки' : 'Buttons',
    p: uk ? '3D вмикає рельєф. ◎ показує, де ви. ● записує ваш день: трек, спуски й перепад висот. ⌂ повертає вид.'
          : '3D turns the terrain on. ◎ shows where you are. ● records your day: track, runs and vertical. ⌂ resets the view.',
  },
  {
    sel: '[data-sheet]',
    t: uk ? 'Прогноз, траси й вебкамери' : 'Forecast, runs and webcams',
    p: uk ? 'Унизу прогноз погоди, списки підйомників і трас та вебкамери. Кнопка «i» вгорі розповідає про курорт: ски-паси й посилання.'
          : 'At the bottom: the forecast, lists of lifts and runs, and webcams. The "i" button at the top tells you about the resort: passes and links.',
  },
];

function installStep() {
  if (standalone || !(ios || android)) return null;
  if (ios) return {
    t: uk ? 'Додайте на головний екран' : 'Add it to your Home Screen',
    p: uk ? 'Так мапа відкриватиметься на весь екран, як звичайний застосунок, і швидше працюватиме без зв’язку.'
          : 'It then opens full screen like a regular app, and works better with a weak connection.',
    list: uk ? ['Відкрийте сайт у Safari.', 'Натисніть «Поділитися» <span class="onb-ico">↑</span> (квадрат зі стрілкою вгору) внизу екрана або біля адреси.', 'Прогорніть і виберіть «На початковий екран».', 'Натисніть «Додати» вгорі праворуч.']
             : ['Open the site in Safari.', 'Tap Share <span class="onb-ico">↑</span> (a square with an arrow) at the bottom or by the address bar.', 'Scroll and choose "Add to Home Screen".', 'Tap "Add" at the top right.'],
  };
  return {
    t: uk ? 'Встановіть як застосунок' : 'Install it as an app',
    p: uk ? 'Так мапа відкриватиметься з головного екрана на весь екран і швидше працюватиме без зв’язку.'
          : 'It then opens from your home screen, full screen, and works better with a weak connection.',
    list: uk ? ['Натисніть «Встановити» нижче, якщо кнопка є.', 'Або відкрийте меню браузера <span class="onb-ico">⋮</span> угорі праворуч.', 'Виберіть «Встановити застосунок» або «Додати на головний екран».', 'Підтвердьте «Встановити».']
             : ['Tap "Install" below if you see it.', 'Or open the browser menu <span class="onb-ico">⋮</span> at the top right.', 'Choose "Install app" or "Add to Home screen".', 'Confirm with "Install".'],
    installBtn: true,
  };
}

let box = null;

function open() {
  if (box) return;
  const steps = [...STEPS, installStep()].filter(Boolean);
  let i = 0, lit = null;
  box = document.createElement('div');
  box.className = 'onb';
  box.innerHTML = `<div class="onb-scrim"></div><section class="glass onb-card" role="dialog" aria-modal="true" aria-labelledby="onb-t"></section>`;
  const card = box.querySelector('.onb-card');
  document.body.append(box);

  const close = () => {
    lit?.classList.remove('onb-lit');
    box.remove(); box = null;
    try { localStorage.setItem(KEY, '1'); } catch {}
  };
  const show = () => {
    const s = steps[i], last = i === steps.length - 1;
    lit?.classList.remove('onb-lit');
    lit = s.sel ? document.querySelector(s.sel) : null;
    if (lit && !lit.offsetParent && getComputedStyle(lit).position !== 'fixed') lit = null; // hidden on this screen
    lit?.classList.add('onb-lit');
    // Keep the card off the control it explains
    const r = lit?.getBoundingClientRect();
    box.dataset.pos = !r ? '' : r.top + r.height / 2 > innerHeight / 2 ? 'top' : 'bottom';
    card.innerHTML = `
      <div class="onb-dots" aria-label="${i + 1} ${S.of} ${steps.length}">${steps.map((_, k) => `<i${k === i ? ' class="on"' : ''}></i>`).join('')}</div>
      <h3 id="onb-t">${s.t}</h3>
      <p>${s.p}</p>
      ${s.list ? `<ol>${s.list.map((x) => `<li>${x}</li>`).join('')}</ol>` : ''}
      <div class="onb-btns">
        ${last ? '<span></span>' : `<button class="onb-skip" data-onb="skip">${S.skip}</button>`}
        <span>
          ${i ? `<button data-onb="back">${S.back}</button>` : ''}
          ${s.installBtn && installEvt ? `<button class="onb-main" data-onb="install">${S.install}</button>` : ''}
          <button class="${s.installBtn && installEvt ? '' : 'onb-main'}" data-onb="next">${last ? S.done : S.next}</button>
        </span>
      </div>`;
    card.querySelector('.onb-main')?.focus();
  };
  card.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-onb]')?.dataset.onb;
    if (a === 'skip') close();
    else if (a === 'back') { i--; show(); }
    else if (a === 'next') { if (i === steps.length - 1) close(); else { i++; show(); } }
    else if (a === 'install' && installEvt) { installEvt.prompt(); const { outcome } = await installEvt.userChoice; installEvt = null; if (outcome === 'accepted') close(); else show(); }
  });
  box.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  show();
}

// Menu entry to open the guide again
const links = document.querySelector('.m-links');
if (links) {
  const b = document.createElement('button');
  b.textContent = S.open;
  b.addEventListener('click', () => { document.querySelector('[data-menu-close]')?.click(); open(); });
  links.prepend(b);
}

let seen = false;
try { seen = localStorage.getItem(KEY) === '1'; } catch {}
// Wait a moment so the map shows first and the Android install event has a chance to arrive
if (force) open();
else if (!seen) setTimeout(open, 2500);
