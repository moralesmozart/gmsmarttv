/** Turns what a person types, such as "101-110, Suite Mar", into room names. */
export function roomList(text: string, max = 200): string[] {
  const out: string[] = [];
  for (const part of text.split(/[,;\n]/).map(x => x.trim()).filter(Boolean)) {
    const m = /^(.*?)(\d+)\s*(?:-|–|to)\s*(\d+)$/.exec(part), a = Number(m?.[2]), b = Number(m?.[3]);
    if (m && b >= a && b - a < max) for (let i = a; i <= b; i++) out.push((m[1] + String(i).padStart(m[2].length, '0')).slice(0, 18)); else out.push(part.slice(0, 18));
  }
  return [...new Set(out)].slice(0, max).map(x => /^\d/.test(x) && x.length < 12 ? 'Room ' + x : x);
}
