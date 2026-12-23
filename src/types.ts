import { readFileSync } from 'node:fs';

const load = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
export const ruleset = load('../config/ruleset.json');
export const themes: { axes: Record<string, [string, string]> } = load('../rules/themes.json');
export const rules: { bazi: { ruleId: string; group: string; when: 'dominant' | 'missing'; theme: string; pole: 1 | -1 }[] } = load('../rules/rules.json');
