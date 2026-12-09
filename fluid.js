const dock = document.querySelector('.dock');
const grip = dock.querySelector('.grip');
const dropHint = document.querySelector('.drop-hint');
const gooBody = document.querySelector('.goo-body');
const barShadow = document.querySelector('.bar-shadow');
const drops = [...dock.querySelectorAll('.drop')];
const tools = [...dock.querySelectorAll('.tool')];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const BUTTON_SIZE = 40;
const GAP = 4;
const PADDING = 6;
const EDGE_MARGIN = 12;
const DOCK_GAP = 0;
const SNAP_DISTANCE = 80;
const DETACH_DISTANCE = 70;
const STRETCH = 0.4;
const GRIP_OVERHANG = 12;
const STIFFNESS = 420;
const DAMPING = 30;

const lengthFor = (count) => count * BUTTON_SIZE + (count - 1) * GAP + PADDING * 2;
const viewWidth = () => document.documentElement.clientWidth;
const viewHeight = () => document.documentElement.clientHeight;
const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
const isHorizontal = (mode) => mode === 'top' || mode === 'bottom';

function sizeFor(mode) {
  if (mode === 'float') return { width: lengthFor(3), height: lengthFor(3) };
  return isHorizontal(mode)
    ? { width: lengthFor(9), height: lengthFor(1) }
    : { width: lengthFor(1), height: lengthFor(9) };
}

function gridPosition(index, mode) {
  if (mode === 'float') return [index % 3, Math.floor(index / 3)];
  return isHorizontal(mode) ? [index, 0] : [0, index];
}

function positionFor(mode, centerX, centerY) {
  const { width, height } = sizeFor(mode);
  let x = clamp(centerX - width / 2, EDGE_MARGIN, viewWidth() - width - EDGE_MARGIN);
  let y = clamp(centerY - height / 2, EDGE_MARGIN, viewHeight() - height - EDGE_MARGIN);
  if (mode === 'left') x = DOCK_GAP;
  if (mode === 'right') x = viewWidth() - width - DOCK_GAP;
  if (mode === 'top') y = DOCK_GAP;
  if (mode === 'bottom') y = viewHeight() - height - DOCK_GAP;
  return [x, y];
}

function distanceToEdge(edge, x, y) {
  return { left: x, right: viewWidth() - x, top: y, bottom: viewHeight() - y }[edge];
}

function nearestEdge(x, y) {
  const [edge, distance] = ['left', 'right', 'top', 'bottom']
    .map((name) => [name, distanceToEdge(name, x, y)])
    .sort((a, b) => a[1] - b[1])[0];
  return distance < SNAP_DISTANCE ? edge : null;
}

const spring = (value) => ({ value, target: value, velocity: 0 });
const motion = {
  x: spring(0),
  y: spring(0),
  width: spring(0),
  height: spring(0),
  grabX: spring(0),
  grabY: spring(0),
};

function stepSpring(s, seconds) {
  if (reducedMotion.matches) {
    s.value = s.target;
    s.velocity = 0;
    return;
  }
  s.velocity += (STIFFNESS * (s.target - s.value) - DAMPING * s.velocity) * seconds;
  s.value += s.velocity * seconds;
  if (Math.abs(s.target - s.value) < 0.01 && Math.abs(s.velocity) < 0.01) {
    s.value = s.target;
    s.velocity = 0;
  }
}

const isMoving = (s) => s.value !== s.target || s.velocity !== 0;

let mode = 'float';
let drag = null;
let frameId = 0;
let lastTime = 0;

function toolOffset(index, layout) {
  const [column, row] = gridPosition(index, layout);
  return [PADDING + column * (BUTTON_SIZE + GAP), PADDING + row * (BUTTON_SIZE + GAP)];
}

function activeIndex() {
  return tools.findIndex((tool) => tool.classList.contains('active'));
}

function placeActiveBlob() {
  const index = activeIndex();
  const [x, y] = toolOffset(index, mode);
  drops.forEach((drop) => {
    drop.style.transitionDelay = `${index * 12}ms`;
    drop.style.translate = `${x}px ${y}px`;
  });
}

