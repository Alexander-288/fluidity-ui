(() => {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const isChecked = (el) => el.getAttribute('aria-checked') === 'true';
  const rectOf = (el) => ({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight });
  const viewWidth = () => document.documentElement.clientWidth;
  const viewHeight = () => document.documentElement.clientHeight;
  const ICONS = {
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.5l4 4 8-9"/></svg>',
    chevron: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  };

  const commit = (...els) => els.forEach((el) => getComputedStyle(el).translate);

  function element(tag, className, parent, html = '') {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (html) el.innerHTML = html;
    if (parent) parent.append(el);
    return el;
  }

  function liquidLayer(parent) {
    const layer = parent.querySelector(':scope > .liquid') || element('span', 'liquid');
    layer.setAttribute('aria-hidden', 'true');
    parent.prepend(layer);
    return Liquid.create(layer);
  }

  // A jelly wobble: squash one way, overshoot the other, settle
  function jelly(el, amount = 1, from = 'wide') {
    if (reducedMotion.matches) return;
    const a = 0.07 * amount;
    const [w, t] = from === 'wide' ? [1 + a, 1 - a] : [1 - a, 1 + a];
    el.animate([
      { scale: `${w} ${t}` },
      { scale: `${2 - w * 0.95} ${2 - t * 0.95}`, offset: 0.35 },
      { scale: `${1 + (w - 1) * 0.3} ${1 + (t - 1) * 0.3}`, offset: 0.7 },
      { scale: '1 1' },
    ], { duration: 560, easing: 'ease-out' });
  }

  // Tiny drops fly out of an element and fade
  function splashDrops(el, count = 7, reach = 24) {
    if (reducedMotion.matches) return;
    const turn = Math.random() * Math.PI;
    for (let i = 0; i < count; i++) {
      const drop = element('span', 'fl-splash-drop', el);
      const angle = turn + (i / count) * Math.PI * 2;
      const far = reach * (0.75 + Math.random() * 0.5);
      const size = 4 + Math.random() * 4;
      drop.style.width = drop.style.height = `${size}px`;
      const at = (k) => `calc(-50% + ${Math.cos(angle) * far * k}px) calc(-50% + ${Math.sin(angle) * far * k}px)`;
      drop.animate([
        { translate: at(0.4), scale: 0.6 },
        { translate: at(0.85), scale: 1.2, offset: 0.4 },
        { translate: at(1), scale: 0 },
      ], { duration: 560 + Math.random() * 140, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' }).onfinish = () => drop.remove();
    }
  }

  function once(el, key) {
    if (el.dataset[key]) return false;
    el.dataset[key] = '1';
    return true;
  }

  function setupSwitch(control) {
    control.setAttribute('role', 'switch');
    if (!control.hasAttribute('aria-checked')) control.setAttribute('aria-checked', 'false');
    const liquid = liquidLayer(control);
    const knob = () => (isChecked(control) ? { x: 26, y: 4, w: 22, h: 22 } : { x: 8, y: 8, w: 14, h: 14 });

    // Held down, the knob stretches toward the other side
    const held = () => (isChecked(control) ? { x: 19, y: 5, w: 29, h: 20 } : { x: 7, y: 7, w: 22, h: 16 });
    let pressed = false;
    const release = () => { if (pressed) { pressed = false; liquid.glide(knob(), 300); } };

    liquid.set(knob());
    control.addEventListener('pointerdown', () => { pressed = true; liquid.glide(held(), 180); });
    control.addEventListener('pointerleave', release);
    control.addEventListener('pointercancel', release);
    control.addEventListener('click', () => {
      pressed = false;
      control.setAttribute('aria-checked', String(!isChecked(control)));
      liquid.pour(knob());
      jelly(control, 0.7);
      control.dispatchEvent(new Event('change', { bubbles: true }));
    });
    control.fl = {
      get value() { return isChecked(control); },
      set(on) { if (on !== isChecked(control)) { control.setAttribute('aria-checked', String(on)); liquid.pour(knob()); } },
    };
  }

  function setupCheck(control) {
    control.setAttribute('role', 'checkbox');
    if (!control.hasAttribute('aria-checked')) control.setAttribute('aria-checked', 'false');
    if (!control.querySelector('svg')) control.insertAdjacentHTML('beforeend', ICONS.check);
    const liquid = liquidLayer(control);
    const fill = () => (isChecked(control) ? { x: 3, y: 3, w: 20, h: 20 } : { x: 13, y: 4, w: 0, h: 0 });

    liquid.set(fill());
    control.addEventListener('click', () => {
      const on = !isChecked(control);
      control.setAttribute('aria-checked', String(on));
      liquid.pour(fill());
      jelly(control, on ? 1.3 : 0.6, 'tall');
      if (on) setTimeout(() => splashDrops(control), 90);
      control.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }

  function setupRadioGroup(group) {
    group.setAttribute('role', 'radiogroup');
    const radios = [...group.querySelectorAll('.fl-radio')];
    radios.forEach((radio) => {
      radio.setAttribute('role', 'radio');
      if (!radio.hasAttribute('aria-checked')) radio.setAttribute('aria-checked', 'false');
    });
    const liquid = liquidLayer(group);
    const dot = (radio) => ({ x: radio.offsetLeft + 4, y: radio.offsetTop + radio.offsetHeight / 2 - 6, w: 12, h: 12 });
    const current = () => radios.find(isChecked);
    const syncFocus = () => radios.forEach((r) => { r.tabIndex = r === (current() || radios[0]) ? 0 : -1; });

    function choose(radio) {
      if (radio === current()) return;
      const had = current();
      radios.forEach((r) => r.setAttribute('aria-checked', String(r === radio)));
      syncFocus();
      if (had) liquid.pour(dot(radio));
      else liquid.set(dot(radio));
      if (!reducedMotion.matches) {
        radio.animate([{ scale: 1 }, { scale: 1.3 }, { scale: 0.92 }, { scale: 1 }],
          { duration: 520, delay: had ? 200 : 0, easing: 'ease-out', pseudoElement: '::before' });
      }
      group.dispatchEvent(new Event('change', { bubbles: true }));
    }

    if (current()) liquid.set(dot(current()));
    syncFocus();
    radios.forEach((radio, index) => {
      radio.addEventListener('click', () => choose(radio));
      radio.addEventListener('keydown', (event) => {
        const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
        if (!step) return;
        event.preventDefault();
        const next = radios[(index + step + radios.length) % radios.length];
        next.focus();
        choose(next);
      });
    });
  }

  function setupTabs(list) {
    list.setAttribute('role', 'tablist');
    const tabs = [...list.querySelectorAll('.fl-tab')];
    tabs.forEach((tab) => tab.setAttribute('role', 'tab'));
    if (!tabs.some((t) => t.getAttribute('aria-selected') === 'true')) tabs[0].setAttribute('aria-selected', 'true');
    const liquid = liquidLayer(list);
    const selected = () => tabs.find((tab) => tab.getAttribute('aria-selected') === 'true');
    const syncFocus = () => tabs.forEach((t) => { t.tabIndex = t === selected() ? 0 : -1; });

    function choose(tab, quiet) {
      if (!tab || tab === selected()) return;
      tabs.forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
      syncFocus();
      liquid.pour(rectOf(tab));
      if (!quiet) list.dispatchEvent(new CustomEvent('change', { bubbles: true, detail: { tab, value: tab.dataset.value } }));
    }
    list.fl = {
      get value() { return selected().dataset.value; },
      set: (value) => choose(tabs.find((t) => t.dataset.value === String(value)), true),
    };

    liquid.set(rectOf(selected()));
    syncFocus();
    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => choose(tab));
      tab.addEventListener('keydown', (event) => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
        if (!step) return;
        event.preventDefault();
        const next = tabs[(index + step + tabs.length) % tabs.length];
        next.focus();
        choose(next);
      });
    });
    new ResizeObserver(() => liquid.set(rectOf(selected()))).observe(list);
    list.fl = {
      get value() { return selected()?.dataset.value; },
      set: (value) => choose(tabs.find((t) => t.dataset.value === value), true),
    };
  }

  function setupDropdown(root) {
    const button = root.querySelector('.fl-dropdown-button');
    const value = root.querySelector('.fl-dropdown-value');
    const menu = root.querySelector('.fl-dropdown-menu');
    const options = [...menu.querySelectorAll('.fl-option')];

    const goo = element('div', 'fl-dropdown-goo');
    goo.setAttribute('aria-hidden', 'true');
    element('span', 'fl-dropdown-shape', goo);
    const menuShape = element('span', 'fl-dropdown-shape is-menu', goo);
    root.prepend(goo);
    if (!button.querySelector('svg')) button.insertAdjacentHTML('beforeend', ICONS.chevron);

    button.setAttribute('aria-haspopup', 'listbox');
    button.setAttribute('aria-expanded', 'false');
    menu.setAttribute('role', 'listbox');
    menu.tabIndex = -1;
    options.forEach((o) => {
      o.setAttribute('role', 'option');
      o.setAttribute('aria-selected', String(o.getAttribute('aria-selected') === 'true'));
    });

    const liquid = liquidLayer(menu);
    const isOpen = () => root.classList.contains('is-open');
    const selected = () => options.find((o) => o.getAttribute('aria-selected') === 'true') || options[0];
    let highlighted = null;

    function highlight(option, instant) {
      if (!option || option === highlighted) return;
      highlighted = option;
      if (instant) liquid.set(rectOf(option));
      else liquid.pour(rectOf(option), { intensity: 0.3 });
    }

    function open() {
      root.classList.add('is-open');
      button.setAttribute('aria-expanded', 'true');
      menuShape.style.top = `${menu.offsetTop}px`;
      menuShape.style.height = `${menu.offsetHeight}px`;
      highlighted = null;
      highlight(selected(), true);
      menu.focus({ preventScroll: true });
    }

    function close() {
      root.classList.remove('is-open');
      button.setAttribute('aria-expanded', 'false');
      menuShape.style.top = '0px';
      menuShape.style.height = `${button.offsetHeight}px`;
    }

    function choose(option) {
      options.forEach((o) => o.setAttribute('aria-selected', String(o === option)));
      value.textContent = option.textContent;
      close();
      button.focus();
      root.dispatchEvent(new CustomEvent('change', { bubbles: true, detail: { value: option.textContent } }));
    }

    button.addEventListener('click', () => (isOpen() ? close() : open()));
    options.forEach((option) => {
      option.addEventListener('pointerenter', () => highlight(option));
      option.addEventListener('click', () => choose(option));
    });

    menu.addEventListener('keydown', (event) => {
      const index = options.indexOf(highlighted);
      if (event.key === 'ArrowDown') highlight(options[Math.min(index + 1, options.length - 1)]);
      else if (event.key === 'ArrowUp') highlight(options[Math.max(index - 1, 0)]);
      else if (event.key === 'Enter' || event.key === ' ') choose(highlighted);
      else if (event.key === 'Escape') { close(); button.focus(); }
      else if (event.key === 'Tab') { close(); return; }
      else return;
      event.preventDefault();
    });

    document.addEventListener('pointerdown', (event) => {
      if (isOpen() && !root.contains(event.target)) close();
    });
  }

  function setupSlider(slider) {
    slider.setAttribute('role', 'slider');
    slider.tabIndex = 0;
    slider.setAttribute('aria-valuemin', '0');
    slider.setAttribute('aria-valuemax', '100');
    const goo = element('div', 'fl-slider-goo', slider);
    goo.setAttribute('aria-hidden', 'true');
    const fill = element('span', '', goo);
    const thumb = element('span', '', goo);
    const bubble = element('span', '', goo);
    const label = element('span', 'fl-slider-value', slider);
    label.setAttribute('aria-hidden', 'true');
    const THUMB = 24;
    const TRACK_Y = 17;

    let value = Number(slider.getAttribute('aria-valuenow') || 50);
    let dragging = false;
    let stretch = 0;
    let lastX = 0;
    let bubbleSize = 0;
    let frameId = 0;

    const thumbX = () => THUMB / 2 + (value / 100) * (slider.clientWidth - THUMB);

    function setValue(next, quiet) {
      const clamped = Math.round(Math.max(0, Math.min(100, next)));
      if (clamped === value && label.textContent) return;
      value = clamped;
      slider.setAttribute('aria-valuenow', String(value));
      label.textContent = value;
      if (!quiet) slider.dispatchEvent(new CustomEvent('input', { bubbles: true, detail: { value } }));
    }
    slider.fl = { get value() { return value; }, set(next) { setValue(next, true); kick(); } };

    function draw() {
      const x = thumbX();
      const velocity = x - lastX;
      lastX = x;
      const motion = reducedMotion.matches ? 0 : 1;
      stretch += (Math.min(Math.abs(velocity) * 0.04, 0.45) * motion - stretch) * 0.35;
      bubbleSize += ((dragging ? 1 : 0) - bubbleSize) * (motion ? 0.25 : 1);

      fill.style.translate = `7px ${TRACK_Y}px`;
      fill.style.width = `${x - 7}px`;
      fill.style.height = '10px';

      thumb.style.width = thumb.style.height = `${THUMB}px`;
      thumb.style.translate = `${x - THUMB / 2}px ${22 - THUMB / 2}px`;
      thumb.style.scale = `${1 + stretch} ${1 - stretch * 0.6}`;

      const width = 42 * bubbleSize;
      const height = 28 * bubbleSize;
      bubble.style.width = `${width}px`;
      bubble.style.height = `${height}px`;
      bubble.style.translate = `${x - width / 2}px ${12 - height}px`;
      label.style.translate = `${x - 20}px -9px`;

      const settled = !dragging && stretch < 0.002 && bubbleSize < 0.01;
      frameId = settled ? 0 : requestAnimationFrame(draw);
    }

    const kick = () => { if (!frameId) frameId = requestAnimationFrame(draw); };

    function fromPointer(event) {
      const box = slider.getBoundingClientRect();
      setValue(((event.clientX - box.left - THUMB / 2) / (box.width - THUMB)) * 100);
      kick();
    }

    slider.addEventListener('pointerdown', (event) => {
      slider.setPointerCapture(event.pointerId);
      dragging = true;
      slider.classList.add('is-dragging');
      fromPointer(event);
    });
    slider.addEventListener('pointermove', (event) => { if (dragging) fromPointer(event); });
    const release = () => {
      dragging = false;
      slider.classList.remove('is-dragging');
      kick();
    };
    slider.addEventListener('pointerup', release);
    slider.addEventListener('pointercancel', release);

    slider.addEventListener('keydown', (event) => {
      const step = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, Home: -100, End: 100 }[event.key];
      if (!step) return;
      event.preventDefault();
      setValue(value + step);
      kick();
    });

    addEventListener('resize', () => { lastX = thumbX(); kick(); });

    label.textContent = '';
    setValue(value);
    lastX = thumbX();
    draw();
  }

  function setupButton(button) {
    if (!button.querySelector('.fl-button-label')) {
      const label = element('span', 'fl-button-label');
      label.append(...button.childNodes);
      button.append(label);
    }
    let down = false;
    button.addEventListener('pointerdown', (event) => {
      if (button.disabled || event.button !== 0) return;
      down = true;
      if (reducedMotion.matches) return;
      const r = button.getBoundingClientRect();
      const x = event.clientX - r.left;
      const y = event.clientY - r.top;
      const size = 2 * Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y));
      const splash = element('span', 'fl-button-splash', button);
      Object.assign(splash.style, { left: `${x}px`, top: `${y}px`, width: `${size}px`, height: `${size}px` });
      splash.animate([
        { scale: 0, opacity: 0.3, rotate: '0deg' },
        { scale: 0.75, opacity: 0.22, rotate: '25deg', offset: 0.55 },
        { scale: 1, opacity: 0, rotate: '40deg' },
      ], { duration: 700, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' }).onfinish = () => splash.remove();
    });
    const up = () => { if (down) { down = false; jelly(button, 0.6); } };
    button.addEventListener('pointerup', up);
    button.addEventListener('pointerleave', () => { down = false; });
    button.addEventListener('keydown', (event) => {
      if ((event.key === 'Enter' || event.key === ' ') && !event.repeat) jelly(button, 0.5);
    });
  }

  function setLoading(button, loading) {
    if (loading && !button.querySelector('.fl-dots')) {
      element('span', 'fl-dots', button, '<span></span><span></span><span></span>').setAttribute('aria-hidden', 'true');
    }
    button.classList.toggle('is-loading', loading);
    button.setAttribute('aria-busy', String(loading));
  }

  function setupProgress(bar) {
    bar.setAttribute('role', 'progressbar');
    if (bar.classList.contains('fl-progress--indeterminate')) {
      element('span', 'fl-progress-flow', bar, '<span></span><span></span>');
      return;
    }
    element('span', 'fl-progress-bar', bar);
    setProgress(bar, Number(bar.getAttribute('aria-valuenow') || 0));
  }

  function setProgress(bar, value) {
    const clamped = Math.max(0, Math.min(100, value));
    bar.setAttribute('aria-valuenow', String(Math.round(clamped)));
    bar.querySelector('.fl-progress-bar').style.width = `${clamped}%`;
  }

  function bump(badge, text) {
    if (text !== undefined) badge.textContent = text;
    badge.classList.remove('is-bumped');
    void badge.offsetWidth;
    badge.classList.add('is-bumped');
  }

  function setupChip(chip) {
    const remove = chip.querySelector('button');
    if (!remove) return;
    if (!remove.innerHTML.trim()) remove.innerHTML = ICONS.close;
    remove.addEventListener('click', () => {
      chip.style.width = `${chip.offsetWidth}px`;
      void chip.offsetWidth;
      chip.classList.add('is-leaving');
      chip.style.width = '0px';
      const next = chip.nextElementSibling?.querySelector('button') || chip.previousElementSibling?.querySelector('button');
      next?.focus();
      setTimeout(() => chip.remove(), reducedMotion.matches ? 0 : 380);
    });
  }

  let tooltip = null;

  function tooltipParts() {
    if (tooltip) return tooltip;
    const goo = element('div', 'fl-tooltip-goo', document.body);
    goo.setAttribute('aria-hidden', 'true');
    tooltip = {
      goo,
      anchor: element('span', '', goo),
      pill: element('span', '', goo),
      text: element('div', 'fl-tooltip-text', document.body),
      target: null,
      timer: 0,
    };
    tooltip.text.id = 'fl-tooltip';
    tooltip.text.setAttribute('role', 'tooltip');
    return tooltip;
  }

  function place(el, r, scale = 1) {
    el.style.translate = `${r.x}px ${r.y}px`;
    el.style.width = `${r.w}px`;
    el.style.height = `${r.h}px`;
    el.style.scale = String(scale);
  }

  function showTooltip(target) {
    const t = tooltipParts();
    clearTimeout(t.timer);
    t.target = target;
    t.text.textContent = target.dataset.flTooltip;
    target.setAttribute('aria-describedby', 'fl-tooltip');

    const box = target.getBoundingClientRect();
    const cx = box.left + box.width / 2;
    const width = t.text.offsetWidth;
    const x = Math.max(8, Math.min(cx - width / 2, viewWidth() - width - 8));
    const y = box.top - 10 - 30;
    const seed = { x: cx - 6, y: box.top - 8, w: 12, h: 12 };

    t.goo.classList.remove('is-animating');
    place(t.anchor, seed);
    place(t.pill, seed);
    commit(t.anchor, t.pill);
    t.goo.classList.add('is-animating');
    place(t.anchor, { x: cx - 5, y: box.top - 14, w: 10, h: 10 });
    place(t.pill, { x, y, w: width, h: 30 });
    t.text.style.translate = `${x}px ${y}px`;
    t.text.classList.add('is-visible');
  }

  function hideTooltip() {
    if (!tooltip?.target) return;
    const t = tooltip;
    const box = t.target.getBoundingClientRect();
    const cx = box.left + box.width / 2;
    t.target.removeAttribute('aria-describedby');
    t.target = null;
    t.text.classList.remove('is-visible');
    place(t.pill, { x: cx - 6, y: box.top - 12, w: 12, h: 12 });
    place(t.anchor, { x: cx - 5, y: box.top - 12, w: 10, h: 10 });
    t.timer = setTimeout(() => {
      t.pill.style.scale = '0';
      t.anchor.style.scale = '0';
    }, 140);
  }

  function setupTooltip(target) {
    target.addEventListener('pointerenter', () => showTooltip(target));
    target.addEventListener('pointerleave', hideTooltip);
    target.addEventListener('focus', () => showTooltip(target));
    target.addEventListener('blur', hideTooltip);
    target.addEventListener('keydown', (event) => { if (event.key === 'Escape') hideTooltip(); });
  }

  let toastLayer = null;
  const toasts = [];

  function layoutToasts() {
    const bottom = viewHeight() - 24;
    toasts.forEach((toast, index) => {
      const y = bottom - 44 - index * 52;
      const x = (viewWidth() - toast.width) / 2;
      toast.y = y;
      place(toast.shape, { x, y, w: toast.width, h: 44 });
      toast.content.style.translate = `${x}px ${y}px`;
    });
  }

  function dismissToast(toast) {
    const index = toasts.indexOf(toast);
    if (index < 0) return;
    toasts.splice(index, 1);
    clearTimeout(toast.timer);
    const x = (viewWidth() - toast.width * 0.5) / 2;
    toast.content.classList.remove('is-shown');
    place(toast.shape, { x, y: viewHeight() + 30, w: toast.width * 0.5, h: 44 });
    toast.content.style.translate = `${x}px ${viewHeight() + 30}px`;
    layoutToasts();
    setTimeout(() => { toast.shape.remove(); toast.content.remove(); }, reducedMotion.matches ? 0 : 600);
  }

  function toast(message, { type = '', duration = 3500 } = {}) {
    if (!toastLayer) {
      toastLayer = element('div', 'fl-toast-goo', document.body);
      toastLayer.setAttribute('aria-hidden', 'true');
      addEventListener('resize', layoutToasts);
    }
    const content = element('div', 'fl-toast');
    content.style.transition = 'none';
    content.style.translate = `0px ${viewHeight() + 80}px`;
    document.body.append(content);
    content.setAttribute('role', type === 'danger' ? 'alert' : 'status');
    if (type) content.dataset.type = type;
    element('span', 'fl-toast-text', content).textContent = message;
    const close = element('button', '', content, ICONS.close);
    close.setAttribute('aria-label', 'Dismiss');

    const width = content.offsetWidth;
    const startX = (viewWidth() - width * 0.5) / 2;
    const startY = viewHeight() + 30;
    const shape = element('span', 'fl-toast-shape');
    shape.style.transition = 'none';
    place(shape, { x: startX, y: startY, w: width * 0.5, h: 44 });
    toastLayer.append(shape);
    content.style.translate = `${startX}px ${startY}px`;
    commit(content, shape);

    const item = { content, shape, width, timer: 0 };
    toasts.unshift(item);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      content.style.transition = '';
      shape.style.transition = '';
      layoutToasts();
      content.classList.add('is-shown');
    }));
    close.addEventListener('click', () => dismissToast(item));
    if (duration) item.timer = setTimeout(() => dismissToast(item), duration);
    return { dismiss: () => dismissToast(item) };
  }

  let modalParts = null;
  let activeModal = null;

  function modalLayer() {
    if (modalParts) return modalParts;
    const backdrop = element('div', 'fl-backdrop', document.body);
    const goo = element('div', 'fl-modal-goo', document.body);
    goo.setAttribute('aria-hidden', 'true');
    modalParts = { backdrop, goo, drop: element('span', '', goo), body: element('span', '', goo) };
    backdrop.addEventListener('click', () => closeModal());
    document.addEventListener('keydown', (event) => {
      if (!activeModal) return;
      if (event.key === 'Escape') closeModal();
      if (event.key === 'Tab') trapFocus(event);
    });
    return modalParts;
  }

  const focusables = (root) => [...root.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]
    .filter((el) => !el.disabled);

  function trapFocus(event) {
    const items = focusables(activeModal.modal);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    else if (!activeModal.modal.contains(document.activeElement)) { event.preventDefault(); first.focus(); }
  }

  function screenRect(el) {
    const box = el.getBoundingClientRect();
    return { x: box.left, y: box.top, w: box.width, h: box.height };
  }

  function openModal(modal, trigger = document.activeElement) {
    if (activeModal) return;
    const parts = modalLayer();
    const from = trigger && trigger !== document.body
      ? screenRect(trigger)
      : { x: viewWidth() / 2 - 22, y: viewHeight() / 2 - 22, w: 44, h: 44 };
    activeModal = { modal, trigger, from };

    parts.goo.classList.remove('is-animating');
    place(parts.drop, from);
    place(parts.body, from);
    parts.body.style.borderRadius = `${Math.min(from.h, from.w) / 2}px`;
    commit(parts.drop, parts.body);
    parts.goo.classList.add('is-animating');
    place(parts.body, screenRect(modal));
    parts.body.style.borderRadius = '28px';
    setTimeout(() => { if (activeModal?.modal === modal) parts.drop.style.scale = '0'; }, reducedMotion.matches ? 0 : 160);

    parts.backdrop.classList.add('is-visible');
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    focusables(modal)[0]?.focus({ preventScroll: true });
  }

  function closeModal() {
    if (!activeModal) return;
    const { modal, trigger, from } = activeModal;
    const parts = modalParts;
    activeModal = null;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    parts.backdrop.classList.remove('is-visible');
    const back = trigger && trigger !== document.body ? screenRect(trigger) : from;
    place(parts.drop, back);
    place(parts.body, back);
    parts.body.style.borderRadius = `${Math.min(back.h, back.w) / 2}px`;
    setTimeout(() => {
      if (activeModal) return;
      parts.body.style.scale = '0';
      parts.drop.style.scale = '0';
    }, reducedMotion.matches ? 0 : 480);
    trigger?.focus?.({ preventScroll: true });
  }

  function setupModalTrigger(trigger) {
    trigger.addEventListener('click', () => {
      const modal = document.querySelector(trigger.dataset.flModal);
      if (modal) openModal(modal, trigger);
    });
  }

  function setupModal(modal) {
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-hidden', 'true');
    modal.classList.add('fl-on-surface');
    modal.querySelectorAll('[data-fl-close]').forEach((b) => b.addEventListener('click', () => closeModal()));
  }

  function spring(initial, onUpdate, { stiffness = 420, damping = 32, onRest } = {}) {
    let value = initial;
    let velocity = 0;
    let target = initial;
    let frame = 0;
    let last = 0;

    function tick(now) {
      const dt = Math.min((now - last) / 1000, 1 / 30);
      last = now;
      velocity += ((target - value) * stiffness - velocity * damping) * dt;
      value += velocity * dt;
      const resting = Math.abs(target - value) < 0.3 && Math.abs(velocity) < 3;
      if (resting) {
        value = target;
        velocity = 0;
      }
      onUpdate(value, velocity);
      frame = resting ? 0 : requestAnimationFrame(tick);
      if (resting) onRest?.(value);
    }

    return {
      to(next, push = 0) {
        target = next;
        velocity += push;
        if (reducedMotion.matches) {
          this.set(next);
          onRest?.(next);
          return;
        }
        if (!frame) {
          last = performance.now();
          frame = requestAnimationFrame(tick);
        }
      },
      set(next) {
        cancelAnimationFrame(frame);
        frame = 0;
        value = target = next;
        velocity = 0;
        onUpdate(value, 0);
      },
      get value() { return value; },
    };
  }

  function pointerDrag(el, { onStart, onMove, onEnd, threshold = 4, axis, capture = false, ignore = 'button, a, input, select, textarea' }) {
    let down = null;
    let swallowClick = false;
    el.addEventListener('click', (event) => {
      if (!swallowClick) return;
      event.stopPropagation();
      event.preventDefault();
    }, { capture: true });

    el.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || (ignore && event.target.closest(ignore) && event.target.closest(ignore) !== el)) return;
      down = { id: event.pointerId, x: event.clientX, y: event.clientY, t: event.timeStamp, vx: 0, vy: 0, started: false };
      // Catch fast flicks that leave the element before the drag starts
      if (capture) el.setPointerCapture(event.pointerId);
    });

    el.addEventListener('pointermove', (event) => {
      if (!down || event.pointerId !== down.id) return;
      const dx = event.clientX - down.x;
      const dy = event.clientY - down.y;
      if (!down.started) {
        if (Math.hypot(dx, dy) < threshold) return;
        if (axis === 'x' && Math.abs(dy) > Math.abs(dx)) { down = null; return; }
        down.started = true;
        down.lastX = event.clientX;
        down.lastY = event.clientY;
        down.lastT = event.timeStamp;
        el.setPointerCapture(event.pointerId);
        onStart?.(event);
      }
      const dt = Math.max(event.timeStamp - down.lastT, 1);
      down.vx = down.vx * 0.6 + ((event.clientX - down.lastX) / dt) * 0.4;
      down.vy = down.vy * 0.6 + ((event.clientY - down.lastY) / dt) * 0.4;
      down.lastX = event.clientX;
      down.lastY = event.clientY;
      down.lastT = event.timeStamp;
      onMove?.(event, dx, dy, down.vx, down.vy);
    });

    const finish = (event) => {
      if (!down || event.pointerId !== down.id) return;
      const was = down;
      down = null;
      if (!was.started) return;
      const fresh = event.timeStamp - was.lastT < 80;
      onEnd?.(event, fresh ? was.vx : 0, fresh ? was.vy : 0);
      swallowClick = true;
      setTimeout(() => { swallowClick = false; }, 0);
    };
    el.addEventListener('pointerup', finish);
    el.addEventListener('pointercancel', finish);
  }

  function flip(items, mutate) {
    const before = new Map(items.map((i) => [i, i.getBoundingClientRect()]));
    items.forEach((i) => {
      i.style.transition = 'none';
      i.style.translate = '';
      i.style.scale = '';
    });
    mutate();
    items.forEach((i) => {
      const was = before.get(i);
      const now = i.getBoundingClientRect();
      i.style.translate = `${was.left - now.left}px ${was.top - now.top}px`;
    });
    commit(...items);
    requestAnimationFrame(() => items.forEach((i) => {
      i.style.transition = '';
      i.style.translate = '';
    }));
  }

  function announce(region, text) {
    region.textContent = '';
    setTimeout(() => { region.textContent = text; }, 30);
  }

  function setupSortable(list) {
    list.setAttribute('role', 'list');
    const goo = element('div', 'fl-sortable-goo');
    goo.setAttribute('aria-hidden', 'true');
    list.prepend(goo);
    const live = element('div', 'fl-sr-only', list);
    live.setAttribute('aria-live', 'polite');
    const items = () => [...list.querySelectorAll(':scope > .fl-sortable-item')];
    const shapes = new Map();
    let syncUntil = 0;
    let syncFrame = 0;
    let drag = null;

    function sync() {
      const base = list.getBoundingClientRect();
      const current = items();
      current.forEach((item) => {
        if (!shapes.has(item)) shapes.set(item, element('span', '', goo));
        const box = item.getBoundingClientRect();
        place(shapes.get(item), { x: box.left - base.left, y: box.top - base.top, w: box.width, h: box.height });
      });
      shapes.forEach((shape, item) => {
        if (!current.includes(item)) { shape.remove(); shapes.delete(item); }
      });
    }

    function keepSyncing(ms) {
      syncUntil = Math.max(syncUntil, performance.now() + ms);
      if (syncFrame) return;
      const loop = () => {
        sync();
        syncFrame = drag || performance.now() < syncUntil ? requestAnimationFrame(loop) : 0;
      };
      syncFrame = requestAnimationFrame(loop);
    }

    function land(item) {
      item.classList.remove('is-landing');
      void item.offsetWidth;
      item.classList.add('is-landing');
    }

    function moveTo(item, index) {
      const all = items();
      flip(all, () => {
        const others = all.filter((i) => i !== item);
        list.insertBefore(item, others[index] || live);
      });
      item.focus({ preventScroll: true });
      land(item);
      keepSyncing(700);
      announce(live, `${item.textContent.trim()}, position ${index + 1} of ${all.length}`);
      list.dispatchEvent(new CustomEvent('change', { bubbles: true, detail: { order: items() } }));
    }

    function setupItem(item) {
      item.setAttribute('role', 'listitem');
      item.tabIndex = 0;
      item.setAttribute('aria-roledescription', 'sortable item');

      pointerDrag(item, {
        onStart() {
          const all = items();
          const from = all.indexOf(item);
          const step = all.length > 1 ? Math.abs(all[1].offsetTop - all[0].offsetTop) : item.offsetHeight;
          drag = { all, from, to: from, step, centers: all.map((i) => i.offsetTop + i.offsetHeight / 2) };
          item.classList.add('is-dragging');
          keepSyncing(0);
        },
        onMove(event, dx, dy, vx, vy) {
          const stretch = Math.min(Math.abs(vy) * 0.06, 0.1);
          item.style.translate = `0px ${dy}px`;
          item.style.scale = `${1.03 - stretch * 0.6} ${1.03 + stretch}`;
          const center = drag.centers[drag.from] + dy;
          drag.to = drag.all.filter((other, i) => other !== item && drag.centers[i] < center).length;
          drag.all.forEach((other, i) => {
            if (other === item) return;
            let shift = 0;
            if (drag.from < drag.to && i > drag.from && i <= drag.to) shift = -drag.step;
            if (drag.to < drag.from && i >= drag.to && i < drag.from) shift = drag.step;
            other.style.translate = `0px ${shift}px`;
          });
        },
        onEnd() {
          const { to } = drag;
          drag = null;
          item.classList.remove('is-dragging');
          moveTo(item, to);
        },
      });

      let grabbed = false;
      item.addEventListener('keydown', (event) => {
        const index = items().indexOf(item);
        if (event.key === ' ' || event.key === 'Enter') {
          grabbed = !grabbed;
          item.classList.toggle('is-grabbed', grabbed);
          announce(live, grabbed ? `${item.textContent.trim()} picked up. Use arrow keys to move.` : 'Dropped.');
        } else if (grabbed && event.key === 'ArrowUp' && index > 0) moveTo(item, index - 1);
        else if (grabbed && event.key === 'ArrowDown' && index < items().length - 1) moveTo(item, index + 1);
        else if (grabbed && (event.key === 'Escape' || event.key === 'Tab')) {
          grabbed = false;
          item.classList.remove('is-grabbed');
          if (event.key === 'Tab') return;
        } else return;
        event.preventDefault();
      });
      item.addEventListener('blur', () => { grabbed = false; item.classList.remove('is-grabbed'); });
    }

    items().forEach(setupItem);
    sync();
    addEventListener('resize', sync);
  }

  let dragParts = null;

  function dragLayer() {
    if (dragParts) return dragParts;
    const goo = element('div', 'fl-drag-goo', document.body);
    goo.setAttribute('aria-hidden', 'true');
    dragParts = {
      goo,
      reach: element('span', 'fl-drag-reach', goo),
      shape: element('span', 'fl-drag-shape', goo),
      label: element('div', 'fl-drag-label', document.body),
    };
    dragParts.label.setAttribute('aria-hidden', 'true');
    return dragParts;
  }

  function nearestPoint(rect, x, y) {
    const px = Math.max(rect.left, Math.min(x, rect.right));
    const py = Math.max(rect.top, Math.min(y, rect.bottom));
    return { x: px, y: py, distance: Math.hypot(x - px, y - py) };
  }

  function setupDropzones(root) {
    const zones = [...root.querySelectorAll('.fl-zone')];
    const live = element('div', 'fl-sr-only', root);
    live.setAttribute('aria-live', 'polite');
    const itemsOf = (zone) => zone.querySelector('.fl-zone-items') || zone;
    const REACH = 90;

    function fly(token, zone, from) {
      const parts = dragLayer();
      const target = itemsOf(zone);
      if (token.parentElement !== target) target.append(token);
      token.classList.remove('is-lifted');
      token.style.width = '';
      const box = token.getBoundingClientRect();
      token.classList.add('is-hidden');
      parts.goo.classList.add('is-animating');
      parts.label.classList.add('is-animating');
      place(parts.shape, { x: box.left, y: box.top, w: box.width, h: box.height });
      parts.label.style.translate = `${box.left}px ${box.top}px`;
      parts.reach.style.scale = '0';
      zones.forEach((z) => z.classList.remove('is-target', 'is-near'));
      setTimeout(() => {
        token.classList.remove('is-hidden');
        parts.goo.classList.remove('is-animating', 'is-active');
        parts.label.classList.remove('is-animating', 'is-active');
        parts.shape.style.scale = '0';
        land(token);
      }, reducedMotion.matches ? 0 : 420);
      if (zone !== from) {
        announce(live, `${token.textContent.trim()} moved to ${zone.getAttribute('aria-label') || 'zone'}`);
        root.dispatchEvent(new CustomEvent('change', { bubbles: true, detail: { token, zone } }));
      }
    }

    function land(token) {
      token.classList.remove('is-landing');
      void token.offsetWidth;
      token.classList.add('is-landing');
    }

    function setupToken(token) {
      token.tabIndex = 0;
      token.setAttribute('role', 'button');
      token.setAttribute('aria-roledescription', 'draggable');
      let grab = null;

      pointerDrag(token, {
        onStart(event) {
          const parts = dragLayer();
          const box = token.getBoundingClientRect();
          grab = { x: event.clientX - box.left, y: event.clientY - box.top, w: box.width, h: box.height, from: token.closest('.fl-zone') };
          parts.goo.classList.remove('is-animating');
          parts.label.classList.remove('is-animating');
          parts.goo.classList.add('is-active');
          parts.label.classList.add('is-active');
          parts.label.textContent = token.textContent;
          parts.label.style.width = `${box.width}px`;
          place(parts.shape, { x: box.left, y: box.top, w: box.width, h: box.height });
          parts.label.style.translate = `${box.left}px ${box.top}px`;
          token.style.width = `${box.width}px`;
          commit(token);
          token.classList.add('is-lifted');
          token.style.width = '0px';
        },
        onMove(event, dx, dy, vx, vy) {
          const parts = dragLayer();
          const x = event.clientX - grab.x;
          const y = event.clientY - grab.y;
          const sx = 1 + Math.min(Math.abs(vx) * 0.05, 0.2) - Math.min(Math.abs(vy) * 0.03, 0.12);
          const sy = 1 + Math.min(Math.abs(vy) * 0.05, 0.2) - Math.min(Math.abs(vx) * 0.03, 0.12);
          place(parts.shape, { x, y, w: grab.w, h: grab.h }, `${sx} ${sy}`);
          parts.label.style.translate = `${x}px ${y}px`;

          const cx = x + grab.w / 2;
          const cy = y + grab.h / 2;
          let best = null;
          zones.forEach((zone) => {
            const point = nearestPoint(zone.getBoundingClientRect(), cx, cy);
            if (!best || point.distance < best.distance) best = { zone, ...point };
          });
          zones.forEach((zone) => {
            zone.classList.toggle('is-target', zone === best.zone && best.distance === 0);
            zone.classList.toggle('is-near', zone === best.zone && best.distance > 0 && best.distance < REACH);
          });
          if (best.distance > 0 && best.distance < REACH) {
            const pull = 1 - best.distance / REACH;
            const size = 12 + 18 * pull;
            const rx = best.x + (cx - best.x) * 0.45 * pull;
            const ry = best.y + (cy - best.y) * 0.45 * pull;
            place(parts.reach, { x: rx - size / 2, y: ry - size / 2, w: size, h: size });
          } else {
            parts.reach.style.scale = '0';
          }
          grab.over = best.distance === 0 ? best.zone : null;
        },
        onEnd() {
          fly(token, grab.over || grab.from, grab.from);
          grab = null;
        },
      });

      token.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        const from = token.closest('.fl-zone');
        const next = zones[(zones.indexOf(from) + 1) % zones.length];
        const parts = dragLayer();
        const box = token.getBoundingClientRect();
        parts.goo.classList.remove('is-animating');
        parts.label.classList.remove('is-animating');
        parts.goo.classList.add('is-active');
        parts.label.classList.add('is-active');
        parts.label.textContent = token.textContent;
        parts.label.style.width = `${box.width}px`;
        place(parts.shape, { x: box.left, y: box.top, w: box.width, h: box.height });
        parts.label.style.translate = `${box.left}px ${box.top}px`;
        commit(parts.shape, parts.label);
        fly(token, next, from);
        token.focus({ preventScroll: true });
      });
    }

    root.querySelectorAll('.fl-token').forEach(setupToken);
  }

  let sheetParts = null;
  let activeSheet = null;

  function sheetLayer() {
    if (sheetParts) return sheetParts;
    const backdrop = element('div', 'fl-backdrop fl-sheet-backdrop', document.body);
    const goo = element('div', 'fl-sheet-goo', document.body);
    goo.setAttribute('aria-hidden', 'true');
    sheetParts = { backdrop, goo, shape: element('span', '', goo) };
    backdrop.addEventListener('click', () => closeSheet());
    document.addEventListener('keydown', (event) => {
      if (!activeSheet) return;
      if (event.key === 'Escape') closeSheet();
      if (event.key === 'Tab') {
        const items = focusables(activeSheet.sheet);
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    });
    return sheetParts;
  }

  function setupSheet(sheet) {
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    sheet.setAttribute('aria-hidden', 'true');
    sheet.classList.add('fl-on-surface');
    const handle = element('div', 'fl-sheet-handle');
    handle.setAttribute('aria-hidden', 'true');
    sheet.prepend(handle);
    sheet.querySelectorAll('[data-fl-close]').forEach((b) => b.addEventListener('click', () => closeSheet()));

    const draw = (pos) => {
      const parts = sheetLayer();
      const height = sheet.offsetHeight;
      const left = sheet.offsetLeft;
      const top = viewHeight() - height + pos;
      const stretch = Math.max(0, -pos);
      place(parts.shape, { x: left, y: top, w: sheet.offsetWidth, h: height + stretch });
      sheet.style.translate = `0px ${pos}px`;
      parts.backdrop.style.opacity = String(Math.max(0, Math.min(1, 1 - pos / height)));
    };
    const position = spring(0, draw, {
      stiffness: 380,
      damping: 30,
      onRest(value) {
        if (value >= sheet.offsetHeight) {
          sheet.classList.remove('is-open');
          sheetLayer().goo.classList.remove('is-active');
          sheetLayer().backdrop.classList.remove('is-visible');
          sheetLayer().backdrop.style.opacity = '';
        }
      },
    });
    sheet.flSheet = position;

    pointerDrag(sheet, {
      onMove(event, dx, dy) {
        if (activeSheet?.sheet !== sheet) return;
        position.set(dy > 0 ? dy : dy * 0.3);
      },
      onEnd(event, vx, vy) {
        if (activeSheet?.sheet !== sheet) return;
        const height = sheet.offsetHeight;
        if (position.value > height * 0.35 || vy > 0.7) closeSheet(vy * 1000);
        else position.to(0, vy * 1000);
      },
    });
  }

  function openSheet(sheet, trigger = document.activeElement) {
    if (activeSheet) return;
    const parts = sheetLayer();
    activeSheet = { sheet, trigger };
    sheet.classList.add('is-open');
    sheet.setAttribute('aria-hidden', 'false');
    parts.goo.classList.add('is-active');
    parts.backdrop.classList.add('is-visible');
    sheet.flSheet.set(sheet.offsetHeight + 40);
    sheet.flSheet.to(0);
    focusables(sheet)[0]?.focus({ preventScroll: true });
  }

  function closeSheet(push = 0) {
    if (!activeSheet) return;
    const { sheet, trigger } = activeSheet;
    activeSheet = null;
    sheet.setAttribute('aria-hidden', 'true');
    sheet.flSheet.to(sheet.offsetHeight + 40, push);
    trigger?.focus?.({ preventScroll: true });
  }

  function setupSheetTrigger(trigger) {
    trigger.addEventListener('click', () => {
      const sheet = document.querySelector(trigger.dataset.flSheet);
      if (sheet) openSheet(sheet, trigger);
    });
  }

  function setupFloat(bubble) {
    const goo = element('div', 'fl-float-goo', document.body);
    goo.setAttribute('aria-hidden', 'true');
    const shape = element('span', '', goo);
    let side = 'right';
    let stretch = [1, 1];
    let x = 0;
    let y = 0;

    const size = () => [bubble.offsetWidth, bubble.offsetHeight];
    const draw = () => {
      const [w, h] = size();
      place(shape, { x, y, w, h }, `${stretch[0]} ${stretch[1]}`);
      bubble.style.translate = `${x}px ${y}px`;
    };
    const springX = spring(0, (value) => { x = value; draw(); });
    const springY = spring(0, (value) => { y = value; draw(); });
    const edgeX = () => (side === 'left' ? 0 : viewWidth() - size()[0]);
    const clampY = (value) => Math.max(12, Math.min(value, viewHeight() - size()[1] - 12));

    function show() {
      const hidden = bubble.hidden;
      goo.classList.toggle('is-hidden', hidden);
      if (hidden) return;
      springX.set(edgeX());
      springY.set(clampY(viewHeight() * 0.62));
    }

    let grab = null;
    pointerDrag(bubble, {
      ignore: '',
      onStart(event) {
        grab = { x: event.clientX - x, y: event.clientY - y };
        bubble.classList.add('is-dragging');
      },
      onMove(event, dx, dy, vx, vy) {
        const speedX = Math.min(Math.abs(vx) * 0.05, 0.22);
        const speedY = Math.min(Math.abs(vy) * 0.05, 0.22);
        stretch = [1 + speedX - speedY * 0.5, 1 + speedY - speedX * 0.5];
        springX.set(event.clientX - grab.x);
        springY.set(event.clientY - grab.y);
      },
      onEnd(event, vx, vy) {
        bubble.classList.remove('is-dragging');
        stretch = [1, 1];
        const [w] = size();
        side = x + w / 2 + vx * 180 < viewWidth() / 2 ? 'left' : 'right';
        springX.to(edgeX(), vx * 1000);
        springY.to(clampY(y + vy * 160), vy * 1000);
      },
    });

    bubble.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft') side = 'left';
      else if (event.key === 'ArrowRight') side = 'right';
      else if (event.key === 'ArrowUp') springY.to(clampY(y - 60));
      else if (event.key === 'ArrowDown') springY.to(clampY(y + 60));
      else return;
      event.preventDefault();
      springX.to(edgeX());
    });

    new MutationObserver(show).observe(bubble, { attributes: true, attributeFilter: ['hidden'] });
    addEventListener('resize', () => { springX.set(edgeX()); springY.set(clampY(y)); });
    show();
  }

  function setupSwipe(row) {
    const body = element('div', 'fl-swipe-body');
    body.append(...row.childNodes);
    const goo = element('div', 'fl-swipe-goo');
    goo.setAttribute('aria-hidden', 'true');
    const tail = element('span', 'fl-swipe-tail', goo);
    const blob = element('span', 'fl-swipe-blob', goo);
    const icon = element('span', 'fl-swipe-icon', null, '<svg viewBox="0 0 24 24"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/></svg>');
    icon.setAttribute('aria-hidden', 'true');
    row.append(goo, icon, body);
    row.tabIndex = 0;
    row.setAttribute('aria-keyshortcuts', 'Delete');
    let armed = false;

    function draw(offset) {
      const width = row.offsetWidth;
      const height = row.offsetHeight;
      const pull = Math.min(-offset / (width * 0.4), 1);
      const size = Math.max(0, 14 + 22 * pull);
      const cx = width - 28;
      const cy = height / 2;
      body.style.translate = `${offset}px 0px`;
      place(blob, { x: cx - size / 2, y: cy - size / 2, w: size, h: size }, armed ? 1.25 : 1);
      const edge = width + offset;
      const thickness = armed ? 0 : Math.max(0, 10 * pull);
      place(tail, { x: Math.min(edge, cx) - 2, y: cy - thickness / 2, w: Math.max(0, cx - edge + 4), h: thickness });
      icon.style.translate = `${cx - 10}px ${cy - 10}px`;
      icon.style.opacity = String(Math.max(0, pull * 1.4 - 0.4));
    }

    const offset = spring(0, draw, { stiffness: 380, damping: 30 });

    function remove() {
      row.classList.add('is-leaving');
      offset.to(-row.offsetWidth - 40, -1500);
      row.style.height = `${row.offsetHeight}px`;
      commit(row);
      setTimeout(() => {
        row.style.height = '0px';
        row.classList.add('is-collapsing');
      }, reducedMotion.matches ? 0 : 160);
      setTimeout(() => {
        const next = row.nextElementSibling || row.previousElementSibling;
        row.remove();
        next?.focus?.({ preventScroll: true });
        row.dispatchEvent(new Event('remove', { bubbles: true }));
      }, reducedMotion.matches ? 0 : 520);
    }

    pointerDrag(row, {
      axis: 'x',
      ignore: '',
      onMove(event, dx) {
        const next = dx < 0 ? dx : dx * 0.2;
        const nowArmed = -next > row.offsetWidth * 0.4;
        if (nowArmed !== armed) {
          armed = nowArmed;
          row.classList.toggle('is-armed', armed);
        }
        offset.set(next);
      },
      onEnd(event, vx) {
        if (armed || vx < -1.2) remove();
        else offset.to(0, vx * 1000);
      },
    });

    row.addEventListener('keydown', (event) => {
      if (event.key === 'Delete' || event.key === 'Backspace') {
        event.preventDefault();
        armed = true;
        remove();
      }
    });
    addEventListener('resize', () => draw(offset.value));
    draw(0);
  }

  function setupRange(range) {
    range.setAttribute('role', 'group');
    const goo = element('div', 'fl-slider-goo', range);
    goo.setAttribute('aria-hidden', 'true');
    const fill = element('span', '', goo);
    const thumbs = [element('span', '', goo), element('span', '', goo)];
    const bubble = element('span', '', goo);
    const label = element('span', 'fl-slider-value', range);
    label.setAttribute('aria-hidden', 'true');
    const handles = ['Minimum', 'Maximum'].map((name) => {
      const handle = element('span', 'fl-range-handle', range);
      handle.setAttribute('role', 'slider');
      handle.tabIndex = 0;
      handle.setAttribute('aria-label', `${name} ${range.getAttribute('aria-label') || ''}`.trim());
      handle.setAttribute('aria-valuemin', '0');
      handle.setAttribute('aria-valuemax', '100');
      return handle;
    });
    const THUMB = 24;
    const values = [Number(range.dataset.low ?? 25), Number(range.dataset.high ?? 75)];
    const lastX = [0, 0];
    const stretch = [0, 0];
    let active = -1;
    let bubbleSize = 0;
    let frame = 0;

    const xOf = (v) => THUMB / 2 + (v / 100) * (range.clientWidth - THUMB);

    function setValue(index, next) {
      const lo = index === 0 ? 0 : values[0];
      const hi = index === 1 ? 100 : values[1];
      values[index] = Math.round(Math.max(lo, Math.min(hi, next)));
      handles.forEach((h, i) => {
        h.setAttribute('aria-valuenow', String(values[i]));
        h.style.translate = `${xOf(values[i]) - THUMB / 2}px 10px`;
      });
      const shown = values[Math.max(active, 0)];
      label.textContent = range.fl?.format ? range.fl.format(shown) : shown;
      const changed = String(values[0]) !== range.dataset.low || String(values[1]) !== range.dataset.high;
      range.dataset.low = values[0];
      range.dataset.high = values[1];
      if (changed && range.fl) emit(range, 'input', { low: values[0], high: values[1] });
    }

    function draw() {
      const motion = reducedMotion.matches ? 0 : 1;
      const xs = values.map(xOf);
      xs.forEach((x, i) => {
        stretch[i] += (Math.min(Math.abs(x - lastX[i]) * 0.04, 0.45) * motion - stretch[i]) * 0.35;
        lastX[i] = x;
        thumbs[i].style.width = thumbs[i].style.height = `${THUMB}px`;
        thumbs[i].style.translate = `${x - THUMB / 2}px ${22 - THUMB / 2}px`;
        thumbs[i].style.scale = `${1 + stretch[i]} ${1 - stretch[i] * 0.6}`;
      });
      fill.style.translate = `${xs[0]}px 17px`;
      fill.style.width = `${xs[1] - xs[0]}px`;
      fill.style.height = '10px';

      bubbleSize += ((active >= 0 ? 1 : 0) - bubbleSize) * (motion ? 0.25 : 1);
      const bx = xs[Math.max(active, 0)];
      const width = 42 * bubbleSize;
      const height = 28 * bubbleSize;
      bubble.style.width = `${width}px`;
      bubble.style.height = `${height}px`;
      bubble.style.translate = `${bx - width / 2}px ${12 - height}px`;
      label.style.translate = `${bx - 20}px -9px`;

      const settled = active < 0 && stretch.every((s) => s < 0.002) && bubbleSize < 0.01;
      frame = settled ? 0 : requestAnimationFrame(draw);
    }
    const kick = () => { if (!frame) frame = requestAnimationFrame(draw); };

    function fromPointer(event) {
      const box = range.getBoundingClientRect();
      setValue(active, ((event.clientX - box.left - THUMB / 2) / (box.width - THUMB)) * 100);
      kick();
    }

    range.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      const box = range.getBoundingClientRect();
      const x = event.clientX - box.left;
      const distances = values.map((v) => Math.abs(xOf(v) - x));
      active = distances[0] === distances[1] ? (x > xOf(values[0]) ? 1 : 0) : distances.indexOf(Math.min(...distances));
      range.setPointerCapture(event.pointerId);
      range.classList.add('is-dragging');
      fromPointer(event);
      handles[active].focus({ preventScroll: true });
    });
    range.addEventListener('pointermove', (event) => { if (active >= 0) fromPointer(event); });
    const release = () => {
      if (active >= 0) emit(range, 'change', { low: values[0], high: values[1] });
      active = -1;
      range.classList.remove('is-dragging');
      kick();
    };
    range.addEventListener('pointerup', release);
    range.addEventListener('pointercancel', release);

    handles.forEach((handle, index) => handle.addEventListener('keydown', (event) => {
      const step = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 }[event.key];
      if (!step) return;
      event.preventDefault();
      setValue(index, values[index] + step);
      kick();
    }));

    // Re-place the handles whenever the track changes size (also when it is first shown)
    new ResizeObserver(() => { setValue(0, values[0]); kick(); }).observe(range);
    // Values run 0 to 100; set `range.fl.format` to show them your own way
    range.fl = {
      format: null,
      get low() { return values[0]; },
      get high() { return values[1]; },
      set(low, high) { values[0] = 0; values[1] = 100; setValue(1, high); setValue(0, low); kick(); },
    };
    setValue(0, values[0]);
    lastX[0] = xOf(values[0]);
    lastX[1] = xOf(values[1]);
    draw();
  }

  // Editor controls

  const clampTo = (v, a, b) => Math.max(a, Math.min(b, v));
  const decimalsOf = (step) => (String(step).split('.')[1] || '').length;
  const emit = (el, type, detail) => el.dispatchEvent(new CustomEvent(type, { bubbles: true, detail }));

  // Small maths in number fields, like "120+24" (digits and + - * / ( ) only)
  function readNumber(text) {
    const clean = String(text).replace(/[^\d.+\-*/()\s]/g, '');
    if (!clean.trim()) return NaN;
    try { return Number(Function(`"use strict";return (${clean})`)()); } catch { return NaN; }
  }

  function setupScrub(field) {
    const input = field.querySelector('input') || element('input', '', field);
    input.classList.add('fl-scrub-input');
    input.inputMode = 'decimal';
    input.autocomplete = 'off';
    input.spellcheck = false;
    const has = (key) => field.dataset[key] !== undefined && field.dataset[key] !== '';
    const min = has('min') ? Number(field.dataset.min) : -Infinity;
    const max = has('max') ? Number(field.dataset.max) : Infinity;
    const step = Number(field.dataset.step || 1);
    const places = decimalsOf(step);
    if (field.dataset.unit && !field.querySelector('.fl-scrub-unit')) element('span', 'fl-scrub-unit', field, field.dataset.unit);
    const goo = element('span', 'fl-scrub-goo');
    goo.setAttribute('aria-hidden', 'true');
    const blob = element('span', '', goo);
    field.prepend(goo);
    const label = field.querySelector('.fl-scrub-label');
    if (label) input.setAttribute('aria-label', label.getAttribute('title') || label.textContent);

    let value = Number(field.dataset.value ?? input.value) || 0;
    const show = () => { input.value = value.toFixed(places); };

    function set(next, quiet) {
      if (!Number.isFinite(next)) { show(); return; }
      const rounded = Number((Math.round(clampTo(next, min, max) / step) * step).toFixed(places));
      const changed = rounded !== value;
      value = rounded;
      field.dataset.value = String(value);
      show();
      if (changed && !quiet) emit(field, 'input', { value });
    }

    let down = null;
    field.addEventListener('mousedown', (event) => {
      if (document.activeElement !== input) event.preventDefault();
    });
    field.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || document.activeElement === input) return;
      down = { x: event.clientX, start: value, moved: false, lastX: event.clientX };
      try { field.setPointerCapture(event.pointerId); } catch { /* pointer already gone */ }
    });
    field.addEventListener('pointermove', (event) => {
      if (!down) return;
      const dx = event.clientX - down.x;
      if (!down.moved && Math.abs(dx) < 3) return;
      if (!down.moved) {
        down.moved = true;
        field.classList.add('is-scrubbing');
        document.documentElement.classList.add('fl-is-scrubbing');
      }
      const speed = event.shiftKey ? 10 : event.altKey ? 0.1 : 1;
      down.start += ((event.clientX - down.lastX) / 2) * step * speed;
      down.lastX = event.clientX;
      set(down.start);
      const lean = clampTo((event.movementX || 0) * 1.5, -8, 8);
      blob.style.translate = `${lean}px 0`;
      blob.style.scale = `${1 + Math.abs(lean) * 0.01} ${1 - Math.abs(lean) * 0.02}`;
    });
    const release = () => {
      if (!down) return;
      const was = down;
      down = null;
      field.classList.remove('is-scrubbing');
      document.documentElement.classList.remove('fl-is-scrubbing');
      blob.style.translate = '';
      blob.style.scale = '';
      if (was.moved) emit(field, 'change', { value });
      else { input.focus(); input.select(); }
    };
    field.addEventListener('pointerup', release);
    field.addEventListener('pointercancel', release);

    input.addEventListener('keydown', (event) => {
      const dir = { ArrowUp: 1, ArrowDown: -1 }[event.key];
      if (dir) {
        event.preventDefault();
        set(value + dir * step * (event.shiftKey ? 10 : 1));
      } else if (event.key === 'Enter') {
        set(readNumber(input.value));
        input.select();
      } else if (event.key === 'Escape') {
        show();
        input.blur();
      }
    });
    input.addEventListener('blur', () => { set(readNumber(input.value)); emit(field, 'change', { value }); });

    field.fl = { get value() { return value; }, set: (v) => set(v, true) };
    show();
  }

  function makeScrub(parent, { label = '', value = 0, min, max, step = 1, unit = '', className = '', title = '' } = {}) {
    const field = element('label', `fl-scrub ${className}`.trim(), parent);
    if (label) {
      const tag = element('span', 'fl-scrub-label', field, label);
      if (title) tag.title = title;
    }
    element('input', '', field);
    Object.assign(field.dataset, { value: String(value), step: String(step), unit });
    if (min !== undefined) field.dataset.min = String(min);
    if (max !== undefined) field.dataset.max = String(max);
    setupScrub(field);
    field.dataset.flscrub = '1';
    return field;
  }

  // Colour maths
  function hsvToRgb(h, s, v) {
    const f = (n) => {
      const k = (n + h / 60) % 6;
      return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
    };
    return [f(5), f(3), f(1)].map((c) => Math.round(c * 255));
  }

  function rgbToHsv(r, g, b) {
    [r, g, b] = [r / 255, g / 255, b / 255];
    const max = Math.max(r, g, b);
    const d = max - Math.min(r, g, b);
    let h = 0;
    if (d) {
      if (max === r) h = ((g - b) / d) % 6;
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
    }
    return [(h * 60 + 360) % 360, max ? d / max : 0, max];
  }

  function parseHex(text) {
    let hex = String(text).trim().replace('#', '');
    if (hex.length === 3) hex = [...hex].map((c) => c + c).join('');
    if (!/^[0-9a-f]{6}$/i.test(hex)) return null;
    return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  }

  const toHex = (rgb) => `#${rgb.map((c) => c.toString(16).padStart(2, '0')).join('')}`;

  function setupColor(root) {
    const swatches = (root.dataset.swatches || '').split(/[\s,]+/).filter(Boolean);
    root.innerHTML = `
      <div class="fl-color-area"><span class="fl-color-thumb"></span></div>
      <div class="fl-color-strip is-hue"><span class="fl-color-thumb"></span></div>
      <div class="fl-color-strip is-alpha"><span class="fl-color-thumb"></span></div>
      <div class="fl-color-row"><span class="fl-color-chip"></span><input class="fl-color-hex" aria-label="Hex colour" spellcheck="false" autocomplete="off"></div>
      ${swatches.length ? `<div class="fl-color-swatches">${swatches.map((c) => `<button type="button" class="fl-color-swatch" style="--c:${c}" data-c="${c}" aria-label="${c}"></button>`).join('')}</div>` : ''}`;
    const area = root.querySelector('.fl-color-area');
    const hue = root.querySelector('.is-hue');
    const alphaStrip = root.querySelector('.is-alpha');
    const [areaThumb, hueThumb, alphaThumb] = root.querySelectorAll('.fl-color-thumb');
    const hexInput = root.querySelector('.fl-color-hex');
    const row = root.querySelector('.fl-color-row');
    const alphaField = makeScrub(row, { label: 'A', value: 100, min: 0, max: 100, unit: '%', title: 'Opacity' });

    const start = parseHex(root.dataset.value || '#1a1a1a') || [26, 26, 26];
    let [h, s, v] = rgbToHsv(...start);
    let a = 1;

    const hex = () => toHex(hsvToRgb(h, s, v));
    const css = () => {
      const [r, g, b] = hsvToRgb(h, s, v);
      return a >= 1 ? hex() : `rgb(${r} ${g} ${b} / ${Number(a.toFixed(2))})`;
    };

    function paint(skipHex) {
      root.style.setProperty('--hue', `hsl(${h} 100% 50%)`);
      root.style.setProperty('--solid', hex());
      root.style.setProperty('--value', css());
      areaThumb.style.left = `${s * 100}%`;
      areaThumb.style.top = `${(1 - v) * 100}%`;
      hueThumb.style.left = `${(h / 360) * 100}%`;
      alphaThumb.style.left = `${a * 100}%`;
      if (!skipHex) hexInput.value = hex().slice(1).toUpperCase();
      alphaField.fl.set(Math.round(a * 100));
      root.querySelectorAll('.fl-color-swatch').forEach((b) => b.classList.toggle('is-on', b.dataset.c.toLowerCase() === hex()));
      root.dataset.value = hex();
    }
    const changed = (skipHex) => { paint(skipHex); emit(root, 'input', { hex: hex(), alpha: a, css: css() }); };

    function track(el, thumb, onPoint) {
      el.addEventListener('pointerdown', (event) => {
        if (event.button !== 0) return;
        el.setPointerCapture(event.pointerId);
        thumb.classList.add('is-held');
        const at = (e) => {
          const box = el.getBoundingClientRect();
          onPoint(clampTo((e.clientX - box.left) / box.width, 0, 1), clampTo((e.clientY - box.top) / box.height, 0, 1));
          changed();
        };
        at(event);
        const move = (e) => at(e);
        const up = () => {
          thumb.classList.remove('is-held');
          el.removeEventListener('pointermove', move);
          el.removeEventListener('pointerup', up);
          el.removeEventListener('pointercancel', up);
          emit(root, 'change', { hex: hex(), alpha: a, css: css() });
        };
        el.addEventListener('pointermove', move);
        el.addEventListener('pointerup', up);
        el.addEventListener('pointercancel', up);
      });
    }
    track(area, areaThumb, (x, y) => { s = x; v = 1 - y; });
    track(hue, hueThumb, (x) => { h = x * 359.9; });
    track(alphaStrip, alphaThumb, (x) => { a = Math.round(x * 100) / 100; });

    hexInput.addEventListener('input', () => {
      const rgb = parseHex(hexInput.value);
      if (rgb) { [h, s, v] = rgbToHsv(...rgb); changed(true); }
    });
    hexInput.addEventListener('blur', () => paint());
    alphaField.addEventListener('input', (e) => { a = e.detail.value / 100; changed(); });
    root.addEventListener('click', (event) => {
      const sw = event.target.closest('.fl-color-swatch');
      if (!sw) return;
      [h, s, v] = rgbToHsv(...parseHex(sw.dataset.c));
      changed();
    });

    root.fl = {
      get value() { return { hex: hex(), alpha: a, css: css() }; },
      set(color, alpha = 1) {
        const rgb = parseHex(color);
        if (rgb) [h, s, v] = rgbToHsv(...rgb);
        a = alpha;
        paint();
      },
    };
    paint();
  }

  // 3 by 3 reference point
  const ANCHORS = ['tl', 't', 'tr', 'l', 'c', 'r', 'bl', 'b', 'br'];
  const ANCHOR_NAMES = { tl: 'Top left', t: 'Top', tr: 'Top right', l: 'Left', c: 'Centre', r: 'Right', bl: 'Bottom left', b: 'Bottom', br: 'Bottom right' };

  function setupAnchor(grid) {
    grid.setAttribute('role', 'radiogroup');
    if (!grid.querySelector('button')) {
      grid.innerHTML = ANCHORS.map((k) => `<button type="button" data-anchor="${k}" aria-label="${ANCHOR_NAMES[k]}"></button>`).join('');
    }
    const cells = [...grid.querySelectorAll('button')];
    const liquid = liquidLayer(grid);
    let current = grid.dataset.value || 'c';
    const dot = (cell) => ({ x: cell.offsetLeft + cell.offsetWidth / 2 - 5, y: cell.offsetTop + cell.offsetHeight / 2 - 5, w: 10, h: 10 });
    const cellOf = (k) => cells.find((c) => c.dataset.anchor === k);

    function sync() {
      cells.forEach((c) => {
        c.setAttribute('role', 'radio');
        c.setAttribute('aria-checked', String(c.dataset.anchor === current));
        c.tabIndex = c.dataset.anchor === current ? 0 : -1;
      });
    }

    function choose(k, quiet) {
      if (!cellOf(k)) return;
      const moved = k !== current;
      current = k;
      grid.dataset.value = k;
      sync();
      liquid.pour(dot(cellOf(k)), { intensity: 0.8 });
      if (moved && !quiet) emit(grid, 'change', { value: k });
    }

    cells.forEach((cell, i) => {
      cell.addEventListener('click', () => choose(cell.dataset.anchor));
      cell.addEventListener('keydown', (event) => {
        const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 3, ArrowUp: -3 }[event.key];
        if (!step) return;
        event.preventDefault();
        const next = cells[clampTo(i + step, 0, 8)];
        next.focus();
        choose(next.dataset.anchor);
      });
    });
    sync();
    liquid.set(dot(cellOf(current)));
    grid.fl = { get value() { return current; }, set: (k) => choose(k, true) };
  }

  // Angle dial with a number beside it
  function setupDial(root) {
    const face = element('div', 'fl-dial-face', root);
    face.tabIndex = 0;
    face.setAttribute('role', 'slider');
    face.setAttribute('aria-label', root.dataset.label || 'Angle');
    face.setAttribute('aria-valuemin', '-180');
    face.setAttribute('aria-valuemax', '180');
    const hand = element('span', 'fl-dial-hand', face);
    const field = makeScrub(root, { label: root.dataset.short || '∠', value: Number(root.dataset.value || 0), min: -180, max: 180, step: 1, unit: '°', title: 'Angle' });
    let value = Number(root.dataset.value || 0);

    function set(next, quiet) {
      value = Math.round(((next + 540) % 360) - 180);
      if (value === -180) value = 180;
      hand.style.rotate = `${value}deg`;
      face.setAttribute('aria-valuenow', String(value));
      root.dataset.value = String(value);
      field.fl.set(value);
      if (!quiet) emit(root, 'input', { value });
    }

    face.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      face.setPointerCapture(event.pointerId);
      face.classList.add('is-turning');
      const at = (e) => {
        const box = face.getBoundingClientRect();
        let deg = (Math.atan2(e.clientY - box.top - box.height / 2, e.clientX - box.left - box.width / 2) * 180) / Math.PI + 90;
        deg = ((deg + 540) % 360) - 180;
        const snap = Math.round(deg / 15) * 15;
        if (e.shiftKey || Math.abs(deg - snap) < 4) deg = snap;
        set(deg);
      };
      at(event);
      const move = (e) => at(e);
      const up = () => {
        face.classList.remove('is-turning');
        face.removeEventListener('pointermove', move);
        face.removeEventListener('pointerup', up);
        emit(root, 'change', { value });
      };
      face.addEventListener('pointermove', move);
      face.addEventListener('pointerup', up);
    });
    face.addEventListener('dblclick', () => set(0));
    face.addEventListener('keydown', (event) => {
      const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
      if (!step) return;
      event.preventDefault();
      set(value + step * (event.shiftKey ? 15 : 1));
    });
    field.addEventListener('input', (e) => { e.stopPropagation(); set(e.detail.value); });
    root.fl = { get value() { return value; }, set: (v) => set(v, true) };
    set(value, true);
  }

  // Box model: margin ring around a padding ring
  function setupBox(root) {
    const read = (key) => (root.dataset[key] || '0 0 0 0').split(/\s+/).map(Number);
    const state = { margin: read('margin'), padding: read('padding') };
    const SIDES = ['t', 'r', 'b', 'l'];
    const NAMES = ['Top', 'Right', 'Bottom', 'Left'];
    root.innerHTML = '';
    let linked = false;
    const fields = {};

    function ring(name, parent) {
      const el = element('div', `fl-box-ring is-${name}`, parent);
      element('span', 'fl-box-tag', el, name === 'margin' ? 'Margin' : 'Padding');
      SIDES.forEach((side) => element('span', `fl-box-band is-${side}`, el));
      fields[name] = SIDES.map((side, i) => {
        const f = makeScrub(el, { value: state[name][i], min: name === 'margin' ? -200 : 0, max: 400, className: `fl-scrub--bare fl-box-${side}`, title: `${name} ${NAMES[i]}` });
        f.querySelector('input').setAttribute('aria-label', `${name === 'margin' ? 'Margin' : 'Padding'} ${NAMES[i].toLowerCase()}`);
        f.addEventListener('pointerenter', () => el.classList.add(`is-hot-${side}`));
        f.addEventListener('pointerleave', () => { if (!f.classList.contains('is-scrubbing')) el.classList.remove(`is-hot-${side}`); });
        f.addEventListener('change', () => { if (!f.matches(':hover')) el.classList.remove(`is-hot-${side}`); });
        f.addEventListener('input', (e) => {
          e.stopPropagation();
          const all = linked && name === 'padding';
          state[name] = state[name].map((v, j) => (all || j === i ? e.detail.value : v));
          if (all) fields[name].forEach((g, j) => { if (j !== i) g.fl.set(e.detail.value); });
          emit(root, 'input', { margin: [...state.margin], padding: [...state.padding], ring: name, side: SIDES[i] });
        });
        return f;
      });
      return el;
    }

    const outer = ring('margin', root);
    const inner = ring('padding', outer);
    const core = element('button', 'fl-box-core', inner);
    core.type = 'button';
    core.setAttribute('aria-pressed', 'false');
    core.setAttribute('aria-label', 'Same padding on every side');
    core.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>';
    core.addEventListener('click', () => {
      linked = !linked;
      core.setAttribute('aria-pressed', String(linked));
      if (linked) {
        const v = state.padding[0];
        state.padding = [v, v, v, v];
        fields.padding.forEach((f) => f.fl.set(v));
        emit(root, 'input', { margin: [...state.margin], padding: [...state.padding], ring: 'padding', side: 'all' });
      }
    });

    root.fl = {
      get value() { return { margin: [...state.margin], padding: [...state.padding] }; },
      set({ margin, padding }) {
        if (margin) { state.margin = [...margin]; fields.margin.forEach((f, i) => f.fl.set(margin[i])); }
        if (padding) { state.padding = [...padding]; fields.padding.forEach((f, i) => f.fl.set(padding[i])); }
      },
    };
  }

  // Collapsible panel section
  function setupSection(section) {
    const head = section.querySelector('.fl-section-head');
    const body = section.querySelector('.fl-section-body');
    if (!head || !body) return;
    if (!head.querySelector('svg')) head.insertAdjacentHTML('beforeend', ICONS.chevron);
    const inner = element('div', 'fl-section-inner');
    inner.append(...body.childNodes);
    body.append(inner);
    const clip = element('div', 'fl-section-clip');
    clip.append(...section.childNodes);
    section.append(clip);
    const open = (yes) => {
      head.setAttribute('aria-expanded', String(yes));
      section.classList.toggle('is-closed', !yes);
      body.inert = !yes;
    };
    open(head.getAttribute('aria-expanded') !== 'false');
    head.addEventListener('click', () => open(section.classList.contains('is-closed')));
    section.fl = { open, show: (yes) => { section.classList.toggle('is-gone', !yes); section.inert = !yes; } };
  }

  // Layers tree
  const TREE_ICONS = {
    page: '<path d="M7 3h7l4 4v14H7z M14 3v4h4"/>',
    section: '<path d="M4 5h16v14H4z M4 10h16"/>',
    group: '<path d="M4 4h7v7H4z M13 13h7v7h-7z M13 4h7v7h-7z"/>',
    text: '<path d="M6 6h12M12 6v13"/>',
    heading: '<path d="M6 5v14M18 5v14M6 12h12"/>',
    image: '<path d="M4 5h16v14H4z M4 16l5-5 4 4 3-3 4 4"/>',
    button: '<path d="M4 8h16v8H4z M9 12h6"/>',
    card: '<path d="M5 4h14v16H5z M8 9h8M8 13h5"/>',
    nav: '<path d="M4 7h16M4 12h16M4 17h10"/>',
    version: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
    published: '<circle cx="12" cy="12" r="8"/><path d="M8.5 12.5l2.5 2.5 4.5-5"/>',
  };

  function setupTree(tree) {
    tree.setAttribute('role', 'tree');
    const liquid = liquidLayer(tree);
    const rows = [];
    let selected = null;

    function build(list, depth) {
      [...list.children].forEach((li) => {
        const kids = li.querySelector(':scope > ul');
        const name = li.dataset.name || [...li.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
        [...li.childNodes].forEach((n) => { if (n.nodeType === 3) n.remove(); });
        li.setAttribute('role', 'treeitem');
        const row = element('div', 'fl-tree-row');
        row.style.setProperty('--depth', depth);
        row.innerHTML = `
          <button type="button" class="fl-tree-caret" tabindex="-1" aria-label="Expand" ${kids ? '' : 'hidden'}>${ICONS.chevron}</button>
          <svg class="fl-tree-icon" viewBox="0 0 24 24" aria-hidden="true">${TREE_ICONS[li.dataset.kind] || TREE_ICONS.group}</svg>
          <span class="fl-tree-name"></span>
          <button type="button" class="fl-tree-eye" tabindex="-1" aria-label="Hide"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.6"/><path class="fl-tree-slash" d="M4 4l16 16"/></svg></button>`;
        row.querySelector('.fl-tree-name').textContent = name;
        if (li.dataset.note) element('span', 'fl-tree-note', row).textContent = li.dataset.note;
        if (tree.hasAttribute('data-no-eye')) row.querySelector('.fl-tree-eye').hidden = true;
        li.prepend(row);
        const item = { li, row, id: li.dataset.id || name, kids: null, depth };
        li._item = item;
        rows.push(item);
        if (kids) {
          const wrap = element('div', 'fl-tree-kids');
          kids.setAttribute('role', 'group');
          li.insertBefore(wrap, kids);
          wrap.append(kids);
          item.kids = wrap;
          const open = li.dataset.open !== 'false';
          li.setAttribute('aria-expanded', String(open));
          build(kids, depth + 1);
        }
      });
    }
    build(tree, 0);

    const visible = (item) => {
      for (let li = item.li.parentElement.closest('li'); li && tree.contains(li); li = li.parentElement.closest('li')) {
        if (li.getAttribute('aria-expanded') === 'false') return li._item;
      }
      return item;
    };
    const rowRect = (item) => {
      const r = visible(item).row;
      let y = 0;
      for (let n = r; n && n !== tree; n = n.offsetParent) y += n.offsetTop;
      return { x: 0, y, w: tree.clientWidth, h: r.offsetHeight };
    };
    const syncFocus = () => rows.forEach((it) => { it.row.tabIndex = it === (selected || rows[0]) ? 0 : -1; });

    function select(item, quiet, instant) {
      if (!item) return;
      const had = selected;
      selected = item;
      rows.forEach((it) => it.li.setAttribute('aria-selected', String(it === item)));
      syncFocus();
      if (!had || instant) liquid.set(rowRect(item));
      else liquid.pour(rowRect(item), { intensity: 0.5 });
      if (!quiet) emit(tree, 'select', { id: item.id, el: item.li });
    }

    function toggle(item, open = item.li.getAttribute('aria-expanded') === 'false') {
      if (!item.kids) return;
      item.li.setAttribute('aria-expanded', String(open));
      item.row.querySelector('.fl-tree-caret').setAttribute('aria-label', open ? 'Collapse' : 'Expand');
    }

    rows.forEach((item) => {
      item.row.addEventListener('click', (event) => {
        if (event.target.closest('.fl-tree-caret')) { toggle(item); return; }
        if (event.target.closest('.fl-tree-eye')) {
          const hidden = item.li.classList.toggle('is-hidden');
          emit(tree, 'visibility', { id: item.id, visible: !hidden });
          return;
        }
        select(item);
      });
      item.row.addEventListener('dblclick', (event) => { if (!event.target.closest('button')) toggle(item); });
      item.row.addEventListener('keydown', (event) => {
        const list = rows.filter((it) => visible(it) === it);
        const at = list.indexOf(item);
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          const next = list[clampTo(at + (event.key === 'ArrowDown' ? 1 : -1), 0, list.length - 1)];
          next.row.focus();
          select(next);
        } else if (event.key === 'ArrowRight') toggle(item, true);
        else if (event.key === 'ArrowLeft') toggle(item, false);
        else return;
        event.preventDefault();
      });
    });

    // Keep the highlight on its row while branches open and close
    new ResizeObserver(() => { if (selected) liquid.set(rowRect(selected)); }).observe(tree);
    tree.addEventListener('transitionend', () => { if (selected) liquid.set(rowRect(selected)); });

    syncFocus();
    tree.fl = {
      select(id, quiet = true) {
        const item = rows.find((it) => it.id === id);
        if (!item) return;
        for (let li = item.li.parentElement.closest('li'); li && tree.contains(li); li = li.parentElement.closest('li')) toggle(li._item, true);
        select(item, quiet);
      },
      clear() {
        selected = null;
        rows.forEach((it) => it.li.setAttribute('aria-selected', 'false'));
        liquid.set({ x: tree.clientWidth / 2, y: 0, w: 0, h: 0 });
      },
    };
  }

  // Tool rail: one tool pressed at a time
  function setupTools(bar) {
    bar.setAttribute('role', 'toolbar');
    const tools = [...bar.querySelectorAll('.fl-tool')];
    const liquid = liquidLayer(bar);
    const current = () => tools.find((t) => t.getAttribute('aria-pressed') === 'true') || tools[0];
    tools.forEach((t) => t.setAttribute('aria-pressed', String(t === current())));
    const syncFocus = () => tools.forEach((t) => { t.tabIndex = t === current() ? 0 : -1; });

    function choose(tool, quiet) {
      if (tool === current()) return;
      tools.forEach((t) => t.setAttribute('aria-pressed', String(t === tool)));
      syncFocus();
      liquid.pour(rectOf(tool), { intensity: 0.7 });
      if (!quiet) emit(bar, 'change', { tool: tool.dataset.tool });
    }

    tools.forEach((tool, i) => {
      tool.addEventListener('click', () => choose(tool));
      tool.addEventListener('keydown', (event) => {
        const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
        if (!step) return;
        event.preventDefault();
        const next = tools[(i + step + tools.length) % tools.length];
        next.focus();
        choose(next);
      });
    });
    syncFocus();
    const resync = () => liquid.set(rectOf(current()));
    resync();
    new ResizeObserver(resync).observe(bar);
    bar.fl = { get value() { return current().dataset.tool; }, set: (name) => choose(tools.find((t) => t.dataset.tool === name), true) };
  }

  // Context menu that blooms out of the pointer
  let menuParts = null;
  let openMenuEl = null;

  function menuLayer() {
    if (menuParts) return menuParts;
    const goo = element('div', 'fl-menu-goo', document.body);
    goo.setAttribute('aria-hidden', 'true');
    menuParts = { goo, shape: element('span', '', goo) };
    return menuParts;
  }

  function setupMenu(menu) {
    menu.setAttribute('role', 'menu');
    menu.classList.add('fl-on-surface');
    menu.hidden = true;
    const items = () => [...menu.querySelectorAll('.fl-option:not([disabled])')];
    items().forEach((o) => { o.setAttribute('role', 'menuitem'); o.tabIndex = -1; });
    menu._liquid = liquidLayer(menu);
    [...menu.children].forEach((child, i) => child.style.setProperty('--i', i));
    menu.addEventListener('pointerover', (event) => {
      const option = event.target.closest('.fl-option');
      if (option && !option.disabled) { option.focus({ preventScroll: true }); menu._liquid.pour(rectOf(option), { intensity: 0.3 }); }
    });
    menu.addEventListener('click', (event) => {
      const option = event.target.closest('.fl-option');
      if (!option || option.disabled) return;
      emit(menu, 'select', { action: option.dataset.action, item: option });
      closeMenu();
    });
    menu.addEventListener('keydown', (event) => {
      const list = items();
      const at = list.indexOf(document.activeElement);
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        const next = list[(at + (event.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length];
        next.focus();
        menu._liquid.pour(rectOf(next), { intensity: 0.3 });
      } else if (event.key === 'Enter' || event.key === ' ') document.activeElement.click();
      else if (event.key === 'Escape' || event.key === 'Tab') closeMenu();
      else return;
      event.preventDefault();
    });
  }

  function openMenu(menu, x, y) {
    if (openMenuEl) closeMenu(true);
    const { goo, shape } = menuLayer();
    menu.hidden = false;
    menu.classList.remove('is-open');
    const w = menu.offsetWidth;
    const h = menu.offsetHeight;
    const left = x + w + 8 > viewWidth() ? x - w : x;
    const top = y + h + 8 > viewHeight() ? Math.max(8, y - h) : y;
    menu.style.translate = `${left}px ${top}px`;
    goo.classList.add('is-on');
    shape.style.transition = 'none';
    place(shape, { x: x - 7, y: y - 7, w: 14, h: 14 });
    shape.style.borderRadius = '999px';
    commit(shape);
    shape.style.transition = '';
    place(shape, { x: left, y: top, w, h });
    shape.style.borderRadius = '18px';
    menu._liquid.set({ x: w / 2, y: 0, w: 0, h: 0 });
    requestAnimationFrame(() => menu.classList.add('is-open'));
    openMenuEl = menu;
    menu._return = document.activeElement;
    setTimeout(() => menu.focus({ preventScroll: true }), 0);
    menu.tabIndex = -1;
  }

  function closeMenu(instant) {
    const menu = openMenuEl;
    if (!menu) return;
    openMenuEl = null;
    const { goo, shape } = menuLayer();
    menu.classList.remove('is-open');
    const box = menu.getBoundingClientRect();
    place(shape, { x: box.left + box.width / 2 - 7, y: box.top + 10, w: 14, h: 14 });
    shape.style.borderRadius = '999px';
    const done = () => { if (openMenuEl !== menu) { menu.hidden = true; goo.classList.remove('is-on'); } };
    if (instant) done(); else setTimeout(done, 220);
    menu._return?.focus?.({ preventScroll: true });
  }

  document.addEventListener('pointerdown', (event) => {
    if (openMenuEl && !openMenuEl.contains(event.target)) closeMenu();
  }, true);
  addEventListener('blur', () => closeMenu(true));

  // Dock panels: tile the edges of the window with no gaps, or float.
  // Each edge is a strip. Panels in a strip share its length, the strip's inner edge and the seams
  // between panels can be dragged, and a carried panel makes room for itself as it nears a strip.
  const docks = [];
  const EDGES = ['top', 'right', 'bottom', 'left'];
  const DOCK_REACH = 90;
  const DOCK_RADIUS = 18;
  const DOCK_HEAD = 42;
  const DOCK_FOLD_H = 30;
  const DOCK_MIN = { v: 140, h: 220 };
  const stripSize = {};
  let dockParts = null;
  let dockFrame = 0;
  let carry = null;
  let published = { top: 0, right: 0, bottom: 0, left: 0 };

  const isAcross = (edge) => edge === 'top' || edge === 'bottom';
  const orientFor = (d) => (d.edge ? (isAcross(d.edge) ? 'h' : 'v') : d.el.dataset.floatOrient || 'v');

  function dockLayer() {
    if (dockParts) return dockParts;
    const goo = element('div', 'fl-dock-goo', document.body);
    goo.setAttribute('aria-hidden', 'true');
    EDGES.forEach((edge) => element('span', `fl-dock-rim is-${edge}`, goo));
    const handles = element('div', 'fl-dock-handles', document.body);
    dockParts = { goo, handles, edgeHandles: {}, seams: [] };
    EDGES.forEach((edge) => {
      const h = element('div', `fl-dock-resize is-${edge}`, handles);
      dockParts.edgeHandles[edge] = h;
      resizeDrag(h, (start, dx, dy) => {
        const sign = edge === 'left' || edge === 'top' ? 1 : -1;
        const delta = (isAcross(edge) ? dy : dx) * sign;
        const limit = (isAcross(edge) ? viewHeight() : viewWidth()) * 0.5;
        stripSize[edge] = clampTo(start + delta, isAcross(edge) ? 44 : 180, limit);
        layoutDocks();
      }, () => published[edge]);
    });
    return dockParts;
  }

  // Drag helper for resize handles: start value, then deltas
  function resizeDrag(handle, onMove, startValue) {
    handle.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      handle.setPointerCapture(event.pointerId);
      handle.classList.add('is-held');
      document.documentElement.classList.add('fl-is-resizing');
      const x0 = event.clientX;
      const y0 = event.clientY;
      const start = startValue();
      const move = (e) => onMove(start, e.clientX - x0, e.clientY - y0);
      const up = () => {
        handle.classList.remove('is-held');
        document.documentElement.classList.remove('fl-is-resizing');
        handle.removeEventListener('pointermove', move);
        handle.removeEventListener('pointerup', up);
        handle.removeEventListener('pointercancel', up);
      };
      handle.addEventListener('pointermove', move);
      handle.addEventListener('pointerup', up);
      handle.addEventListener('pointercancel', up);
    });
  }

  function measureDock(d, orient) {
    const el = d.el;
    const keep = [el.dataset.orient, el.style.width, el.style.height];
    el.dataset.orient = orient;
    el.style.width = orient === 'v' ? `${d.size}px` : 'max-content';
    el.style.height = 'max-content';
    const size = { w: el.offsetWidth, h: el.offsetHeight };
    [el.dataset.orient, el.style.width, el.style.height] = keep;
    return size;
  }

  const insets = () => ({ ...published });

  // Share a strip's length between its panels by weight, never below each one's minimum
  function share(list, length, orient) {
    const folded = (d) => d.folded && d.el.querySelector('.fl-dock-head');
    const foldSize = orient === 'v' ? DOCK_HEAD : DOCK_FOLD_H;
    const open = list.filter((d) => !folded(d));
    let room = length - (list.length - open.length) * foldSize;
    const out = new Map(list.filter(folded).map((d) => [d, foldSize]));
    let pool = [...open];
    const min = (d) => Math.min(Number(d.el.dataset.min) || DOCK_MIN[orient], room / Math.max(1, open.length));
    for (let guard = 0; guard < 6 && pool.length; guard++) {
      const total = pool.reduce((sum, d) => sum + d.weight, 0) || 1;
      const short = pool.filter((d) => (room * d.weight) / total < min(d));
      if (!short.length) {
        pool.forEach((d) => out.set(d, (room * d.weight) / total));
        break;
      }
      short.forEach((d) => { out.set(d, min(d)); room -= min(d); });
      pool = pool.filter((d) => !short.includes(d));
    }
    return out;
  }

  function layoutDocks() {
    const parts = dockLayer();
    const W = viewWidth();
    const H = viewHeight();
    const visible = (d) => !d.el.hidden;
    const strips = {};
    EDGES.forEach((edge) => {
      const list = docks.filter((d) => d.edge === edge && visible(d) && d !== carry?.d).sort((a, b) => a.order - b.order);
      if (carry?.edge === edge) list.splice(carry.index, 0, carry.d);
      strips[edge] = list;
    });

    // Cross size of each strip
    const cross = {};
    EDGES.forEach((edge) => {
      const list = strips[edge];
      if (!list.length) { cross[edge] = 0; return; }
      if (stripSize[edge]) { cross[edge] = stripSize[edge]; return; }
      if (isAcross(edge)) {
        const tallest = Math.max(...list.map((d) => (d.folded ? 0 : measureDock(d, 'h').h)));
        cross[edge] = clampTo(tallest, 44, H * 0.45);
      } else {
        cross[edge] = Math.max(...list.map((d) => d.size));
      }
    });

    // Place docked panels edge to edge: top and bottom span the width, sides fill between them
    EDGES.forEach((edge) => {
      const list = strips[edge];
      if (!list.length) return;
      const across = isAcross(edge);
      const start = across ? 0 : cross.top;
      const end = across ? W : H - cross.bottom;
      const lengths = share(list, end - start, across ? 'h' : 'v');
      let at = start;
      list.forEach((d, i) => {
        const len = lengths.get(d);
        const c = cross[edge];
        d.slot = across
          ? { x: at, y: edge === 'top' ? 0 : H - c, w: len, h: c }
          : { x: edge === 'left' ? 0 : W - c, y: at, w: c, h: len };
        d.seam = i > 0;
        at += len;
      });
    });

    // Floating panels keep their own size
    docks.forEach((d) => {
      if (d.edge || !visible(d) || d === carry?.d) return;
      const n = d.floatSize || measureDock(d, orientFor(d));
      const w = Math.min(n.w, W - 24);
      const h = d.folded ? DOCK_HEAD : Math.min(n.h, H - 24, d.max || Infinity);
      d.float.x = clampTo(d.float.x, 12, W - w - 12);
      d.float.y = clampTo(d.float.y, 12, H - h - 12);
      d.slot = { x: d.float.x, y: d.float.y, w, h };
    });

    docks.forEach((d) => {
      d.shape.classList.toggle('is-hidden', !visible(d));
      if (d === carry?.d || !visible(d)) return;
      d.el.dataset.edge = d.edge || 'float';
      d.el.dataset.orient = orientFor(d);
      d.el.classList.toggle('has-seam', !!d.edge && d.seam);
      d.el.classList.toggle('is-folded', !!d.folded);
      d.go(d.slot);
    });

    // Handles on each strip's inner edge
    EDGES.forEach((edge) => {
      const h = parts.edgeHandles[edge];
      const c = cross[edge];
      h.hidden = !strips[edge].length || !!carry;
      if (h.hidden) return;
      const across = isAcross(edge);
      const r = across
        ? { x: 0, y: edge === 'top' ? c - 4 : H - c - 4, w: W, h: 8 }
        : { x: edge === 'left' ? c - 4 : W - c - 4, y: cross.top, w: 8, h: H - cross.top - cross.bottom };
      place(h, r);
    });

    // Handles on the seams between panels
    const seams = [];
    EDGES.forEach((edge) => {
      const list = strips[edge];
      for (let i = 1; i < list.length; i++) seams.push([edge, list[i - 1], list[i]]);
    });
    while (parts.seams.length < seams.length) parts.seams.push(makeSeam());
    parts.seams.forEach((s, i) => {
      const pair = seams[i];
      s.hidden = !pair || !!carry;
      if (s.hidden) return;
      const [edge, a, b] = pair;
      s.pair = [edge, a, b];
      s.className = `fl-dock-seam is-${isAcross(edge) ? 'h' : 'v'}`;
      place(s, isAcross(edge) ? { x: b.slot.x - 4, y: b.slot.y, w: 8, h: b.slot.h } : { x: b.slot.x, y: b.slot.y - 4, w: b.slot.w, h: 8 });
    });

    // A strip of only folded panels gives its room back to the page
    const allFolded = (edge) => strips[edge].length && strips[edge].every((d) => d.folded && d !== carry?.d);
    docks.forEach((d) => { d.lonely = !!d.edge && allFolded(d.edge); });
    const next = Object.fromEntries(EDGES.map((edge) => [edge, allFolded(edge) ? 0 : cross[edge]]));
    if (EDGES.some((edge) => next[edge] !== published[edge])) {
      published = next;
      EDGES.forEach((edge) => document.documentElement.style.setProperty(`--fl-dock-${edge}`, `${next[edge]}px`));
      window.dispatchEvent(new CustomEvent('fl-dockchange', { detail: insets() }));
    }
  }

  function makeSeam() {
    const seam = element('div', 'fl-dock-seam', dockLayer().handles);
    let lengths = null;
    resizeDrag(seam, (start, dx, dy) => {
      const [edge, a, b] = seam.pair;
      const across = isAcross(edge);
      const key = across ? 'w' : 'h';
      const total = lengths.a + lengths.b;
      const min = DOCK_MIN[across ? 'h' : 'v'];
      const la = clampTo(lengths.a + (across ? dx : dy), min, total - min);
      docks.filter((d) => d.edge === edge).forEach((d) => { d.weight = d.slot[key]; });
      a.weight = la;
      b.weight = total - la;
      layoutDocks();
    }, () => {
      const [edge, a, b] = seam.pair;
      const key = isAcross(edge) ? 'w' : 'h';
      lengths = { a: a.slot[key], b: b.slot[key] };
      return 0;
    });
    return seam;
  }

  const relayout = () => { cancelAnimationFrame(dockFrame); dockFrame = requestAnimationFrame(layoutDocks); };

  function setupDock(el) {
    const { goo } = dockLayer();
    el.classList.add('fl-on-surface');
    const shape = element('span', 'fl-dock-shape', goo);
    const head = el.querySelector('.fl-dock-head');
    const d = {
      el,
      shape,
      edge: EDGES.includes(el.dataset.edge) ? el.dataset.edge : null,
      size: Number(el.dataset.size || 280),
      max: Number(el.dataset.max || 0),
      weight: Number(el.dataset.fill) || 1,
      order: Number(el.dataset.order || docks.length),
      float: { x: Number(el.dataset.x || 120), y: Number(el.dataset.y || 120) },
      floatSize: null,
      folded: false,
      rect: { x: 0, y: 0, w: 0, h: 0 },
      slot: null,
    };
    docks.push(d);

    function draw() {
      const r = d.rect;
      const round = !d.edge || carry?.d === d || d.lonely ? DOCK_RADIUS : 0;
      [el, shape].forEach((part) => {
        part.style.translate = `${r.x}px ${r.y}px`;
        part.style.width = `${Math.max(0, r.w)}px`;
        part.style.height = `${Math.max(0, r.h)}px`;
      });
      shape.style.borderRadius = el.style.borderRadius = `${round}px`;
    }
    const opts = { stiffness: 560, damping: 40 };
    const springs = ['x', 'y', 'w', 'h'].map((key) => spring(0, (v) => { d.rect[key] = v; draw(); }, opts));
    d.go = (r, instant) => ['x', 'y', 'w', 'h'].forEach((key, i) => (instant ? springs[i].set(r[key]) : springs[i].to(r[key])));

    // Fold to the title bar: double-click the head or use its button
    if (head) {
      const fold = element('button', 'fl-dock-fold', head.querySelector('.fl-dock-actions') || head, ICONS.chevron);
      fold.type = 'button';
      fold.setAttribute('aria-label', 'Fold panel');
      const toggle = () => {
        d.folded = !d.folded;
        fold.setAttribute('aria-label', d.folded ? 'Unfold panel' : 'Fold panel');
        el.querySelector('.fl-dock-body')?.toggleAttribute('inert', d.folded);
        layoutDocks();
      };
      fold.addEventListener('click', toggle);
      head.addEventListener('dblclick', (e) => { if (!e.target.closest('button')) toggle(); });
      // Panels marked closable get a close button
      if (el.hasAttribute('data-closable')) {
        const close = element('button', 'fl-dock-close', fold.parentElement, ICONS.close);
        close.type = 'button';
        close.setAttribute('aria-label', 'Close panel');
        close.addEventListener('click', () => { el.hidden = true; emit(el, 'close'); });
      }
    }

    // Floating panels can be resized from their corner
    const sizer = element('span', 'fl-dock-sizer', el);
    sizer.setAttribute('aria-hidden', 'true');
    resizeDrag(sizer, (start, dx, dy) => {
      d.floatSize = { w: clampTo(start.w + dx, 180, viewWidth() - 24), h: clampTo(start.h + dy, 120, viewHeight() - 24) };
      layoutDocks();
    }, () => ({ w: d.rect.w, h: d.rect.h }));

    const grip = head || el.querySelector('[data-fl-dock-grip]') || el;
    let grab = null;

    // Which strip the pointer is over, and where in it the panel would go
    function target(x, y) {
      const dist = { left: x, right: viewWidth() - x, top: y, bottom: viewHeight() - y };
      let best = null;
      EDGES.forEach((edge) => {
        const reach = Math.max(DOCK_REACH, published[edge] + 24);
        if (dist[edge] < reach && (!best || dist[edge] / reach < best.score)) best = { edge, score: dist[edge] / reach };
      });
      if (!best) return null;
      const along = isAcross(best.edge) ? 'x' : 'y';
      const size = along === 'x' ? 'w' : 'h';
      const others = docks.filter((o) => o !== d && o.edge === best.edge && !o.el.hidden).sort((a, b) => a.order - b.order);
      const p = along === 'x' ? x : y;
      return { edge: best.edge, index: others.filter((o) => o.slot && o.slot[along] + o.slot[size] / 2 < p).length };
    }

    pointerDrag(grip, {
      capture: true,
      ignore: 'button:not([data-fl-dock-grip]), a, input, select, textarea, .fl-scrub, .fl-tool',
      onStart(event) {
        const from = { ...d.rect };
        const n = d.floatSize || measureDock(d, d.el.dataset.floatOrient || 'v');
        const w = Math.min(n.w, viewWidth() - 24);
        const h = d.folded ? DOCK_HEAD : Math.min(n.h, viewHeight() * 0.7, d.max || Infinity);
        grab = {
          x: clampTo(event.clientX - from.x, 16, w - 16),
          y: clampTo(event.clientY - from.y, 10, Math.min(DOCK_HEAD - 6, h - 10)),
          w,
          h,
        };
        carry = { d, edge: null, index: 0 };
        el.classList.add('is-dragging');
        el.classList.remove('has-seam');
        el.dataset.edge = 'float';
        el.dataset.orient = el.dataset.floatOrient || 'v';
        d.go({ x: event.clientX - grab.x, y: event.clientY - grab.y, w, h });
        layoutDocks();
      },
      onMove(event) {
        d.go({ x: event.clientX - grab.x, y: event.clientY - grab.y, w: grab.w, h: grab.h });
        const t = target(event.clientX, event.clientY);
        if ((t?.edge || null) !== carry.edge || (t && t.index !== carry.index)) {
          carry.edge = t?.edge || null;
          carry.index = t?.index || 0;
          layoutDocks();
        }
      },
      onEnd(event) {
        const t = carry.edge ? { edge: carry.edge, index: carry.index } : null;
        carry = null;
        el.classList.remove('is-dragging');
        if (t) {
          const list = docks.filter((o) => o !== d && o.edge === t.edge).sort((a, b) => a.order - b.order);
          list.splice(t.index, 0, d);
          list.forEach((o, i) => { o.order = i; });
          d.edge = t.edge;
          d.weight = Number(el.dataset.fill) || 1;
          docks.filter((o) => o.edge === t.edge && o !== d).forEach((o) => { o.weight = Number(o.el.dataset.fill) || 1; });
        } else {
          d.edge = null;
          d.float = { x: event.clientX - grab.x, y: event.clientY - grab.y };
          d.floatSize = d.floatSize || { w: grab.w, h: grab.h };
        }
        layoutDocks();
        emit(el, 'dock', { edge: d.edge || 'float' });
      },
    });

    new MutationObserver(relayout).observe(el, { attributes: true, attributeFilter: ['hidden'] });
    el.fl = {
      dock(edge) { d.edge = EDGES.includes(edge) ? edge : null; layoutDocks(); },
      fold(yes = true) { if (d.folded !== yes) head?.querySelector('.fl-dock-fold')?.click(); },
      get edge() { return d.edge || 'float'; },
    };
    relayout();
    requestAnimationFrame(() => { if (d.slot) d.go(d.slot, true); });
  }

  addEventListener('resize', relayout);

  // Fluid toolbar: a square of tools that melts into whichever edge it is dropped on,
  // the window's or a docked panel strip's, and pulls free when dragged away
  function setupToolbar(bar) {
    const { goo } = dockLayer();
    bar.setAttribute('role', 'toolbar');
    bar.classList.add('fl-on-surface');
    const tools = [...bar.querySelectorAll('.fl-tool')];
    const grip = element('div', 'fl-toolbar-grip', bar);
    grip.title = 'Drag to move';
    const liquid = liquidLayer(bar);
    const body = element('div', 'fl-toolbar-body', goo);
    const nub = element('div', 'fl-toolbar-nub', body);
    element('div', 'fl-toolbar-foot', body);
    const SIZE = 40;
    const GAP = 4;
    const PAD = 6;
    const SNAP = 80;
    const DETACH = 70;
    const cols = Math.ceil(Math.sqrt(tools.length));
    const lengthFor = (n) => n * SIZE + (n - 1) * GAP + PAD * 2;
    let mode = EDGES.includes(bar.dataset.edge) ? bar.dataset.edge : 'float';
    let along = Number(bar.dataset.along || 0.5);
    let drag = null;
    const ins = () => published;

    const sizeFor = (m) => {
      if (m === 'float') return { w: lengthFor(cols), h: lengthFor(Math.ceil(tools.length / cols)) };
      return isAcross(m) ? { w: lengthFor(tools.length), h: lengthFor(1) } : { w: lengthFor(1), h: lengthFor(tools.length) };
    };
    const cell = (i, m) => {
      const [c, r] = m === 'float' ? [i % cols, Math.floor(i / cols)] : isAcross(m) ? [i, 0] : [0, i];
      return [PAD + c * (SIZE + GAP), PAD + r * (SIZE + GAP)];
    };
    const current = () => Math.max(0, tools.findIndex((t) => t.getAttribute('aria-pressed') === 'true'));
    const activeRect = () => { const [x, y] = cell(current(), mode); return { x, y, w: SIZE, h: SIZE }; };

    // Where a docked bar sits: against the inner face of that edge, slid along it
    function seat(m, centerX, centerY) {
      const { w, h } = sizeFor(m);
      const i = ins();
      const W = viewWidth();
      const H = viewHeight();
      const lo = isAcross(m) ? i.left + 12 : i.top + 12;
      const hi = isAcross(m) ? W - i.right - 12 : H - i.bottom - 12;
      const free = (start, len) => clampTo(start, lo, Math.max(lo, hi - len));
      if (m === 'left') return [i.left, free(centerY - h / 2, h)];
      if (m === 'right') return [W - i.right - w, free(centerY - h / 2, h)];
      if (m === 'top') return [free(centerX - w / 2, w), i.top];
      if (m === 'bottom') return [free(centerX - w / 2, w), H - i.bottom - h];
      return [clampTo(centerX - w / 2, 12, W - w - 12), clampTo(centerY - h / 2, 12, H - h - 12)];
    }
    const distTo = (edge, x, y) => ({ left: x - ins().left, right: viewWidth() - ins().right - x, top: y - ins().top, bottom: viewHeight() - ins().bottom - y }[edge]);
    const nearest = (x, y) => {
      const [edge, dist] = EDGES.map((e) => [e, distTo(e, x, y)]).sort((a, b) => a[1] - b[1])[0];
      return dist < SNAP ? edge : null;
    };

    const motion = {};
    let rect = { x: 0, y: 0, w: 0, h: 0 };
    const draw = () => {
      [bar, body].forEach((el) => {
        el.style.translate = `${rect.x}px ${rect.y}px`;
        el.style.width = `${rect.w}px`;
        el.style.height = `${rect.h}px`;
      });
    };
    ['x', 'y', 'w', 'h'].forEach((key) => { motion[key] = spring(0, (v) => { rect[key] = v; draw(); }, { stiffness: 420, damping: 30 }); });
    const go = (r, instant) => Object.entries(r).forEach(([k, v]) => (instant ? motion[k].set(v) : motion[k].to(v)));

    function setMode(m) {
      mode = m;
      bar.dataset.mode = body.dataset.mode = m;
      tools.forEach((t, i) => { const [x, y] = cell(i, m); t.style.translate = `${x}px ${y}px`; });
      liquid.glide(activeRect(), 450, current() * 12);
      const { w, h } = sizeFor(m);
      go({ w, h });
    }

    function settle(instant) {
      const { w, h } = sizeFor(mode);
      const W = viewWidth();
      const H = viewHeight();
      const i = ins();
      const cx = isAcross(mode) || mode === 'float' ? i.left + (W - i.left - i.right) * along : 0;
      const cy = !isAcross(mode) || mode === 'float' ? i.top + (H - i.top - i.bottom) * along : 0;
      const [x, y] = mode === 'float' ? [clampTo(rect.x, 12, W - w - 12), clampTo(rect.y, 12, H - h - 12)] : seat(mode, cx, cy);
      go({ x, y }, instant);
    }

    function remember(x, y) {
      const i = ins();
      along = isAcross(mode)
        ? clampTo((x - i.left) / Math.max(1, viewWidth() - i.left - i.right), 0, 1)
        : clampTo((y - i.top) / Math.max(1, viewHeight() - i.top - i.bottom), 0, 1);
    }

    grip.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      grip.setPointerCapture(event.pointerId);
      drag = { x0: event.clientX, y0: event.clientY, moved: false, edge: null, gx: event.clientX - rect.x, gy: event.clientY - rect.y, startDist: mode === 'float' ? 0 : distTo(mode, event.clientX, event.clientY) };
    });
    grip.addEventListener('pointermove', (event) => {
      if (!drag) return;
      if (!drag.moved) {
        if (Math.hypot(event.clientX - drag.x0, event.clientY - drag.y0) < 4) return;
        drag.moved = true;
        bar.classList.add('is-dragging');
      }
      if (mode !== 'float') {
        const pull = Math.max(0, distTo(mode, event.clientX, event.clientY) - drag.startDist);
        if (pull < DETACH) {
          const { w, h } = sizeFor(mode);
          let [x, y] = seat(mode, event.clientX - drag.gx + w / 2, event.clientY - drag.gy + h / 2);
          const s = pull * 0.4;
          if (mode === 'left') x += s;
          if (mode === 'right') x -= s;
          if (mode === 'top') y += s;
          if (mode === 'bottom') y -= s;
          go({ x, y });
          return;
        }
        setMode('float');
        drag.gx = sizeFor('float').w / 2;
        drag.gy = 0;
      }
      const { w, h } = sizeFor('float');
      go({ x: event.clientX - drag.gx, y: event.clientY - drag.gy, w, h });
      drag.edge = nearest(event.clientX, event.clientY);
      bar.classList.toggle('is-near', !!drag.edge);
    });
    const release = () => {
      if (!drag) return;
      const was = drag;
      drag = null;
      bar.classList.remove('is-dragging', 'is-near');
      if (!was.moved) return;
      const cx = rect.x + rect.w / 2;
      const cy = rect.y + rect.h / 2;
      if (mode === 'float' && was.edge) setMode(was.edge);
      if (mode !== 'float') {
        const [x, y] = seat(mode, cx, cy);
        remember(x + sizeFor(mode).w / 2, y + sizeFor(mode).h / 2);
        go({ x, y });
      } else settle();
      emit(bar, 'dock', { edge: mode });
    };
    grip.addEventListener('pointerup', release);
    grip.addEventListener('pointercancel', release);

    function choose(tool, quiet) {
      if (!tool || tool.getAttribute('aria-pressed') === 'true') return;
      tools.forEach((t) => t.setAttribute('aria-pressed', String(t === tool)));
      tools.forEach((t) => { t.tabIndex = t === tool ? 0 : -1; });
      liquid.pour(activeRect());
      if (!quiet) emit(bar, 'change', { tool: tool.dataset.tool });
    }
    tools.forEach((tool, i) => {
      tool.style.transitionDelay = `${i * 12}ms, 0s, 0s`;
      if (!tool.hasAttribute('aria-pressed')) tool.setAttribute('aria-pressed', 'false');
      tool.addEventListener('click', () => choose(tool));
      tool.addEventListener('keydown', (event) => {
        const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
        if (!step) return;
        event.preventDefault();
        const next = tools[(i + step + tools.length) % tools.length];
        next.focus();
        choose(next);
      });
    });
    tools[current()].setAttribute('aria-pressed', 'true');
    tools.forEach((t, i) => { t.tabIndex = i === current() ? 0 : -1; });

    body.hidden = bar.hidden;
    new MutationObserver(() => { body.hidden = bar.hidden; }).observe(bar, { attributes: true, attributeFilter: ['hidden'] });
    window.addEventListener('fl-dockchange', () => { if (!drag) settle(); });
    addEventListener('resize', () => settle());
    setMode(mode);
    requestAnimationFrame(() => {
      const { w, h } = sizeFor(mode);
      go({ w, h }, true);
      settle(true);
      liquid.set(activeRect());
    });
    bar.fl = {
      get value() { return tools[current()].dataset.tool; },
      set: (name) => choose(tools.find((t) => t.dataset.tool === name), true),
      dock(edge) { setMode(EDGES.includes(edge) ? edge : 'float'); settle(); },
    };
  }

  // Gallery: tiles you can search, filter, pick and drag out.
  // While a tile is carried the gallery emits `carry` with { value, x, y, phase }.
  // Set `detail.land = { x, y, w, h }` on the end phase to fly the ghost there instead of home.
  function setupGallery(root) {
    const grid = root.querySelector('.fl-gallery-grid');
    const items = () => [...grid.querySelectorAll('.fl-gallery-item')];
    const search = root.querySelector('.fl-gallery-search');
    const filter = root.querySelector('.fl-gallery-filter');
    const liquid = liquidLayer(grid);
    const draggable = root.hasAttribute('data-draggable');
    let hovered = null;
    let group = 'all';

    // Liquid follows the pointer between tiles
    const hoverOn = (item) => {
      if (item === hovered) return;
      const first = !hovered;
      hovered = item;
      if (!item) { grid.classList.remove('is-hovering'); return; }
      grid.classList.add('is-hovering');
      if (first) liquid.set(rectOf(item));
      else liquid.glide(rectOf(item), 320);
    };
    grid.addEventListener('pointerover', (e) => hoverOn(e.target.closest('.fl-gallery-item')));
    grid.addEventListener('pointerleave', () => hoverOn(null));

    function applyFilter() {
      const words = (search?.value || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
      const all = items();
      const was = new Map(all.map((i) => [i, i.classList.contains('is-gone') ? null : i.getBoundingClientRect()]));
      all.forEach((item) => {
        const text = `${item.textContent} ${item.dataset.keywords || ''} ${item.dataset.group || ''}`.toLowerCase();
        const show = (group === 'all' || item.dataset.group === group) && words.every((w) => text.includes(w));
        item.classList.toggle('is-gone', !show);
      });
      // Tiles that stay slide to their new spot, new ones grow in
      all.forEach((item) => {
        if (item.classList.contains('is-gone')) return;
        const from = was.get(item);
        const now = item.getBoundingClientRect();
        const frames = from
          ? [{ translate: `${from.left - now.left}px ${from.top - now.top}px` }, { translate: '0 0' }]
          : [{ opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1 }];
        if (!from || from.left !== now.left || from.top !== now.top) {
          item.animate(frames, { duration: reducedMotion.matches ? 0 : 420, easing: 'cubic-bezier(0.2, 1.2, 0.4, 1)' });
        }
      });
      root.classList.toggle('is-empty', all.every((i) => i.classList.contains('is-gone')));
      hoverOn(null);
    }
    search?.addEventListener('input', applyFilter);
    filter?.addEventListener('change', (e) => { group = e.detail.value; applyFilter(); });

    function select(value, quiet) {
      items().forEach((item) => item.setAttribute('aria-pressed', String(item.dataset.value === value)));
      if (!quiet) emit(root, 'pick', { value });
    }

    // Ghost that follows the pointer while carrying a tile
    let ghost = null;
    function lift(item, x, y) {
      const r = item.getBoundingClientRect();
      ghost = element('div', 'fl-gallery-ghost fl-on-surface', document.body);
      const face = item.querySelector('.fl-gallery-preview')?.cloneNode(true);
      if (face) ghost.append(face);
      const w = Math.min(r.width, 220);
      const h = Math.min(r.height * (w / r.width), 160);
      ghost.offset = { x: w / 2, y: Math.min(h / 2, 30) };
      ghost.size = { w, h };
      const at = { x: r.left, y: r.top, w: r.width, h: r.height };
      ghost.motion = ['x', 'y', 'w', 'h'].map((key) => spring(at[key], (v) => { at[key] = v; place(ghost, at); }, { stiffness: 520, damping: 34 }));
      place(ghost, at);
      move(x, y);
    }
    function move(x, y) {
      const [mx, my, mw, mh] = ghost.motion;
      mx.to(x - ghost.offset.x);
      my.to(y - ghost.offset.y);
      mw.to(ghost.size.w);
      mh.to(ghost.size.h);
    }
    function drop(home, land) {
      const g = ghost;
      ghost = null;
      const r = land || home.getBoundingClientRect();
      const to = land || { x: r.left, y: r.top, w: r.width, h: r.height };
      g.classList.add(land ? 'is-landing' : 'is-returning');
      g.motion.forEach((m, i) => m.to([to.x, to.y, to.w, to.h][i]));
      setTimeout(() => g.remove(), reducedMotion.matches ? 0 : 420);
    }

    items().forEach((item) => {
      if (!item.hasAttribute('aria-pressed')) item.setAttribute('aria-pressed', 'false');
      item.type = 'button';
    });

    grid.addEventListener('click', (e) => {
      const item = e.target.closest('.fl-gallery-item');
      if (!item || item.dataset.justCarried) return;
      select(item.dataset.value);
    });

    if (draggable) {
      let down = null;
      grid.addEventListener('pointerdown', (e) => {
        const item = e.target.closest('.fl-gallery-item');
        if (!item || e.button !== 0) return;
        down = { item, x: e.clientX, y: e.clientY, carrying: false, id: e.pointerId };
      });
      window.addEventListener('pointermove', (e) => {
        if (!down || e.pointerId !== down.id) return;
        if (!down.carrying) {
          if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6) return;
          down.carrying = true;
          down.item.classList.add('is-carried');
          document.documentElement.classList.add('fl-is-carrying');
          lift(down.item, e.clientX, e.clientY);
          emit(root, 'carry', { value: down.item.dataset.value, x: e.clientX, y: e.clientY, phase: 'start' });
          return;
        }
        move(e.clientX, e.clientY);
        emit(root, 'carry', { value: down.item.dataset.value, x: e.clientX, y: e.clientY, phase: 'move' });
      });
      const end = (e) => {
        if (!down || e.pointerId !== down.id) return;
        const was = down;
        down = null;
        if (!was.carrying) return;
        const detail = { value: was.item.dataset.value, x: e.clientX, y: e.clientY, phase: e.type === 'pointercancel' ? 'cancel' : 'end', land: null };
        root.dispatchEvent(new CustomEvent('carry', { detail, bubbles: true }));
        drop(was.item, detail.land);
        was.item.classList.remove('is-carried');
        document.documentElement.classList.remove('fl-is-carrying');
        // the click after a carry is not a pick
        was.item.dataset.justCarried = '1';
        setTimeout(() => delete was.item.dataset.justCarried, 0);
      };
      window.addEventListener('pointerup', end);
      window.addEventListener('pointercancel', end);
    }

    root.fl = {
      select: (value) => select(value, true),
      get value() { return items().find((i) => i.getAttribute('aria-pressed') === 'true')?.dataset.value; },
      refresh: applyFilter,
    };
  }

  // Money text like "1 299,00 zł" or "$49.99" -> { price, currency }
  const MONEY_SIGNS = { $: 'USD', '€': 'EUR', '£': 'GBP', '¥': 'JPY', zł: 'PLN', kr: 'SEK', '₹': 'INR', 'C$': 'CAD', 'A$': 'AUD' };
  function parseMoney(text, fallbackCurrency = null) {
    const raw = String(text || '').trim();
    const code = raw.match(/\b[A-Z]{3}\b/i)?.[0].toUpperCase()
      || Object.entries(MONEY_SIGNS).sort((a, b) => b[0].length - a[0].length).find(([s]) => raw.includes(s))?.[1]
      || fallbackCurrency;
    let n = raw.replace(/\s/g, '').match(/\d[\d.,]*/)?.[0];
    if (!n) return { price: null, currency: code };
    n = /,\d{1,2}$/.test(n) ? n.replace(/\./g, '').replace(',', '.') : n.replace(/,/g, '');
    const price = parseFloat(n);
    return { price: Number.isFinite(price) ? price : null, currency: code };
  }

  function formatMoney(price, currency) {
    if (price == null) return '';
    try {
      return new Intl.NumberFormat(undefined, currency ? { style: 'currency', currency } : { maximumFractionDigits: 2 }).format(price);
    } catch { return `${price} ${currency || ''}`.trim(); }
  }

  const looksLikeLink = (text) => /^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(text.trim());
  const asLink = (text) => (/^https?:\/\//i.test(text.trim()) ? text.trim() : `https://${text.trim()}`);

  // Shrink a picture file to a small JPEG data URL, good for saving locally
  function readImage(file, max = 560, quality = 0.8) {
    return new Promise((done, fail) => {
      if (!file || !/^image\//.test(file.type)) { fail(new Error('Not a picture')); return; }
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.naturalWidth * scale);
        canvas.height = Math.round(img.naturalHeight * scale);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        done(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => { URL.revokeObjectURL(url); fail(new Error('Could not read that picture')); };
      img.src = url;
    });
  }

  const PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';

  // Unfurl: paste a link and its picture, name and price pour in by themselves.
  // Reads `data-endpoint` (GET ?url=) for { title, images[], price, currency, site, favicon }.
  // Emits `unfurl` with that data; `root.fl.data` gives the edited values back.
  function setupUnfurl(root) {
    const input = root.querySelector('.fl-unfurl-input');
    const bar = element('div', 'fl-unfurl-bar');
    input.replaceWith(bar);
    bar.append(input);
    input.classList.add('fl-input');
    input.autocomplete = 'off';
    const status = element('span', 'fl-unfurl-status', bar, '<span class="fl-dots"><span></span><span></span><span></span></span>');
    status.setAttribute('aria-hidden', 'true');
    const live = element('span', 'fl-sr-only', bar);
    live.setAttribute('aria-live', 'polite');

    const card = element('div', 'fl-unfurl-card', root);
    const inner = element('div', 'fl-unfurl-inner', card);
    const media = element('div', 'fl-unfurl-media', inner);
    const image = element('img', 'fl-unfurl-image', media);
    image.alt = '';
    image.referrerPolicy = 'no-referrer';
    const thumbs = element('div', 'fl-unfurl-thumbs', media);
    const thumbLiquid = liquidLayer(thumbs);
    // Own pictures: a big drop spot when none was found, a small + otherwise
    const upload = element('button', 'fl-unfurl-upload', media, `${PLUS}<span>Add a picture</span><small>Drop, paste or choose</small>`);
    upload.type = 'button';
    const file = element('input', '', media);
    file.type = 'file';
    file.accept = 'image/*';
    file.hidden = true;
    const info = element('div', 'fl-unfurl-info', inner);
    const site = element('div', 'fl-unfurl-site fl-unfurl-part', info);
    const title = element('textarea', 'fl-unfurl-title fl-unfurl-part', info);
    title.rows = 2;
    title.placeholder = 'Name';
    title.setAttribute('aria-label', 'Name');
    // Price, with a currency picker when `data-currencies="PLN,EUR,USD"` is set
    const priceRow = element('div', 'fl-unfurl-money fl-unfurl-part', info);
    const price = element('input', 'fl-unfurl-price', priceRow);
    price.placeholder = 'Price';
    price.inputMode = 'decimal';
    price.setAttribute('aria-label', 'Price');
    const codes = (root.dataset.currencies || '').split(',').map((c) => c.trim().toUpperCase()).filter(Boolean);
    let currency = null;
    if (codes.length) {
      const signs = { PLN: 'zł', EUR: 'EUR', USD: 'USD', GBP: 'GBP' };
      currency = element('div', 'fl-tabs fl-tabs--small fl-unfurl-currency', priceRow,
        codes.map((c, i) => `<button class="fl-tab" type="button" data-value="${c}" aria-selected="${i === 0}">${signs[c] || c}</button>`).join(''));
      currency.setAttribute('aria-label', 'Currency');
      setupTabs(currency);
      once(currency, 'flfltabs'); // same mark init() uses, so it isn't set up twice
    }
    const plainNumber = (n) => (n == null ? '' : String(Math.round(n * 100) / 100));
    root.querySelectorAll(':scope > .fl-unfurl-extra').forEach((extra) => { extra.classList.add('fl-unfurl-part'); info.append(extra); });

    card.inert = true;
    let data = null;
    let images = [];
    let pick = 0;
    let request = 0;
    let lastUrl = '';

    const fitTitle = () => { title.style.height = 'auto'; title.style.height = `${title.scrollHeight}px`; };
    title.addEventListener('input', fitTitle);

    function showImage(index, instant) {
      pick = index;
      const src = images[index];
      media.classList.toggle('has-image', Boolean(src));
      if (!src) { image.removeAttribute('src'); return; }
      image.classList.remove('is-in');
      image.onload = () => requestAnimationFrame(() => image.classList.add('is-in'));
      image.src = src;
      const thumb = thumbs.querySelectorAll('button')[index];
      [...thumbs.querySelectorAll('button')].forEach((b) => b.setAttribute('aria-pressed', String(b === thumb)));
      if (thumb) (instant ? thumbLiquid.set : thumbLiquid.pour)(rectOf(thumb));
    }

    // Only keep pictures that really load and are big enough
    function probe(list) {
      return Promise.all(list.map((src) => new Promise((done) => {
        const img = new Image();
        img.referrerPolicy = 'no-referrer';
        const timer = setTimeout(() => done(null), 6000);
        img.onload = () => { clearTimeout(timer); done(img.naturalWidth >= 120 && img.naturalHeight >= 80 ? src : null); };
        img.onerror = () => { clearTimeout(timer); done(null); };
        img.src = src;
      }))).then((ok) => ok.filter(Boolean));
    }

    function buildThumbs() {
      thumbs.querySelectorAll('button').forEach((b) => b.remove());
      thumbs.hidden = images.length === 0;
      images.forEach((src, i) => {
        const b = element('button', 'fl-unfurl-thumb', thumbs);
        b.type = 'button';
        b.setAttribute('aria-label', `Picture ${i + 1}`);
        b.style.backgroundImage = `url("${src.replace(/"/g, '%22')}")`;
        b.addEventListener('click', () => showImage(i));
      });
      const add = element('button', 'fl-unfurl-thumb is-add', thumbs, PLUS);
      add.type = 'button';
      add.setAttribute('aria-label', 'Add your own picture');
      add.addEventListener('click', () => file.click());
    }

    async function addImage(source) {
      try {
        const src = typeof source === 'string' ? source : await readImage(source);
        images.push(src);
        buildThumbs();
        showImage(images.length - 1);
      } catch (err) {
        emit(root, 'unfurlerror', { message: err.message });
      }
    }

    upload.addEventListener('click', () => file.click());
    file.addEventListener('change', () => { [...file.files].forEach(addImage); file.value = ''; });
    media.addEventListener('dragover', (e) => {
      if (![...e.dataTransfer.types].includes('Files')) return;
      e.preventDefault();
      e.stopPropagation();
      media.classList.add('is-drop');
    });
    media.addEventListener('dragleave', () => media.classList.remove('is-drop'));
    media.addEventListener('drop', (e) => {
      media.classList.remove('is-drop');
      const files = [...e.dataTransfer.files].filter((f) => f.type.startsWith('image/'));
      if (!files.length) return;
      e.preventDefault();
      e.stopPropagation();
      files.forEach(addImage);
    });
    card.addEventListener('paste', (e) => {
      const files = [...e.clipboardData.files].filter((f) => f.type.startsWith('image/'));
      if (!files.length) return;
      e.preventDefault();
      files.forEach(addImage);
    });

    function fill(next) {
      data = next;
      root.classList.remove('is-loading');
      root.classList.add('is-ready');
      site.innerHTML = '';
      if (next.favicon) {
        const icon = element('img', '', site);
        icon.alt = '';
        icon.referrerPolicy = 'no-referrer';
        icon.onerror = () => icon.remove();
        icon.src = next.favicon;
      }
      element('span', '', site).textContent = next.site || '';
      title.value = next.title || '';
      if (currency) {
        price.value = plainNumber(next.price);
        if (codes.includes(next.currency)) currency.fl.set(next.currency);
      } else price.value = next.price != null ? formatMoney(next.price, next.currency) : '';
      fitTitle();
      images = (next.images || []).slice();
      buildThumbs();
      showImage(0, true);
      requestAnimationFrame(() => thumbs.querySelector('[aria-pressed="true"]') && thumbLiquid.set(rectOf(thumbs.querySelector('[aria-pressed="true"]'))));
      // Parts pop in one after another
      info.querySelectorAll('.fl-unfurl-part').forEach((part, i) => {
        part.style.setProperty('--i', i);
        part.classList.remove('is-in');
      });
      requestAnimationFrame(() => requestAnimationFrame(() => info.querySelectorAll('.fl-unfurl-part').forEach((p) => p.classList.add('is-in'))));
      live.textContent = `Found ${next.title || 'the link'}${next.price != null ? `, ${price.value}` : ''}`;
      emit(root, 'unfurl', { ...next });
      if (!next.blocked || next.title) title.focus({ preventScroll: true });
    }

    // Open the card in its loading state; returns this request's number
    function begin(url) {
      lastUrl = url;
      const id = ++request;
      root.classList.remove('is-ready');
      root.classList.add('is-loading', 'is-open');
      card.inert = false;
      info.querySelectorAll('.fl-unfurl-part').forEach((p) => p.classList.remove('is-in'));
      media.classList.remove('has-image');
      return id;
    }

    async function finish(id, result) {
      result.images = await probe(result.images || []);
      if (id === request) fill(result);
    }

    async function load(text) {
      if (!looksLikeLink(text)) return;
      const url = asLink(text);
      if (url === lastUrl && root.classList.contains('is-open')) return;
      const id = begin(url);
      let result;
      try {
        const endpoint = root.dataset.endpoint || '/api/unfurl';
        const res = await fetch(`${endpoint}${endpoint.includes('?') ? '&' : '?'}url=${encodeURIComponent(url)}`, { headers: root.fl.headers || {} });
        result = await res.json();
      } catch {
        const host = new URL(url).hostname.replace(/^www\./, '');
        result = { url, title: '', images: [], price: null, currency: null, site: host, blocked: true, offline: true };
      }
      await finish(id, result);
    }

    // Show details read somewhere else (a browser extension, a bookmark), without fetching
    function show(result) {
      input.value = result.url || '';
      return finish(begin(result.url || ''), { ...result });
    }

    let typing = 0;
    input.addEventListener('paste', () => setTimeout(() => load(input.value), 0));
    input.addEventListener('input', () => {
      clearTimeout(typing);
      typing = setTimeout(() => load(input.value), 700);
    });
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') { event.preventDefault(); clearTimeout(typing); load(input.value); }
      if (event.key === 'Escape') clear();
    });

    function clear() {
      request++;
      lastUrl = '';
      data = null;
      input.value = '';
      root.classList.remove('is-open', 'is-ready', 'is-loading');
      card.inert = true;
    }

    root.fl = {
      headers: null,
      load: (url) => { input.value = url; return load(url); },
      show,
      clear,
      addImage,
      get open() { return root.classList.contains('is-ready'); },
      get data() {
        if (!data) return null;
        const money = currency ? { price: parseMoney(price.value).price, currency: currency.fl.value } : parseMoney(price.value, data.currency);
        return { ...data, images: images.slice(), title: title.value.trim(), price: money.price, currency: money.currency, image: images[pick] || null };
      },
    };
  }

  // Collection: items shown as a grid or a list. Sorting, filtering and switching views all glide.
  // `root.fl.arrange(elements)` shows exactly those elements in that order; `root.fl.view('grid' | 'list')`.
  function setupCollection(root) {
    const box = root.querySelector('.fl-collection-items');
    const liquid = liquidLayer(box);
    const quick = () => reducedMotion.matches;
    const ease = 'cubic-bezier(0.2, 1.15, 0.4, 1)';
    let hovered = null;

    const hoverOn = (item) => {
      if (item === hovered) return;
      const first = !hovered;
      hovered = item;
      box.classList.toggle('is-hovering', Boolean(item));
      if (!item) return;
      if (first) liquid.set(rectOf(item));
      else liquid.glide(rectOf(item), 300);
    };
    box.addEventListener('pointerover', (e) => hoverOn(e.target.closest('.fl-collection-item')));
    box.addEventListener('pointerleave', () => hoverOn(null));
    new ResizeObserver(() => hovered && liquid.set(rectOf(hovered))).observe(box);

    const current = () => [...box.children].filter((el) => el.classList.contains('fl-collection-item') && !el.classList.contains('is-leaving'));

    // Measure, change the DOM, then play each item from where it was
    function move(mutate, { stagger = 0, fade = 0 } = {}) {
      const before = new Map(current().map((el) => [el, el.getBoundingClientRect()]));
      const host = box.getBoundingClientRect();
      const leaving = mutate() || [];
      leaving.forEach((el) => {
        const r = before.get(el);
        if (!r || quick()) { el.remove(); return; }
        el.classList.add('is-leaving');
        Object.assign(el.style, { position: 'absolute', left: `${r.left - host.left}px`, top: `${r.top - host.top}px`, width: `${r.width}px`, height: `${r.height}px`, margin: 0 });
        el.animate([{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.85 }], { duration: 260, easing: 'ease-in' })
          .finished.then(() => { if (el.classList.contains('is-leaving')) { el.remove(); settle(el); } }, () => {});
      });
      if (quick()) return;
      let fresh = 0;
      current().forEach((el, i) => {
        const was = before.get(el);
        const now = el.getBoundingClientRect();
        const delay = Math.min(i, 24) * stagger;
        if (!was) {
          el.animate([{ opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1 }], { duration: 480, delay: Math.min(fresh++, 12) * 35, easing: ease, fill: 'backwards' });
          return;
        }
        const dx = was.left - now.left;
        const dy = was.top - now.top;
        if (!dx && !dy && !fade) return;
        el.animate([{ translate: `${dx}px ${dy}px`, opacity: fade ? 1 - fade : 1 }, { translate: '0 0', opacity: 1 }], { duration: 520, delay, easing: ease, fill: 'backwards' });
      });
      if (hovered) hoverOn(null);
    }

    // Undo a leave that is still playing
    function settle(el) {
      el.getAnimations().forEach((a) => a.cancel());
      el.classList.remove('is-leaving');
      ['position', 'left', 'top', 'width', 'height', 'margin'].forEach((k) => el.style.removeProperty(k));
    }

    function arrange(list) {
      const keep = new Set(list);
      list.forEach((el) => el.classList.contains('is-leaving') && settle(el));
      move(() => {
        const leaving = current().filter((el) => !keep.has(el));
        list.forEach((el) => box.append(el));
        root.classList.toggle('is-empty', list.length === 0);
        return leaving;
      });
    }

    function view(name) {
      if (root.dataset.view === name) return;
      move(() => { root.dataset.view = name; }, { stagger: 12, fade: 0.6 });
      emit(root, 'view', { view: name });
    }

    root.dataset.view ||= 'grid';
    root.classList.toggle('is-empty', current().length === 0);
    root.fl = { arrange, view, get items() { return current(); } };
  }

  // Side nav: scrolls on its own, a drop pours to the section you're reading
  function setupSidenav(nav) {
    const list = nav.querySelector('.fl-sidenav-list');
    if (!list) return;
    const scroller = element('div', 'fl-sidenav-scroll');
    list.before(scroller);
    scroller.append(list);
    const links = [...list.querySelectorAll('a[href^="#"]')];
    const targets = links.map((a) => document.getElementById(decodeURIComponent(a.hash.slice(1))));
    const liquid = liquidLayer(list);
    let current = null;
    let locked = 0;

    // Keep the active link in view inside the nav
    function reveal(link, smooth) {
      const horizontal = scroller.scrollWidth > scroller.clientWidth + 1;
      const margin = 40;
      const pos = horizontal ? link.offsetLeft : link.offsetTop;
      const size = horizontal ? link.offsetWidth : link.offsetHeight;
      const view = horizontal ? scroller.clientWidth : scroller.clientHeight;
      const at = horizontal ? scroller.scrollLeft : scroller.scrollTop;
      let to = at;
      if (pos - margin < at) to = pos - margin;
      else if (pos + size + margin > at + view) to = pos + size + margin - view;
      if (to === at) return;
      scroller.scrollTo({ [horizontal ? 'left' : 'top']: to, behavior: smooth && !reducedMotion.matches ? 'smooth' : 'auto' });
    }

    function choose(link, { quiet = false, instant = false } = {}) {
      if (!link || link === current) return;
      current?.removeAttribute('aria-current');
      link.setAttribute('aria-current', 'location');
      if (instant || !current) liquid.set(rectOf(link));
      else liquid.pour(rectOf(link), { intensity: 0.8 });
      current = link;
      reveal(link, !instant);
      if (!quiet) emit(nav, 'change', { link, id: link.hash.slice(1) });
    }

    // The section whose top has passed a line a third of the way down wins
    function spy() {
      if (locked) return;
      const line = viewHeight() * 0.33;
      let pick = links[0];
      targets.forEach((t, i) => { if (t && t.getBoundingClientRect().top <= line) pick = links[i]; });
      if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) pick = links[links.length - 1];
      choose(pick);
    }

    let frame = 0;
    addEventListener('scroll', () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; spy(); }); }, { passive: true });

    // A click picks its link right away, and the spy waits until the page stops scrolling
    const unlock = () => { clearTimeout(locked); locked = 0; };
    addEventListener('scrollend', () => { if (locked) { unlock(); spy(); } });
    links.forEach((link) => link.addEventListener('click', () => {
      choose(link);
      clearTimeout(locked);
      locked = setTimeout(() => { locked = 0; spy(); }, 1200);
    }));

    // Soft fades at the ends while there is more to scroll
    function edges() {
      const horizontal = scroller.scrollWidth > scroller.clientWidth + 1;
      const start = horizontal ? scroller.scrollLeft : scroller.scrollTop;
      const room = horizontal ? scroller.scrollWidth - scroller.clientWidth : scroller.scrollHeight - scroller.clientHeight;
      scroller.classList.toggle('is-start', start > 2);
      scroller.classList.toggle('is-end', start < room - 2);
    }
    scroller.addEventListener('scroll', edges, { passive: true });

    new ResizeObserver(() => { if (current) liquid.set(rectOf(current)); edges(); }).observe(list);
    const fromHash = links.find((a) => a.hash === location.hash);
    if (fromHash) choose(fromHash, { quiet: true, instant: true });
    else spy();
    edges();

    nav.fl = {
      get value() { return current?.hash.slice(1); },
      set: (id) => choose(links.find((a) => a.hash === `#${id}`), { quiet: true }),
    };
  }

  // Text field: the focus fill pours in from where you click
  function setupField(field) {
    const input = field.querySelector(':scope > .fl-input');
    if (!input) return;
    input.addEventListener('pointerdown', (event) => {
      const r = input.getBoundingClientRect();
      input.style.setProperty('--fl-pour-x', `${event.clientX - r.left}px`);
    });
    input.addEventListener('blur', () => input.style.removeProperty('--fl-pour-x'));
  }

  const setups = [
    ['.fl-sidenav', setupSidenav],
    ['.fl-field', setupField],
    ['.fl-unfurl', setupUnfurl],
    ['.fl-collection', setupCollection],
    ['.fl-switch', setupSwitch],
    ['.fl-check', setupCheck],
    ['.fl-radio-group', setupRadioGroup],
    ['.fl-tabs', setupTabs],
    ['.fl-dropdown', setupDropdown],
    ['.fl-slider', setupSlider],
    ['.fl-button', setupButton],
    ['.fl-progress', setupProgress],
    ['.fl-chip', setupChip],
    ['[data-fl-tooltip]', setupTooltip],
    ['[data-fl-modal]', setupModalTrigger],
    ['.fl-modal', setupModal],
    ['.fl-sortable', setupSortable],
    ['.fl-dropzones', setupDropzones],
    ['.fl-sheet', setupSheet],
    ['[data-fl-sheet]', setupSheetTrigger],
    ['.fl-float', setupFloat],
    ['.fl-swipe', setupSwipe],
    ['.fl-range', setupRange],
    ['.fl-scrub', setupScrub],
    ['.fl-color', setupColor],
    ['.fl-anchor', setupAnchor],
    ['.fl-dial', setupDial],
    ['.fl-box', setupBox],
    ['.fl-section', setupSection],
    ['.fl-tree', setupTree],
    ['.fl-tools', setupTools],
    ['.fl-menu', setupMenu],
    ['.fl-dock', setupDock],
    ['.fl-toolbar', setupToolbar],
    ['.fl-gallery', setupGallery],
  ];

  function init(root = document) {
    Liquid.addFilters();
    setups.forEach(([selector, setup]) => {
      root.querySelectorAll(selector).forEach((el) => {
        if (once(el, `fl${selector.replace(/[^a-z]/gi, '')}`)) setup(el);
      });
    });
  }

  window.Fluidity = { init, jelly, splash: splashDrops, parseMoney, formatMoney, readImage, toast, openModal, closeModal, openSheet, closeSheet, setLoading, setProgress, bump, openMenu, closeMenu, layoutDocks, dockInsets: insets };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => init());
  else init();
})();
