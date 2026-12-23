import { createContext, useContext } from 'react';
import { r1 } from '../engine';

export type Units = 'mm' | 'in';
export const UnitsCtx = createContext<Units>('mm');
export const useUnits = () => useContext(UnitsCtx);

/** Lengths are stored in millimetres. Inches are a display choice only. */
export const fmt = (mm: number, u: Units = 'mm'): string => (u === 'mm' ? String(r1(mm)) : String(Math.round((mm / 25.4) * 1000) / 1000));
export const unitName = (u: Units) => (u === 'mm' ? 'mm' : 'in');
