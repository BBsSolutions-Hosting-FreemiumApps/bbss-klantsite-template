// Haalt beoordeling en (max. 5) recente reviews op via de Google Places API (New)
// en schrijft ze naar content/google-reviews.json. De build leest dat bestand;
// zo blijft de site statisch en staat de API-sleutel nooit in de browser.
//
// Gebruik: GOOGLE_PLACES_API_KEY=... GOOGLE_PLACE_ID=... npm run reviews:google
// Toon Google-reviews alleen met bronvermelding (dat doet het template al)
// en ververs ze regelmatig; zie de Google Maps Platform-voorwaarden.

import { writeFile } from 'node:fs/promises';
import { loadEnvFile } from 'node:process';

for (const file of ['.dev.vars', '.env']) {
  try { loadEnvFile(file); break; } catch (error) { if (error.code !== 'ENOENT') throw error; }
}

const key = process.env.GOOGLE_PLACES_API_KEY;
const placeId = process.env.GOOGLE_PLACE_ID;
const minRating = Number(process.env.GOOGLE_REVIEWS_MIN_RATING || 4);
if (!key || !placeId) {
  console.error('Zet GOOGLE_PLACES_API_KEY en GOOGLE_PLACE_ID (in .env of de omgeving).');
  process.exit(1);
}

const response = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}?languageCode=nl`, {
  headers: {
    'X-Goog-Api-Key': key,
    'X-Goog-FieldMask': 'rating,userRatingCount,googleMapsUri,reviews',
  },
});
if (!response.ok) {
  console.error(`Google Places API gaf ${response.status}: ${await response.text()}`);
  process.exit(1);
}
const place = await response.json();
const data = {
  fetchedAt: new Date().toISOString(),
  rating: place.rating ?? null,
  count: place.userRatingCount ?? 0,
  url: place.googleMapsUri ?? '',
  reviews: (place.reviews ?? [])
    .filter((r) => (r.rating ?? 0) >= minRating && (r.text?.text || r.originalText?.text))
    .map((r) => ({
      name: r.authorAttribution?.displayName ?? 'Google-gebruiker',
      rating: r.rating,
      text: r.text?.text || r.originalText?.text,
      date: (r.publishTime ?? '').slice(0, 10),
    })),
};
await writeFile('content/google-reviews.json', `${JSON.stringify(data, null, 2)}\n`);
console.log(`content/google-reviews.json bijgewerkt: ${data.rating} uit ${data.count} beoordelingen, ${data.reviews.length} reviews.`);
