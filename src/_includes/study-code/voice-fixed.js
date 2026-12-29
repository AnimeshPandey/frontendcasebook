// createInterrupter(env) handles events from a voice session.
// env.play(item, chunk) queues audio, env.stop() silences and empties the queue,
// env.playing() is the item being heard or null, env.played(item) is how many
// ms of it have been heard, env.send(event) sends to the server, and
// env.later(fn, ms) runs fn after ms. onDone means an item is fully generated.
// Automatic interruption is off, so stopping the answer is up to this code.
function createInterrupter(env) {
  const cut = new Set();
  let generating = null;
  let speech = 0;

  function interrupt() {
    const item = env.playing() ?? generating;
    if (!item || cut.has(item)) return;
    cut.add(item);
    if (generating === item) env.send({ type: 'response.cancel' });
    const heard = Math.floor(env.played(item));
    env.stop();
    env.send({ type: 'conversation.item.truncate', item_id: item, content_index: 0, audio_end_ms: heard });
    generating = null;
  }

  return {
    onAudio(item, chunk) {
      if (cut.has(item)) return;
      generating = item;
      env.play(item, chunk);
    },
    onDone(item) {
      if (generating === item) generating = null;
    },
    onSpeechStart() {
      const mine = ++speech;
      env.later(() => {
        if (mine === speech) interrupt();
      }, 300);
    },
    onSpeechStop() {
      speech += 1;
    },
  };
}
