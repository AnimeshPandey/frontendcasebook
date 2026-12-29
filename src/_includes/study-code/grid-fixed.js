// chooseLayers({ link, cost, people }) returns { id: 'off' | 'low' | 'mid' | 'high' }.
// link is what the connection carries, in kbps. cost.low, cost.mid, cost.high
// and cost.voice are what each takes. cost.voice is all the voices together.
// people is [{ id, speaking, visible, tile }]. visible means its tile is on
// screen, and tile is the sharpest layer that tile can show.
function chooseLayers({ link, cost, people }) {
  const layers = ['off', 'low', 'mid', 'high'];
  const price = (layer) => (layer === 'off' ? 0 : cost[layer]);
  const chosen = Object.fromEntries(people.map((person) => [person.id, 'off']));
  let left = link - cost.voice;

  function raise(person) {
    const next = layers[layers.indexOf(chosen[person.id]) + 1];
    if (!next || layers.indexOf(next) > layers.indexOf(person.tile)) return;
    const extra = price(next) - price(chosen[person.id]);
    if (extra > left) return;
    left -= extra;
    chosen[person.id] = next;
  }

  const seen = people.filter((person) => person.visible).sort((a, b) => b.speaking - a.speaking);
  seen.forEach(raise);
  for (const person of seen) {
    raise(person);
    raise(person);
  }
  return chosen;
}
