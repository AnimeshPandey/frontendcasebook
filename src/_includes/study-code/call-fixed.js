function createCall(env) {
  let muted = false;
  let mic = null;
  let screen = null;

  // Read the tracks each time instead of remembering what was tapped.
  function paint() {
    let state = muted ? 'muted' : mic.muted ? 'blocked' : 'on';
    if (mic.readyState === 'ended') state = 'gone';
    env.show({ mic: state, share: screen.readyState === 'live' });
  }

  // The browser can mute a track; permission or devices end it.
  function watch(track) {
    for (const type of ['mute', 'unmute', 'ended']) track.addEventListener(type, paint);
  }

  function use(track) {
    mic = track;
    mic.enabled = !muted;
    watch(mic);
    paint();
  }

  return {
    start(micTrack, screenTrack) {
      screen = screenTrack;
      watch(screen);
      use(micTrack);
    },
    toggleMute() {
      muted = !muted;
      mic.enabled = !muted;
      paint();
    },
    changeMic(track) {
      mic.stop();
      use(track);
    },
    stopShare() {
      // stop() fires no ended event, so redraw by hand.
      screen.stop();
      paint();
    },
  };
}
