// Single source of "now". Dev mode can time-travel by shifting the offset.
import { dayKey } from './core/dates.js';

let offsetMs = Number(localStorage.getItem('mc.timeOffset') || 0);

export const now = () => Date.now() + offsetMs;
export const today = () => dayKey(new Date(now()));
export const getOffsetDays = () => Math.round(offsetMs / 864e5);
export function setOffsetDays(days) {
  offsetMs = days * 864e5;
  localStorage.setItem('mc.timeOffset', String(offsetMs));
}
