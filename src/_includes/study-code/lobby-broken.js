// This runs on the server, once, when four players have been found.
// env.players are their ids. env.now() is the time in ms, env.later(fn, ms) waits.
// env.send(id, message), env.start(ids), env.requeue(id) puts a player back in
// the queue, and env.release(id) gives their seat to someone else.
// Messages: { type: 'found', endsAt } offers the match, { type: 'started' } means
// it is on, { type: 'off' } that it fell through, { type: 'released' } seat gone.
function createMatch(env) {
  const accepted = [];
  for (const id of env.players) env.send(id, { type: 'found', seconds: 10 });
  env.later(() => env.start(accepted), 10000);
  return {
    accept(id) {
      accepted.push(id);
    },
    decline(id) {},
    drop(id) {
      env.release(id);
    },
    back(id) {},
  };
}
