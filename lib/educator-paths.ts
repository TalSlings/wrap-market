type EducatorName = { id: string; full_name: string };

function nameSlug(name: string) {
  return name.normalize("NFKD").replace(/\p{Mark}/gu, "").toLowerCase()
    .replace(/[׳״'’"]/g, "").replace(/[^\p{Letter}\p{Number}]+/gu, "-")
    .replace(/^-|-$/g, "");
}

export function withEducatorSlugs<T extends EducatorName>(educators: T[]) {
  const names = educators.map((educator) => nameSlug(educator.full_name));
  const reserved = new Set(["join", "feedback", ...educators.map(({ id }) => id)]);
  const counts = new Map<string, number>();
  for (const name of names) counts.set(name, (counts.get(name) || 0) + 1);

  return educators.map((educator, index) => {
    const name = names[index];
    const slug = !name ? educator.id
      : reserved.has(name) || counts.get(name) !== 1 ? `${name}--${educator.id}`
      : name;
    return { ...educator, slug };
  });
}

export function educatorPath(educator: { id: string; slug?: string }) {
  return `/educators/${educator.slug || educator.id}`;
}

export function findEducatorByPath<T extends { id: string; slug?: string }>(educators: T[], segment: string) {
  let key: string;
  try {
    key = decodeURIComponent(segment).normalize("NFC");
  } catch {
    return undefined;
  }
  return educators.find((educator) => educator.id === key || educator.slug === key);
}
