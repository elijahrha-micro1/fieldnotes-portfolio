export const statuses = ['planned', 'in-progress', 'complete'];
export function safeUrl(value, allowAsset = false) {
  if (typeof value !== 'string' || value.length > 2000) throw new Error('Use a valid URL under 2,000 characters.');
  if (!value.trim()) return '';
  if (allowAsset && /^\/assets\/uploads\/[a-f0-9-]+$/.test(value)) return value;
  let url;
  try { url = new URL(value.trim()); } catch { throw new Error('Enter a complete https:// or http:// URL.'); }
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) throw new Error('Only ordinary http:// or https:// links are supported.');
  return url.href;
}
export function projectInput(body) {
  if (!statuses.includes(body.status)) throw new Error('Choose a valid project status.');
  if (typeof body.published !== 'boolean') throw new Error('Publication must be true or false.');
  for (const [key, limit] of [['summary', 5000], ['notes', 15000]]) {
    if (typeof body[key] !== 'string' || body[key].length > limit) throw new Error(`${key} must be text under ${limit} characters.`);
  }
  const value = { ...body, artifact_url: safeUrl(body.artifact_url, true), repo_url: safeUrl(body.repo_url), evidence_url: safeUrl(body.evidence_url) };
  if (value.published && (value.status !== 'complete' || !value.artifact_url)) throw new Error('Add an artifact and mark the project complete before publishing.');
  return value;
}
