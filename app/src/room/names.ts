/** Split a name into rows for the stage: at spaces, then every 5 letters (10 for Latin). */
export function nameRows(name: string): string[] {
  const rows: string[] = [];
  for (const part of name.trim().split(/[\s　]+/)) {
    const c = [...part];
    const n = /^[\x21-\x7e]+$/.test(part) ? 10 : 5;
    const size = Math.ceil(c.length / Math.ceil(c.length / n)); // even rows: 6 letters become 3 + 3, not 5 + 1
    for (let i = 0; i < c.length; i += size) rows.push(c.slice(i, i + size).join(''));
  }
  return rows;
}
