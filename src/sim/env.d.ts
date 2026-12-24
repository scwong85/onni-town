// The one Vite feature the sim uses (R0): bundling every region's JSON with `import.meta.glob` (Vitest has it too).
interface ImportMeta {
  glob<T = unknown>(pattern: string, options: { eager: true; import?: string; query?: string }): Record<string, T>;
  glob<T = unknown>(pattern: string): Record<string, () => Promise<T>>;
}
