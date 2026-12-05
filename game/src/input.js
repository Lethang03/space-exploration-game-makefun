// input.js — keyboard and mouse, and nothing else.
// One job: turn keys and clicks into the pilot's intent.

export function createInput() {
  return {
    keys: new Set(),
    pressed: new Set(), // keys that went down since the last frame
    click: null, // { x, y } in canvas pixels, consumed by the game
    clickWorld: null, // same click, converted to world units
    mouse: { x: 0, y: 0 },
  };
}

export function attachInput(input, canvas) {
  const keyName = (event) => event.key.toLowerCase();
  window.addEventListener('keydown', (event) => {
    const key = keyName(event);
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
      event.preventDefault();
    }
    if (!event.repeat) input.pressed.add(key);
    input.keys.add(key);
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(keyName(event));
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.pressed.clear();
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = event.clientX - rect.left;
    input.mouse.y = event.clientY - rect.top;
  });
  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.click = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  });
}

export function endFrameInput(input) {
  input.pressed.clear();
  input.click = null;
  input.clickWorld = null;
}

// The thrust direction from WASD / arrows, in screen space.
export function thrustDirection(input) {
  let dx = 0;
  let dy = 0;
  if (input.keys.has('a') || input.keys.has('arrowleft')) dx -= 1;
  if (input.keys.has('d') || input.keys.has('arrowright')) dx += 1;
  if (input.keys.has('w') || input.keys.has('arrowup')) dy -= 1;
  if (input.keys.has('s') || input.keys.has('arrowdown')) dy += 1;
  return { dx, dy };
}

export function wasPressed(input, key) {
  return input.pressed.has(key.toLowerCase());
}

export function isHeld(input, key) {
  return input.keys.has(key.toLowerCase());
}
