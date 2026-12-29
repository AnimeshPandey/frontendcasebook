// chooseLayers({ link, cost, people }) returns { id: 'off' | 'low' | 'mid' | 'high' }.
// link is what the connection carries, in kbps. cost.low, cost.mid, cost.high
// and cost.voice are what each takes. cost.voice is all the voices together.
// people is [{ id, speaking, visible, tile }]. visible means its tile is on
// screen, and tile is the sharpest layer that tile can show.
function chooseLayers({ people }) {
  return Object.fromEntries(people.map((person) => [person.id, 'high']));
}
