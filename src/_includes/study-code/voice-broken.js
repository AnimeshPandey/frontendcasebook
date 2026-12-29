// createInterrupter(env) handles events from a voice session.
// env.play(item, chunk) queues audio, env.stop() silences and empties the queue,
// env.playing() is the item being heard or null, env.played(item) is how many
// ms of it have been heard, env.send(event) sends to the server, and
// env.later(fn, ms) runs fn after ms. onDone means an item is fully generated.
// Automatic interruption is off, so stopping the answer is up to this code.
function createInterrupter(env) {
  return {
    onAudio(item, chunk) {
      env.play(item, chunk);
    },
    onDone(item) {},
    onSpeechStart() {},
    onSpeechStop() {},
  };
}
