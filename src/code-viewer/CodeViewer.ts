import { CODE_CUES, IDLE_CUES, IDLE_SECONDS, type Cue } from './cues';
import { tokenize, type Token } from './highlight';
import { locate, SOURCES } from './sources';

const icon = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const ICONS = {
  follow: icon('M12 4v13M6 11l6 6 6-6M5 21h14'),
  copy: icon('M9 9h11v11H9zM5 15H4V4h11v1'),
  done: icon('M5 13l4 4L19 7'),
  grow: icon('M7 14l5-5 5 5'),
  shrink: icon('M7 10l5 5 5-5'),
  hide: icon('M6 6l12 12M18 6L6 18'),
  code: icon('M8 7l-5 5 5 5M16 7l5 5-5 5'),
};
const cache = new Map<string, Token[][]>();

/** Shows the project's source and follows the film. The text was loaded with the page; only its reveal is animated. */
export class CodeViewer {
  private body: HTMLElement;
  private files: HTMLSelectElement;
  private reopen: HTMLButtonElement;
  private buttons: Record<string, HTMLButtonElement> = {};
  private lines: HTMLElement[] = [];
  private tokens: Token[][] = [];
  private file = '';
  private cue: Omit<Cue, 'at'> | null = null;
  private following = true;
  private line = 0;
  private chars = 0;
  private end = 0;
  private speed = 90;
  private scroll = 0;

  constructor(private root: HTMLElement) {
    root.innerHTML = `<header><select aria-label="File"></select><nav></nav></header><div class="body" tabindex="0"></div>`;
    this.body = root.querySelector('.body')!;
    this.files = root.querySelector('select')!;
    for (const name of Object.keys(SOURCES)) this.files.add(new Option(name, name));
    this.files.addEventListener('change', () => { this.release(); this.open(this.files.value); this.body.scrollTop = 0; });

    const nav = root.querySelector('nav')!;
    this.button(nav, 'follow', 'Follow the scene', () => this.follow());
    this.button(nav, 'copy', 'Copy this file', () => this.copy());
    this.button(nav, 'grow', 'Expand or shrink', () => this.expand());
    this.button(nav, 'hide', 'Hide code', () => this.toggle(false));
    this.reopen = this.button(document.getElementById('stage')!, 'code', 'Show code', () => this.toggle(true));
    this.reopen.id = 'show-code';
    this.reopen.hidden = true;

    for (const type of ['wheel', 'touchmove', 'pointerdown', 'keydown']) {
      this.body.addEventListener(type, () => this.release(), { passive: true });
    }
    this.follow();
  }

  private button(parent: HTMLElement, name: keyof typeof ICONS, label: string, act: () => void): HTMLButtonElement {
    const b = document.createElement('button');
    b.innerHTML = ICONS[name];
    b.setAttribute('aria-label', label);
    b.addEventListener('click', act);
    parent.append(b);
    return (this.buttons[name] = b);
  }

  private toggle(show: boolean): void {
    document.body.classList.toggle('no-code', !show);
    this.root.inert = !show;
    this.reopen.hidden = show;
  }

  private expand(): void {
    const big = document.body.classList.toggle('big-code');
    this.buttons.grow.innerHTML = big ? ICONS.shrink : ICONS.grow;
  }

  private async copy(): Promise<void> {
    const text = SOURCES[this.file];
    try { await navigator.clipboard.writeText(text); } catch {     // plain http on a local network
      const area = Object.assign(document.createElement('textarea'), { value: text });
      document.body.append(area);
      area.select();
      document.execCommand('copy');
      area.remove();
    }
    this.buttons.copy.innerHTML = ICONS.done;
    setTimeout(() => { this.buttons.copy.innerHTML = ICONS.copy; }, 1400);
  }

  /** The reader took over: show the whole file and stop moving it. */
  private release(): void {
    if (!this.following) return;
    this.following = false;
    this.buttons.follow.hidden = false;
    this.lines.forEach((l, i) => { this.paint(i); l.classList.remove('later', 'typing'); });
  }

  private follow(): void {
    this.following = true;
    this.cue = null;
    this.buttons.follow.hidden = true;
  }

