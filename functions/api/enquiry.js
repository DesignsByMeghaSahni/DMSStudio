const FORM_DELIVERY_URL = 'https://formsubmit.co/ajax/dmsstudiomohali@gmail.com';
const FIELD_LIMITS = { name: 150, email: 254, phone: 60, location: 200, service: 100, message: 5000 };

function reply(success, status) {
  return Response.json({ success }, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function onRequestPost({ request }) {
  const origin = new URL(request.url).origin;
  if (request.headers.get('Origin') !== origin) return reply(false, 403);

  const input = await request.json().catch(() => null);
  if (!input || input._honey) return reply(false, 400);
  const enquiry = {};
  for (const [field, limit] of Object.entries(FIELD_LIMITS)) {
    const value = input[field] ?? '';
    if (typeof value !== 'string' || value.length > limit || (field !== 'phone' && !value.trim())) {
      return reply(false, 400);
    }
    enquiry[field] = value.trim();
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(enquiry.email)) return reply(false, 400);

  try {
    const response = await fetch(FORM_DELIVERY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ ...enquiry, _subject: 'New website enquiry — DMS Studio', _template: 'table' }),
      signal: AbortSignal.timeout(45000),
    });
    const result = await response.json();
    return response.ok && (result.success === true || result.success === 'true')
      ? reply(true, 200)
      : reply(false, 502);
  } catch {
    return reply(false, 502);
  }
}
