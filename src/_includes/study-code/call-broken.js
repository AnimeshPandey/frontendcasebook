// createCall(env) runs the mic and screen buttons of a call. start(mic, screen)
// gets two tracks, toggleMute() is the mic button, changeMic(track) switches to a
// new device and stopShare() is your stop button. env.show({ mic, share }) draws
// the buttons: mic is 'on', 'muted', 'blocked' or 'gone', share is true or false.
function createCall(env) {
  let muted = false;
  let mic = null;
  let screen = null;
  const paint = () => env.show({ mic: muted ? 'muted' : 'on', share: !!screen });
  return {
    start(micTrack, screenTrack) {
      mic = micTrack;
      screen = screenTrack;
      paint();
    },
    toggleMute() {
      muted = !muted;
      mic.enabled = !muted;
      paint();
    },
    changeMic(track) {
      mic = track;
    },
    stopShare() {
      screen = null;
      paint();
    },
  };
}