function setMode(newMode) {
  mode = newMode;
  const { width, height } = sizeFor(mode);
  motion.width.target = width;
  motion.height.target = height;
  dock.dataset.mode = mode;
  gooBody.dataset.mode = mode;
  tools.forEach((tool, index) => {
    const [x, y] = toolOffset(index, mode);
    tool.style.translate = `${x}px ${y}px`;
  });
  placeActiveBlob();
}

function animate(time) {
  const seconds = Math.min((time - lastTime) / 1000, 1 / 30);
  lastTime = time;
  [motion.width, motion.height, motion.grabX, motion.grabY].forEach((s) => stepSpring(s, seconds));

  if (drag && mode === 'float') {
    motion.x.value = motion.x.target = drag.pointerX - motion.grabX.value;
    motion.y.value = motion.y.target = drag.pointerY - motion.grabY.value;
    motion.x.velocity = motion.y.velocity = 0;
  } else {
    stepSpring(motion.x, seconds);
    stepSpring(motion.y, seconds);
  }

  for (const element of [dock, gooBody, barShadow]) {
    element.style.width = `${motion.width.value}px`;
    element.style.height = `${motion.height.value}px`;
    element.style.translate = `${motion.x.value}px ${motion.y.value}px`;
  }

  const keepGoing = drag || Object.values(motion).some(isMoving);
  frameId = keepGoing ? requestAnimationFrame(animate) : 0;
}

function startAnimation() {
  if (frameId) return;
  lastTime = performance.now();
  frameId = requestAnimationFrame(animate);
}

function currentCenter() {
  return [
    motion.x.value + motion.width.value / 2,
    motion.y.value + motion.height.value / 2,
  ];
}

function showDropHint(edge) {
  if (!edge) {
    dropHint.classList.remove('show');
    return;
  }
  const { width, height } = sizeFor(edge);
  const [x, y] = positionFor(edge, ...currentCenter());
  dropHint.style.width = `${width}px`;
  dropHint.style.height = `${height}px`;
  dropHint.style.translate = `${x}px ${y}px`;
  dropHint.classList.add('show');
}

function onPointerDown(event) {
  if (event.button !== 0) return;
  grip.setPointerCapture(event.pointerId);

  drag = {
    pointerX: event.clientX,
    pointerY: event.clientY,
    startX: event.clientX,
    startY: event.clientY,
    moved: false,
    snapEdge: null,
    offsetAlongEdge: isHorizontal(mode) ? event.clientX - motion.x.value : event.clientY - motion.y.value,
    startDistance: mode === 'float' ? 0 : distanceToEdge(mode, event.clientX, event.clientY),
  };
  motion.grabX.value = motion.grabX.target = event.clientX - motion.x.value;
  motion.grabY.value = motion.grabY.target = event.clientY - motion.y.value;
  motion.grabX.velocity = motion.grabY.velocity = 0;

  grip.addEventListener('pointermove', onPointerMove);
  grip.addEventListener('pointerup', onPointerUp);
  grip.addEventListener('pointercancel', onPointerUp);
}

function onPointerMove(event) {
  drag.pointerX = event.clientX;
  drag.pointerY = event.clientY;

  if (!drag.moved) {
    if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 4) return;
    drag.moved = true;
    dock.classList.add('dragging');
  }

  if (mode !== 'float') {
    const pull = Math.max(0, distanceToEdge(mode, event.clientX, event.clientY) - drag.startDistance);

    if (pull < DETACH_DISTANCE) {
      const { width, height } = sizeFor(mode);
      const centerX = isHorizontal(mode) ? event.clientX - drag.offsetAlongEdge + width / 2 : 0;
      const centerY = isHorizontal(mode) ? 0 : event.clientY - drag.offsetAlongEdge + height / 2;
      let [x, y] = positionFor(mode, centerX, centerY);
      const stretch = pull * STRETCH;
      if (mode === 'left') x += stretch;
      if (mode === 'right') x -= stretch;
      if (mode === 'top') y += stretch;
      if (mode === 'bottom') y -= stretch;
      motion.x.target = x;
      motion.y.target = y;
      startAnimation();
      return;
    }

    motion.grabX.value = event.clientX - motion.x.value;
    motion.grabY.value = event.clientY - motion.y.value;
    motion.grabX.target = lengthFor(3) / 2;
    motion.grabY.target = 0;
    setMode('float');
  }

  drag.snapEdge = nearestEdge(event.clientX, event.clientY);
  showDropHint(drag.snapEdge);
  startAnimation();
}

