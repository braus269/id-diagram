import { calculate } from './calc.js';

const form = document.getElementById('form');
const error = document.getElementById('error');
const digits = { partialPressure: 3, fullPressure: 3, density: 3 };
const inputs = ['temperature', 'humidity', 'humidityRatio', 'enthalpy'];
const results = [...inputs, 'partialPressure', 'fullPressure', 'dewPoint', 'wetBulb', 'density'];
const read = (name) => parseFloat(form.elements[name].value.replace(',', '.'));

function update() {
  const known = form.elements.mode.value.split('-');
  for (const name of inputs) form.elements[name].readOnly = !known.includes(name);
  error.textContent = '';
  let state = {};
  try {
    state = calculate(form.elements.mode.value, Object.fromEntries(known.map((name) => [name, read(name)])), read('pressure'));
  } catch (problem) {
    if (!(problem instanceof RangeError)) throw problem;
    error.textContent = problem.message;
  }
  for (const name of results) {
    if (known.includes(name)) continue;
    const value = state[name];
    form.elements[name].value = Number.isFinite(value) ? value.toFixed(digits[name] ?? 2).replace('.', ',') : '';
  }
}

form.addEventListener('input', update);
form.addEventListener('submit', (event) => event.preventDefault());
update();