  private paint(index: number, limit = Infinity): void {
    const code = this.lines[index].lastElementChild as HTMLElement;
    let left = limit;
    code.replaceChildren(...this.tokens[index].flatMap(([cls, text]) => {
      const part = text.slice(0, Math.max(0, left));
      left -= text.length;
      if (!part) return [];
      const span = document.createElement('span');
      if (cls) span.className = cls;
      span.textContent = part;
      return [span];
    }));
  }

  private open(file: string): void {
    if (this.file === file) return;
    this.file = this.files.value = file;
    if (!cache.has(file)) cache.set(file, tokenize(SOURCES[file]));
    this.tokens = cache.get(file)!;
    this.lines = this.tokens.map((line, i) => {
      const row = document.createElement('div'), number = document.createElement('i'), code = document.createElement('code');
      const indent = line.map((t) => t[1]).join('').search(/\S|$/);
      number.textContent = String(i + 1);
      code.style.setProperty('--hang', `${indent + 4}ch`);
      row.append(number, code);
      return row;
    });
    this.lines.forEach((_, i) => this.paint(i));
    this.body.replaceChildren(...this.lines);
  }

  /** Opens a function at its real line numbers and starts revealing it. */
  private show(cue: Omit<Cue, 'at'>, seconds: number): void {
    this.cue = cue;
    const sameFile = this.file === cue.file;
    this.open(cue.file);
    const { from, to } = locate(cue.file, cue.symbol);
    this.line = from; this.end = to; this.chars = 0;
    let length = 0;
    for (let i = from; i <= to; i++) for (const t of this.tokens[i]) length += t[1].length;
    this.speed = Math.max(70, length / Math.max(0.8, seconds * 0.82));
    this.lines.forEach((l, i) => {
      l.className = i >= from && i <= to ? 'active' : '';
      if (i >= from) l.classList.add('later');
      if (sameFile) this.paint(i);
    });
    this.scroll = Math.max(0, this.lines[from].offsetTop - this.body.clientHeight * 0.30);
    this.body.scrollTop = this.scroll;
  }

  /** Picks the cue for this moment, types the next characters and eases the scroll. */
  update(t: number, dt: number): void {
    if (!this.following) return;
    let next: Omit<Cue, 'at'>, seconds: number;
    const last = CODE_CUES[CODE_CUES.length - 1].at, idle = Math.floor((t - last) / IDLE_SECONDS);
    if (idle >= 1) { next = IDLE_CUES[(idle - 1) % IDLE_CUES.length]; seconds = IDLE_SECONDS * 0.8; }
    else {
      let i = CODE_CUES.length - 1;
      while (i > 0 && CODE_CUES[i].at > t) i--;
      next = CODE_CUES[i];
      seconds = (CODE_CUES[i + 1]?.at ?? last + 8) - CODE_CUES[i].at;
    }
    if (next !== this.cue) this.show(next, seconds);

    let budget = this.speed * dt;
    while (this.line <= this.end && budget > 0) {
      const row = this.lines[this.line], length = this.tokens[this.line].reduce((n, [, text]) => n + text.length, 0);
      if (this.chars === 0) {
        this.body.querySelector('.typing')?.classList.remove('typing');
        row.classList.remove('later');
        row.classList.add('typing');
        this.chars = this.tokens[this.line][0]?.[1].search(/\S|$/) ?? 0;   // indentation appears at once
      }
      const step = Math.min(budget, length - this.chars);
      this.chars += Math.max(step, 0);
      budget -= Math.max(step, 0.5);
      if (this.chars >= length) {
        this.paint(this.line);
        if (this.line === this.end) { this.line++; break; }
        this.line++;
        this.chars = 0;
      } else this.paint(this.line, Math.floor(this.chars));
    }
    const row = this.lines[Math.min(this.line, this.end)];
    const wanted = Math.max(0, row.offsetTop + row.offsetHeight - this.body.clientHeight * 0.80);
    if (wanted > this.scroll) this.scroll += (wanted - this.scroll) * (1 - Math.exp(-dt * 7));
    if (Math.abs(this.body.scrollTop - this.scroll) > 0.5) this.body.scrollTop = this.scroll;
  }
}
