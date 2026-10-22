/** localStorage finto per i test: nessun accesso al browser. */
export class FakeStorage {
  readonly data = new Map<string, string>();
  failSet: (key: string) => boolean = () => false;
  failGet = false;
  getItem(key: string): string | null {
    if (this.failGet) throw new Error('storage non disponibile');
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    if (this.failSet(key)) throw new Error('quota superata');
    this.data.set(key, value);
  }
}
