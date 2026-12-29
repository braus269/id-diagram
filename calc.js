// Расчёт параметров влажного воздуха. Давления в кПа, влагосодержание в г/кг, энтальпия в кДж/кг сухого воздуха.

export const T_MIN = -60;
export const T_MAX = 83;

/** Давление насыщенного водяного пара. Формула действует от -60 до 83 °C. */
export function saturationPressure(t) {
  return t <= 0
    ? Math.exp((18.74 * t - 115.72) / (233.77 + 0.881 * t))
    : Math.exp((16.57 * t - 115.72) / (233.77 + 0.997 * t));
}

export const humidityRatio = (pv, pb) => (621.98 * pv) / (pb - pv);
export const vaporPressure = (d, pb) => (d * pb) / (621.98 + d);
export const enthalpy = (t, d) => 1.006 * t + (2501 + 1.805 * t) * (d / 1000);

/** Ищет t, при котором возрастающая функция f(t) равна target. */
function solve(f, target) {
  let low = T_MIN;
  let high = T_MAX;
  if (f(low) > target || f(high) < target) return NaN;
  for (let i = 0; i < 60; i++) {
    const middle = (low + high) / 2;
    if (f(middle) < target) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

/** Энтальпия насыщенного воздуха; там, где пар кипит, она бесконечна. */
function saturatedEnthalpy(t, phi, pb) {
  const pv = saturationPressure(t) * phi;
  return pv < pb ? enthalpy(t, humidityRatio(pv, pb)) : Infinity;
}

/** Все пары известных величин. Каждая возвращает температуру и влагосодержание. */
export const modes = {
  'temperature-humidity': ({ temperature: t, humidity }, pb) => [t, humidityRatio((saturationPressure(t) * humidity) / 100, pb)],
  'temperature-humidityRatio': ({ temperature: t, humidityRatio: d }) => [t, d],
  'temperature-enthalpy': ({ temperature: t, enthalpy: i }) => [t, ((i - 1.006 * t) / (2501 + 1.805 * t)) * 1000],
  'humidity-enthalpy': ({ humidity, enthalpy: i }, pb) => {
    const t = solve((x) => saturatedEnthalpy(x, humidity / 100, pb), i);
    return [t, humidityRatio((saturationPressure(t) * humidity) / 100, pb)];
  },
  'humidityRatio-enthalpy': ({ humidityRatio: d, enthalpy: i }) => [(i - 2.501 * d) / (1.006 + 0.001805 * d), d],
  'humidity-humidityRatio': ({ humidity, humidityRatio: d }, pb) => [solve(saturationPressure, (vaporPressure(d, pb) / humidity) * 100), d],
};

/** Считает состояние воздуха по двум величинам. Ошибка в данных: RangeError с понятным текстом. */
export function calculate(mode, input, pb = 101.325) {
  if (!(pb > 0) || !mode.split('-').every((name) => Number.isFinite(input[name]))) {
    throw new RangeError('Введите давление и обе известные величины числами.');
  }
  if (mode.split('-').includes('humidity') && !(input.humidity > 0 && input.humidity <= 100)) {
    throw new RangeError('Относительная влажность должна быть больше 0 и не больше 100 %.');
  }
  const [t, d] = modes[mode](input, pb);
  if (!(t >= T_MIN && t <= T_MAX)) throw new RangeError(`Температура должна быть от ${T_MIN} до ${T_MAX} °C.`);
  const pn = saturationPressure(t);
  const pv = vaporPressure(d, pb);
  if (!(d >= 0) || pn >= pb) throw new RangeError('Такого состояния воздуха не бывает: проверьте величины.');
  const phi = (pv / pn) * 100;
  if (phi > 100.01) throw new RangeError('При этой температуре воздух не удержит столько влаги: получается туман.');
  const i = enthalpy(t, d);
  const kelvin = t + 273.15;
  return {
    temperature: t,
    humidity: Math.min(phi, 100),
    humidityRatio: d,
    enthalpy: i,
    partialPressure: pv,
    fullPressure: pn,
    dewPoint: pv > 0 ? solve(saturationPressure, pv) : NaN,
    // Мокрый термометр: насыщенный воздух с той же энтальпией.
    wetBulb: solve((x) => saturatedEnthalpy(x, 1, pb), i),
    density: ((pb - pv) * 1000) / (287.05 * kelvin) + (pv * 1000) / (461.5 * kelvin),
  };
}
