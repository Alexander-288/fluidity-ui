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

    liquid.set(knob());
    control.addEventListener('click', () => {
      control.setAttribute('aria-checked', String(!isChecked(control)));
      liquid.pour(knob());
      control.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }

  function setupCheck(control) {
    control.setAttribute('role', 'checkbox');
    if (!control.hasAttribute('aria-checked')) control.setAttribute('aria-checked', 'false');
    if (!control.querySelector('svg')) control.insertAdjacentHTML('beforeend', ICONS.check);
    const liquid = liquidLayer(control);
    const fill = () => (isChecked(control) ? { x: 3, y: 3, w: 20, h: 20 } : { x: 13, y: 4, w: 0, h: 0 });

    liquid.set(fill());
    control.addEventListener('click', () => {
      control.setAttribute('aria-checked', String(!isChecked(control)));
      liquid.pour(fill());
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

    function choose(tab) {
      if (tab === selected()) return;
      tabs.forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
      syncFocus();
      liquid.pour(rectOf(tab));
      list.dispatchEvent(new CustomEvent('change', { bubbles: true, detail: { tab } }));
    }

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
    addEventListener('resize', () => liquid.set(rectOf(selected())));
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

    function setValue(next) {
      const clamped = Math.round(Math.max(0, Math.min(100, next)));
      if (clamped === value && label.textContent) return;
      value = clamped;
      slider.setAttribute('aria-valuenow', String(value));
      label.textContent = value;
      slider.dispatchEvent(new CustomEvent('input', { bubbles: true, detail: { value } }));
    }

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

  function pointerDrag(el, { onStart, onMove, onEnd, threshold = 4, axis, ignore = 'button, a, input, select, textarea' }) {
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
      label.textContent = values[Math.max(active, 0)];
      range.dataset.low = values[0];
      range.dataset.high = values[1];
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

    addEventListener('resize', () => { setValue(0, values[0]); kick(); });
    setValue(0, values[0]);
    lastX[0] = xOf(values[0]);
    lastX[1] = xOf(values[1]);
    draw();
  }

  const setups = [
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
  ];

  function init(root = document) {
    Liquid.addFilters();
    setups.forEach(([selector, setup]) => {
      root.querySelectorAll(selector).forEach((el) => {
        if (once(el, `fl${selector.replace(/[^a-z]/gi, '')}`)) setup(el);
      });
    });
  }

  window.Fluidity = { init, toast, openModal, closeModal, openSheet, closeSheet, setLoading, setProgress, bump };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => init());
  else init();
})();
