const key = 'original-works-approval';
let request;
let saved = {};
let storageError = false;

export function getReview() {
  request ??= fetch('review-data.json?v=2', { cache: 'no-cache' }).then((response) => {
    if (!response.ok) throw new Error('作品审核资料未载入。');
    return response.json();
  });
  return request;
}

export function decisions() {
  if (!storageError) {
    try {
      const data = JSON.parse(localStorage.getItem(key) ?? '{}');
      if (data && typeof data === 'object' && !Array.isArray(data)) saved = data;
    } catch { storageError = true; }
  }
  return saved;
}

export function setDecision(id, value) {
  saved = { ...decisions() };
  if (value) saved[id] = value;
  else delete saved[id];
  try { localStorage.setItem(key, JSON.stringify(saved)); } catch { storageError = true; }
}

export async function visibility() {
  const { catalogDecisions = {} } = await getReview();
  const overrides = decisions();
  return ({ id }) => (overrides[id] ?? catalogDecisions[id]) === 'yes';
}
