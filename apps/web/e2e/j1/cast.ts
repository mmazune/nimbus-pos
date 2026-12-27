/**
 * People the J1 cases add, drawn from the fictional cast's names (no real person), so a screenshot
 * shows a name and not a fixture string. Each run's venue is fresh; a first name is used once per
 * spec file, so a row can be found by its first name and initial ("Grace N."), and the email carries
 * three digits as well.
 */
const FIRST = ["Grace", "Ruth", "Esther", "Joan", "Sarah", "Doreen", "Harriet", "Brenda", "Agnes", "Lydia", "Patience", "Irene"];
const LAST = ["Nakato", "Achieng", "Namuli", "Atim", "Kirabo", "Nalwoga", "Akello", "Babirye", "Kemigisha", "Auma", "Nabirye", "Apio"];
const used = new Set<string>();

export function castPerson(): { first: string; last: string; email: string; digits: string } {
  const left = FIRST.filter((f) => !used.has(f));
  const first = (left.length ? left : FIRST)[Math.floor(Math.random() * (left.length || FIRST.length))];
  used.add(first);
  const last = LAST[Math.floor(Math.random() * LAST.length)];
  const digits = String(Math.floor(Math.random() * 900) + 100);
  return { first, last, email: `${first}.${last}${digits}@tapas-downtown.test`.toLowerCase(), digits };
}
