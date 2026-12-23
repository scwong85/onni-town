import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { checkText } from '../src/sim/storycheck';
import type { StoryContent } from '../src/sim/story';

const tool = join(__dirname, '..', 'tools', 'story.py');
const dir = mkdtempSync(join(tmpdir(), 'onni-story-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const HEAD = `story: Test
courier: ronja
cast aino = aino_baker
fact a: Something.
day one quiet: Day one
ending end: The end
  > That was it.
`;
let n = 0;
/** Compile a story of the given lines: its JSON, or what the compiler said. */
function compile(text: string): { story?: StoryContent; said: string } {
  const src = join(dir, `s${++n}`), out = join(dir, `o${n}`);
  mkdirSync(join(src, 't'), { recursive: true });
  writeFileSync(join(src, 't', 'x.txt'), HEAD + text);
  const r = spawnSync('python3', [tool, '--src', src, '--out', out], { encoding: 'utf8' });
  return r.status === 0 ? { story: JSON.parse(readFileSync(join(out, 't.json'), 'utf8')) as StoryContent, said: '' } : { said: r.stderr.trim() };
}

it('the compiled stories are up to date (python3 tools/story.py)', () => {
  expect(() => execFileSync('python3', [tool, '--check'], { encoding: 'utf8', stdio: 'pipe' })).not.toThrow();
});

describe('the writing format', () => {
  it('turns lines, replies, labels and jumps into a conversation', () => {
    const { story, said } = compile(`scene s with aino
  if: not fact a or trust aino at least 1, trust aino under 3
  time: morning, evening
  aino: Hello.
  = again
  * [if fact a] Tell me more.
    aino: No.
    -> again
  * Bye.
  ! fact a
  [if trust aino 2] -> end
  > They wave.
`);
    expect(said).toBe('');
    const s = story!.scenes[0]!;
    expect(s).toMatchObject({ npc: 'aino_baker', at: 'talk', when: { time: ['morning', 'evening'] }, src: 't/x.txt:8' });
    expect(s.if).toEqual({ k: 'all', of: [{ k: 'any', of: [{ k: 'not', c: { k: 'fact', id: 'a' } }, { k: 'trust', id: 'aino_baker', min: 1 }] }, { k: 'trust', id: 'aino_baker', max: 2 }] });
    expect(s.body[0]).toEqual({ steps: [{ who: 'aino_baker', text: 'Hello.' }], next: 1 });
    expect(s.body[1]!.ask!.map((r) => r.text)).toEqual(['Tell me more.', 'Bye.']);
    expect(s.body[s.body[1]!.ask![0]!.to]!.steps).toEqual([{ who: 'aino_baker', text: 'No.' }, { go: 1 }]);
    expect(s.body[2]!.steps).toEqual([{ do: { k: 'fact', id: 'a' } }, { if: { k: 'trust', id: 'aino_baker', min: 2 }, go: -1 }, { who: '', text: 'They wave.' }]);
    expect(checkText(story!)).toEqual([]);
  });

  const scene = (body: string) => `scene s with aino\n${body}\n`;
  it.each([
    ['an unknown name', scene('  anio: Hi.'), 9, 'nobody in the cast is called `anio` (did you mean `aino`?)'],
    ['an unknown fact', scene('  aino: Hi.\n  ! fact b'), 10, 'there is no fact called `b`'],
    ['a condition that makes no sense', scene('  [if maybe] aino: Hi.'), 9, "can't read the condition `maybe`"],
    ['a jump to nowhere', scene('  aino: Hi.\n  -> there'), 10, 'no label `= there`'],
    ['words after a jump', scene('  -> end\n  aino: Hi.'), 10, 'can never be reached'],
    ['a line that is too long', scene(`  aino: ${'so '.repeat(80)}`), 9, 'letters long'],
    ['uneven indents', scene('  aino: Hi.\n    aino: Ho.'), 10, 'indented differently'],
    ['an empty scene', 'scene s with aino\n', 8, 'nothing is said here'],
    ['a name used twice', 'fact a: Again.\n', 8, 'already a fact called `a` (t/x.txt:4)'],
    ['an unknown kind of day', 'day two party: Fun\n', 8, 'is not a kind of day'],
    ['a letter with a choice missing', 'letter l: L\n  from: aino\n  to: aino\n  on open:\n    > Words.\n', 8, 'the letter needs `on deliver:`'],
    ['a big choice nobody makes', scene('  if: chose who aino\n  aino: Hi.'), 9, 'no reply makes the big choice `who`'],
    ['a line nobody knows', 'secne s with aino\n', 8, "I don't know what"],
  ])('says where the mistake is: %s', (_, text, line, words) => {
    const { said } = compile(text);
    expect(said).toContain(`t/x.txt:${line}: `);
    expect(said).toContain(words);
  });

  it('lists every mistake, not only the first', () => {
    expect(compile('fact a: Again.\nscene s with bob\n  aino: Hi.\n').said.split('\n')).toHaveLength(2);
  });
});
