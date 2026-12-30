function createRemote(env) {
  let state;
  let wanted;
  let pressed;

  return {
    receive(next) {
      if (state && next.v <= state.v) return;
      state = next;
      if (wanted === state.playing) wanted = undefined;
    },
    press() {
      if (!state) return;
      wanted ??= !state.playing;
      pressed = env.now();
      env.send({ type: wanted ? 'play' : 'pause' });
    },
    view() {
      if (!state) return { label: 'waiting', position: 0 };
      const since = state.playing ? (env.now() - state.at) / 1000 : 0;
      let label = state.playing ? 'playing' : 'paused';
      if (wanted !== undefined) label = env.now() - pressed >= 5000 ? 'unreachable' : wanted ? 'starting' : 'pausing';
      return { label, position: Math.floor(state.position + since) };
    },
  };
}
