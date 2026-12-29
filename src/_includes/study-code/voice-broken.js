// createInterrupter(env) handles events from a voice session over a WebSocket,
// so your code plays the audio. env.play(item, chunk) queues it, env.stop()
// silences and empties the queue, env.playing() is the item being heard or
// null, env.played(item) is how many ms of it have been heard, env.send(event)
// sends to the server, and env.later(fn, ms) runs fn after ms. onDone means an
// item is fully generated. onSpeechStart and onSpeechStop come from a loudness
// detector on the phone, and the server is set not to interrupt by itself.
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
