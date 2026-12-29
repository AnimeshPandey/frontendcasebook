export const load = (code) => new Function(`${code}\nreturn createCall;`)();

// A stand-in for a MediaStreamTrack: stop() is silent, as in a browser.
class Track extends EventTarget {
  constructor(muted = false) {
    super();
    this.enabled = true;
    this.muted = muted;
    this.readyState = 'live';
  }

  stop() {
    this.readyState = 'ended';
  }

  fire(type) {
    if (type === 'ended') this.readyState = 'ended';
    else this.muted = type === 'mute';
    const event = new Event(type);
    this.dispatchEvent(event);
    this[`on${type}`]?.(event);
  }
}

function world(create) {
  const w = { view: {}, mic: new Track(), screen: new Track() };
  w.call = create({
    show: (view) => {
      w.view = { ...view };
    },
  });
  w.call.start(w.mic, w.screen);
  return w;
}

const check = (name, body) => ({
  name,
  async passes(create) {
    try {
      return !!body(world(create));
    } catch {
      return false;
    }
  },
});

export const checks = [
  check('Mute holds on this microphone and the next', (w) => {
    w.call.toggleMute();
    if (w.mic.enabled || w.view.mic !== 'muted') return false;
    const second = new Track();
    w.call.changeMic(second);
    if (second.enabled || w.view.mic !== 'muted') return false;
    w.call.toggleMute();
    if (!second.enabled || w.view.mic !== 'on') return false;
    const third = new Track();
    w.call.changeMic(third);
    return third.enabled && w.view.mic === 'on';
  }),
  check('The old microphone is let go', (w) => {
    const second = new Track();
    w.call.changeMic(second);
    w.call.changeMic(new Track());
    return w.mic.readyState === 'ended' && second.readyState === 'ended';
  }),
  check('A mic the browser mutes is not shown as on', (w) => {
    if (w.view.mic !== 'on') return false;
    w.mic.fire('mute');
    if (w.view.mic !== 'blocked') return false;
    w.call.toggleMute();
    if (w.view.mic !== 'muted') return false;
    w.call.toggleMute();
    if (w.view.mic !== 'blocked') return false;
    w.mic.fire('unmute');
    if (w.view.mic !== 'on') return false;
    const next = new Track(true);
    w.call.changeMic(next);
    if (w.view.mic !== 'blocked') return false;
    next.fire('unmute');
    return w.view.mic === 'on';
  }),
  check('A mic that is taken away is shown as gone', (w) => {
    w.mic.fire('ended');
    if (w.view.mic !== 'gone') return false;
    w.call.toggleMute();
    if (w.view.mic !== 'gone') return false;
    const next = new Track();
    w.call.changeMic(next);
    if (w.view.mic !== 'muted') return false;
    next.fire('ended');
    return w.view.mic === 'gone';
  }),
  check('Stopping the share in the browser turns the share button off', (w) => {
    if (w.view.share !== true) return false;
    w.screen.fire('ended');
    if (w.view.share !== false) return false;
    w.call.toggleMute();
    return w.view.share === false;
  }),
  check('Your own stop button lets the screen go', (w) => {
    w.call.stopShare();
    return w.screen.readyState === 'ended' && w.view.share === false;
  }),
];
