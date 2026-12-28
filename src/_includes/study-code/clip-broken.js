// load(id, seconds) fetches up to that many seconds of a 15 second clip, keeps
// what it already has, and returns { cancel() }.
// show(id, { saveData }) is called each time a clip comes on screen.
function createFeed(load) {
  return {
    show(id) {
      for (let next = id; next < id + 6; next += 1) load(next, 15);
    },
  };
}
