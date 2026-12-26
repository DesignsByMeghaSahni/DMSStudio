const FORM_DELIVERY_URL = 'https://formsubmit.co/ajax/dmsstudiomohali@gmail.com';
const FIELD_LIMITS = {
  'Name': 120,
  'Phone / WhatsApp': 20,
  'City / Area': 120,
  'Email': 200,
  'Approx size (sq ft)': 20,
  'Property type': 100,
  'Possession': 100,
  'Family members': 300,
  'Budget': 100,
  'What they need': 150,
  'Move-in target': 20,
  'Budget notes': 1000,
  'Styles (up to 3)': 300,
  'Colours loved': 400,
  'Gold accents': 100,
  'Rooms to design': 500,
  'Homes / interiors loved': 1500,
  'Colours / materials disliked': 1000,
  'Definitely want / don’t want': 1500,
  'Lifestyle': 400,
  'Submitted at (IST)': 100,
  'Page': 300,
};
const REQUIRED = ['Name', 'Phone / WhatsApp', 'City / Area', 'Budget', 'What they need'];

function reply(success, status) {
  return Response.json({ success }, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function onRequestPost({ request }) {
  const origin = new URL(request.url).origin;
  if (request.headers.get('Origin') !== origin) return reply(false, 403);

  const input = await request.json().catch(() => null);
  if (!input || input._honey) return reply(false, 400);

  const brief = {};
  for (const [field, limit] of Object.entries(FIELD_LIMITS)) {
    const value = input[field] ?? '';
    if (typeof value !== 'string' || value.length > limit) return reply(false, 400);
    if (REQUIRED.includes(field) && !value.trim()) return reply(false, 400);
    brief[field] = value.trim();
  }
  if (brief['Phone / WhatsApp'].replace(/\D/g, '').length < 10) return reply(false, 400);
  if (brief.Email && brief.Email !== '—' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(brief.Email)) {
    return reply(false, 400);
  }

  try {
    const response = await fetch(FORM_DELIVERY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        ...brief,
        _subject: 'New Client Design Brief — DMS Studio',
        _template: 'table',
      }),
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
