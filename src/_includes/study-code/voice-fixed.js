// createInterrupter(env) handles events from a voice session over a WebSocket,
// so your code plays the audio. env.play(item, chunk) queues it, env.stop()
// silences and empties the queue, env.playing() is the item being heard or
// null, env.played(item) is how many ms of it have been heard, env.send(event)
// sends to the server, and env.later(fn, ms) runs fn after ms. onDone means an
// item is fully generated. onSpeechStart and onSpeechStop come from a loudness
// detector on the phone, and the server is set not to interrupt by itself.
function createInterrupter(env) {
  const cut = new Set();
  const queued = [];
  let generating = null;
  let speech = 0;

  function truncate(item, ms) {
    cut.add(item);
    env.send({ type: 'conversation.item.truncate', item_id: item, content_index: 0, audio_end_ms: ms });
  }

  function interrupt() {
    const current = env.playing() ?? generating;
    if (!current) return;
    const waiting = queued.slice(queued.indexOf(current) + 1);
    if (generating) env.send({ type: 'response.cancel' });
    const heard = Math.floor(env.played(current));
    env.stop();
    truncate(current, heard);
    for (const item of waiting) truncate(item, 0);
    queued.length = 0;
    generating = null;
  }

  return {
    onAudio(item, chunk) {
      if (cut.has(item)) return;
      if (!queued.includes(item)) queued.push(item);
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
