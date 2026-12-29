import assert from 'node:assert/strict';
import test from 'node:test';
import { calculate, modes, saturationPressure } from './calc.js';

const near = (a, b, tolerance) => assert.ok(Math.abs(a - b) <= tolerance, `${a} ≠ ${b}`);

test('20 °C и 50 %: значения из таблиц влажного воздуха', () => {
  const s = calculate('temperature-humidity', { temperature: 20, humidity: 50 });
  near(s.humidityRatio, 7.26, 0.05);
  near(s.enthalpy, 38.6, 0.2);
  near(s.dewPoint, 9.3, 0.1);
  near(s.wetBulb, 13.8, 0.2);
  near(s.density, 1.199, 0.002);
});

test('насыщенный воздух: точка росы и мокрый термометр равны температуре', () => {
  for (const t of [-40, -5, 0.5, 20, 60]) {
    const s = calculate('temperature-humidity', { temperature: t, humidity: 100 });
    near(s.dewPoint, t, 0.01);
    near(s.wetBulb, t, 0.01);
  }
});

test('все шесть вариантов дают одно и то же состояние', () => {
  for (const [temperature, humidity] of [[-20, 80], [5, 30], [25, 60], [55, 40]]) {
    const s = calculate('temperature-humidity', { temperature, humidity }, 99);
    for (const mode of Object.keys(modes)) {
      const again = calculate(mode, s, 99);
      for (const key of Object.keys(s)) near(again[key], s[key], 0.001);
    }
  }
});

test('невозможные данные отклоняются', () => {
  assert.throws(() => calculate('temperature-humidity', { temperature: 20, humidity: 120 }), RangeError);
  assert.throws(() => calculate('temperature-humidityRatio', { temperature: 0, humidityRatio: 30 }), /туман/);
  assert.throws(() => calculate('temperature-humidity', { temperature: 200, humidity: 10 }), RangeError);
  assert.throws(() => calculate('temperature-humidity', { temperature: NaN, humidity: 10 }), RangeError);
});

test('давление насыщения растёт без скачка у нуля', () => near(saturationPressure(-1e-6), saturationPressure(1e-6), 1e-4));
