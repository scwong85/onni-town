import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SIM = join(__dirname, '..', 'src', 'sim');
const files = readdirSync(SIM).filter((f) => f.endsWith('.ts'));

describe('sim/ stays pure', () => {
  it.each(files)('%s has no render/DOM dependencies', (f) => {
    const src = readFileSync(join(SIM, f), 'utf8');
    expect(src).not.toMatch(/from\s+['"]three/);
    expect(src).not.toMatch(/from\s+['"]\.\.\/(render|ui|input)/);
    expect(src).not.toMatch(/\b(document|window|requestAnimationFrame)\b/);
  });
});
