---
title: "Design nearby search"
description: "Find drivers or shops near a person: geohash cells, the neighbour trap, moving objects and what to store where."
order: 18
checked: 2026-12-29
sources:
  - name: "Redis: GEOHASH"
    url: https://redis.io/docs/latest/commands/geohash/
  - name: "Redis: GEOADD"
    url: https://redis.io/docs/latest/commands/geoadd/
  - name: "Redis: GEOSEARCH"
    url: https://redis.io/docs/latest/commands/geosearch/
  - name: "PostGIS: ST_DWithin"
    url: https://postgis.net/docs/ST_DWithin.html
  - name: "H3: documentation"
    url: https://h3geo.org/docs/
related:
  - backend/indexes-and-query-plans
  - backend/sharding-and-partitioning
  - system-design/consistent-hashing
---

## In brief

A nearby search answers "what is within this distance of me, closest first". An ordinary index sorts by one value, and a position has two, so the usual answer is to turn the area into cells and search the cells around the person.

Interviewers use it for ride hailing, delivery and store finders. They want the cell idea, its edge cases, and a different plan for things that move.

## How it works

1. **Cut the map into cells.** A geohash is a short string that names a rectangle. Each extra character makes the rectangle smaller.
2. **Index the cell.** Points that share a prefix are in the same rectangle, so a normal index on the string finds them.
3. **Search the neighbours too.** Two points can be metres apart and on opposite sides of a cell edge, with strings that share nothing.
4. **Filter by real distance.** Cells are a rough net. Compute the distance for what they return, then sort.

The sample puts a rider just west of the Greenwich meridian.

Save this as `nearby.mjs`.

```js
const BASE32 = '0123456789bcdefghjkmnpqrstuvwxyz';
const LENGTH = 5;

function geohash(lat, lon, length) {
  const range = { lat: [-90, 90], lon: [-180, 180] };
  let out = '';
  let bits = 0;
  for (let i = 0; out.length < length; i++) {
    const axis = i % 2 === 0 ? 'lon' : 'lat';
    const middle = (range[axis][0] + range[axis][1]) / 2;
    const high = (axis === 'lon' ? lon : lat) >= middle;
    range[axis][high ? 0 : 1] = middle;
    bits = bits * 2 + (high ? 1 : 0);
    if (i % 5 === 4) {
      out += BASE32[bits];
      bits = 0;
    }
  }
  return out;
}

function metres(a, b) {
  const rad = (d) => (d * Math.PI) / 180;
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

/** The cell that holds a point and the eight around it. */
function nineCells({ lat, lon }, length) {
  const width = 360 / 2 ** Math.ceil((length * 5) / 2);
  const height = 180 / 2 ** Math.floor((length * 5) / 2);
  const cells = new Set();
  for (const dy of [-1, 0, 1]) for (const dx of [-1, 0, 1]) cells.add(geohash(lat + dy * height, lon + dx * width, length));
  return cells;
}

const rider = { lat: 51.5, lon: -0.0001 };
const drivers = [
  { name: 'Ana', lat: 51.5, lon: 0.0001 },
  { name: 'Ben', lat: 51.5, lon: -0.009 },
  { name: 'Caz', lat: 51.52, lon: -0.0001 },
];

const show = (list) => list.map((d) => `${d.name} ${Math.round(metres(rider, d))} m`).join(', ');
const inCells = (cells) => drivers.filter((d) => cells.has(geohash(d.lat, d.lon, LENGTH)));

console.log('rider cell:', geohash(rider.lat, rider.lon, LENGTH));
for (const d of drivers) console.log(`${d.name} cell:`, geohash(d.lat, d.lon, LENGTH));
console.log('same cell only:', show(inCells(new Set([geohash(rider.lat, rider.lon, LENGTH)]))));
const near = inCells(nineCells(rider, LENGTH)).filter((d) => metres(rider, d) <= 1000);
console.log('nine cells, then distance:', show(near));
```

It prints:

```text
rider cell: gcpuz
Ana cell: u10hb
Ben cell: gcpuz
Caz cell: gcpvp
same cell only: Ben 616 m
nine cells, then distance: Ana 14 m, Ben 616 m
```

Ana is 14 m away and has a cell string that does not even share its first letter with the rider cell. Searching one cell returns Ben, more than forty times further off.

## Where it breaks in production

- **The edge of a cell.** Matching only the person's own cell misses the closest result, and it happens to everyone who stands near a line.
- **The wrong cell size.** Cells smaller than the search radius miss results even with neighbours. Cells much larger return thousands to filter.
- **Dense and empty areas.** A city centre cell holds far more than a rural one. Choose the size per area, or split full cells.
- **Positions that change every few seconds.** Writing each one to a durable index is expensive. Keep the latest position in memory and store history separately. A Redis geo set has no expiry for each member, so record when each driver was last seen and remove the silent ones with `ZREM`.
- **The poles and the date line.** Cell widths shrink towards the poles, and longitude jumps at 180. A library that handles this is safer than your own.

## Trade-offs

| Store | Good for | Cost |
|---|---|---|
| Database with a spatial index, such as PostGIS | Shops and places that rarely move; real queries with other filters | Heavy under constant position updates |
| In memory geo index, such as Redis | Moving objects, positions that change often | Memory, and you rebuild it after a loss |
| Your own cells as keys | Full control of sizing and sharding | Every edge case is yours |

H3 uses hexagons, whose neighbours are all about the same distance from the centre, which helps when you group by area. Geohash rectangles are simpler and sort as strings.

## Interview questions

### Why not index latitude and longitude as two columns? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A composite B tree narrows well on the first column and then scans every row in that band. The database still looks at a strip around the whole planet. A spatial index or a cell key groups points that are close in both directions.

**Follow-ups**

- What does a spatial index do differently?
- When would two columns be good enough?

**Red flags**

- Says the composite index is fine at any size.
- Computes the distance to every row.

</details>

### A rider sees no driver although one is across the street. Why might that be? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The two fall in different cells. I search the neighbouring cells as well and filter by distance. I also check the age of the driver position, since a stale one can put them elsewhere.

**Follow-ups**

- How many cells do you search for a radius larger than a cell?
- How do you choose the cell size?

**Red flags**

- Makes the cells huge and stops there.
- Assumes a shared prefix means closeness in both directions.

</details>

### Design matching for drivers who report their position every few seconds. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Positions go to an in memory index partitioned by region, with a last seen time for each driver so a job can remove silent ones. Matching reads the cells around the rider, filters by distance and then ranks by arrival time, which needs the road network, not a straight line. Trip history goes to durable storage through a queue. I plan the hot region, a stadium emptying, and what happens when an index node restarts.

**Follow-ups**

- How do you partition so that one city does not overload one node?
- Two riders are matched to one driver. What stops it?

**Red flags**

- Writes every position to the main database and queries it.
- Ranks by straight line distance and calls it done.

</details>

## Practise

**Exercise.** In the sample, change `LENGTH` from 5 to 7. Say which drivers each search finds before you run it.

**Expected result.** One cell finds nobody, and nine cells find only Ana, at 14 m. A cell of seven characters is about 95 m by 150 m here, so nine of them no longer reach Ben at 616 m. The cell size has to suit the radius.