function onPointerUp() {
  grip.removeEventListener('pointermove', onPointerMove);
  grip.removeEventListener('pointerup', onPointerUp);
  grip.removeEventListener('pointercancel', onPointerUp);
  dock.classList.remove('dragging');
  dropHint.classList.remove('show');

  const { moved, snapEdge } = drag;
  drag = null;
  if (!moved) return;

  if (mode !== 'float') {
    [motion.x.target, motion.y.target] = positionFor(mode, ...currentCenter());
  } else if (snapEdge) {
    const center = currentCenter();
    setMode(snapEdge);
    [motion.x.target, motion.y.target] = positionFor(snapEdge, ...center);
  } else {
    motion.x.target = clamp(motion.x.value, 0, viewWidth() - motion.width.target);
    motion.y.target = clamp(motion.y.value, GRIP_OVERHANG, viewHeight() - motion.height.target);
  }
  startAnimation();
}

function onResize() {
  const { width, height } = sizeFor(mode);
  if (mode === 'float') {
    motion.x.target = clamp(motion.x.target, 0, viewWidth() - width);
    motion.y.target = clamp(motion.y.target, GRIP_OVERHANG, viewHeight() - height);
  } else {
    [motion.x.target, motion.y.target] = positionFor(mode, motion.x.target + width / 2, motion.y.target + height / 2);
  }
  startAnimation();
}

function snapDrops() {
  drops.forEach((drop) => {
    drop.getAnimations().forEach((animation) => animation.cancel());
    drop.style.transition = 'none';
  });
  placeActiveBlob();
  dock.getBoundingClientRect();
  drops.forEach((drop) => { drop.style.transition = ''; });
}

function pour(from, to) {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const distance = Math.hypot(dx, dy);
  const angle = `${Math.atan2(dy, dx)}rad`;
  const along = (t) => `${from[0] + dx * t}px ${from[1] + dy * t}px`;
  const overshoot = 5 / distance;
  const duration = Math.min(300 + distance * 0.6, 460);

  const frame = (offset, t, stretch, squeeze) =>
    ({ offset, translate: along(t), rotate: angle, scale: `${stretch} ${squeeze}` });

  const [head, neck, tail] = drops;
  const timing = { duration, easing: 'cubic-bezier(0.45, 0, 0.25, 1)' };

  head.animate([
    frame(0, 0, 1, 1),
    frame(0.3, 0.55, 1.3, 0.78),
    frame(0.55, 1 + overshoot, 0.82, 1.16),
    frame(0.75, 1, 1.06, 0.95),
    frame(1, 1, 1, 1),
  ], timing);

  neck.animate([
    frame(0, 0, 1, 1),
    frame(0.25, 0.2, 1, 0.8),
    frame(0.5, 0.55, 0.9, 0.6),
    frame(0.8, 0.95, 0.95, 0.9),
    frame(1, 1, 1, 1),
  ], timing);

  tail.animate([
    frame(0, 0, 1, 1),
    frame(0.3, 0.02, 0.9, 0.9),
    frame(0.55, 0.35, 1.1, 0.6),
    frame(0.85, 0.97, 0.9, 0.9),
    frame(1, 1, 1, 1),
  ], timing);
}

function selectTool(selected) {
  const fromIndex = activeIndex();
  const toIndex = tools.indexOf(selected);
  if (fromIndex === toIndex) return;
  tools.forEach((tool) => tool.classList.toggle('active', tool === selected));
  snapDrops();
  if (reducedMotion.matches) return;
  pour(toolOffset(fromIndex, mode), toolOffset(toIndex, mode));
}
tools.forEach((tool, index) => {
  tool.style.transitionDelay = `${index * 12}ms, 0s, 0s`;
  tool.addEventListener('click', () => selectTool(tool));
});

grip.addEventListener('pointerdown', onPointerDown);
addEventListener('resize', onResize);

setMode('float');
const [startX, startY] = positionFor('float', viewWidth() / 2, viewHeight() / 2);
motion.x.value = motion.x.target = startX;
motion.y.value = motion.y.target = startY;
motion.width.value = motion.width.target;
motion.height.value = motion.height.target;
startAnimation();
