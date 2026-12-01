const MAX_DISTANCE_KM = 50;
const MAX_NEAR_MISS_DAYS = 90;
const MS_PER_DAY = 86400000;

function toRad(deg) {
  return (deg * Math.PI) / 180;
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function parseUtcDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function compareTimelines(personA, personB) {
  const crossings = [];

  for (const a of personA.places) {
    const startA = parseUtcDate(a.start_date);
    const endA = parseUtcDate(a.end_date);

    for (const b of personB.places) {
      const distanceKm = haversineKm(a.lat, a.lon, b.lat, b.lon);
      if (distanceKm > MAX_DISTANCE_KM) continue;

      const startB = parseUtcDate(b.start_date);
      const endB = parseUtcDate(b.end_date);

      let daysOverlapped = 0;
      let gapDays = 0;
      let sortTimestamp = 0;

      if (startA <= endB && startB <= endA) {
        const overlapStart = Math.max(startA, startB);
        const overlapEnd = Math.min(endA, endB);
        daysOverlapped = Math.round((overlapEnd - overlapStart) / MS_PER_DAY) + 1;
        gapDays = 0;
        sortTimestamp = overlapStart;
      } else if (endA < startB) {
        gapDays = Math.round((startB - endA) / MS_PER_DAY);
        sortTimestamp = endA;
      } else {
        gapDays = Math.round((startA - endB) / MS_PER_DAY);
        sortTimestamp = endB;
      }

      if (gapDays > MAX_NEAR_MISS_DAYS) continue;

      const score = Math.round(
        50 * (1 - distanceKm / 50) + 50 * (1 - gapDays / 90)
      );

      crossings.push({
        placeA: a,
        placeB: b,
        distanceKm: Number(distanceKm.toFixed(2)),
        daysOverlapped,
        gapDays,
        score,
        date: new Date(sortTimestamp).toISOString().slice(0, 10),
        midpoint: {
          lat: (a.lat + b.lat) / 2,
          lon: (a.lon + b.lon) / 2
        }
      });
    }
  }

  crossings.sort((x, y) => x.date.localeCompare(y.date));

  const fateScore = crossings.length
    ? Math.max(...crossings.map((c) => c.score))
    : 0;

  return {
    personA,
    personB,
    fateScore,
    crossings
  };
}

module.exports = { compareTimelines };
