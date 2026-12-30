function createRemote(env) {
  let state;
  let playing = false;

  return {
    receive(next) {
      state = next;
      playing = next.playing;
    },
    press() {
      env.send({ type: 'toggle' });
      playing = !playing;
    },
    view() {
      return { label: playing ? 'playing' : 'paused', position: state ? state.position : 0 };
    },
  };
}
