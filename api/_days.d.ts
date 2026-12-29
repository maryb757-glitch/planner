export function publicHoliday(date: string): boolean;
export function dayKind(date: string, holidays?: { from: string; to: string }[]): 'vacances' | 'repos' | 'ecole';
export function wakeTime(date: string, holidays?: { from: string; to: string }[]): string;
export function due(now: Date, holidays?: { from: string; to: string }[]): boolean;
