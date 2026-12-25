(() => {
  const { cfg } = window.__casebookFrame;
  const FRAME = cfg.watch ? 4 : 16;
  const EPOCH = 1.8e12;
  const realFrame = window.requestAnimationFrame.bind(window);
  const realLater = window.setTimeout.bind(window);
  const lane = new MessageChannel();
  const waiting = [];
  lane.port1.onmessage = () => waiting.shift()();
  const turn = () => new Promise((done) => { waiting.push(done); lane.port2.postMessage(0); });

  let now = 0;
  let hidden = false;
  let ids = 0;
  const timers = new Map();
  const frames = new Map();
  const moving = new Map();

  const later = (fn, ms, args, every) => {
    const wait = Math.max(1, Number(ms) || 0);
    timers.set(++ids, { at: now + wait, every: every ? wait : 0, run: () => typeof fn === 'function' && fn(...args) });
    return ids;
  };
  window.setTimeout = (fn, ms, ...args) => later(fn, ms, args, false);
  window.setInterval = (fn, ms, ...args) => later(fn, ms, args, true);
  window.clearTimeout = window.clearInterval = (id) => { timers.delete(id); };
  window.requestAnimationFrame = (fn) => { frames.set(++ids, fn); return ids; };
  window.cancelAnimationFrame = (id) => { frames.delete(id); };
  performance.now = () => now;
  const RealDate = Date;
  window.Date = class Date extends RealDate {
    constructor(...args) { if (args.length) super(...args); else super(EPOCH + now); }
    static now() { return EPOCH + now; }
  };

  // Native finish events wait for a real frame, which a hidden frame may never get, so they are sent from here.
  const hush = (e) => { if (e.isTrusted) e.stopImmediatePropagation(); };
  for (const type of ['animationend', 'transitionend']) addEventListener(type, hush, true);
  const hushed = new WeakSet();
  const own = (animation) => {
    if (!hushed.has(animation)) {
      hushed.add(animation);
      animation.addEventListener('finish', hush);
    }
    return animation;
  };
  const { pause, finish } = Animation.prototype;
  const { animate } = Element.prototype;
  // Held at once: a browser may let a hidden frame's own timeline jump a whole second.
  const hold = (animation, at) => {
    pause.call(own(animation));
    animation.currentTime = at;
    moving.set(animation, now);
  };
  Element.prototype.animate = function (...args) {
    const animation = animate.apply(this, args);
    if (animation.timeline === document.timeline) hold(animation, 0);
    return animation;
  };
  Animation.prototype.pause = function () { moving.delete(this); pause.call(this); };

  const collect = () => {
    for (const animation of document.getAnimations()) {
      if (animation.playState !== 'running' || animation.effect?.target?.hasAttribute('data-casebook-paw')) continue;
      hold(animation, animation.currentTime ?? 0);
    }
  };

  const ended = (animation) => {
    moving.delete(animation);
    finish.call(animation);
    animation.dispatchEvent(new AnimationPlaybackEvent('finish', { currentTime: animation.currentTime, timelineTime: now }));
    const { target, pseudoElement } = animation.effect ?? {};
    const common = { bubbles: true, pseudoElement: pseudoElement ?? '' };
    if (animation instanceof CSSTransition) target.dispatchEvent(new TransitionEvent('transitionend', { ...common, propertyName: animation.transitionProperty }));
    else if (animation instanceof CSSAnimation) target.dispatchEvent(new AnimationEvent('animationend', { ...common, animationName: animation.animationName }));
  };

  const moveAnimations = () => {
    for (const [animation, seen] of [...moving]) {
      if (animation.playState === 'idle' || !animation.effect) { moving.delete(animation); continue; }
      const at = animation.currentTime + (now - seen) * animation.playbackRate;
      const { endTime } = animation.effect.getComputedTiming();
      if (animation.playbackRate > 0 ? at >= endTime : at <= 0) ended(animation);
      else {
        animation.currentTime = at;
        moving.set(animation, now);
      }
    }
  };

  const report = (fn) => { try { fn(); } catch (e) { reportError(e); } };
  const nextStop = () => {
    let next = Infinity;
    for (const { at } of timers.values()) next = Math.min(next, at);
    if ((frames.size && !hidden) || moving.size) next = Math.min(next, (Math.floor(now / FRAME) + 1) * FRAME);
    return next;
  };

  async function tick(ms) {
    const end = now + ms;
    while (nextStop() <= end) {
      now = nextStop();
      const due = [...timers].filter(([, t]) => t.at <= now).sort((a, b) => a[1].at - b[1].at || a[0] - b[0]);
      for (const [id, timer] of due) {
        if (!timers.has(id)) continue;
        if (timer.every) timer.at = now + timer.every;
        else timers.delete(id);
        report(timer.run);
        collect();
      }
      if (now % FRAME === 0) {
        moveAnimations();
        // A hidden page gets no animation frames, as in a browser.
        if (!hidden) {
          const batch = [...frames.values()];
          frames.clear();
          for (const fn of batch) report(() => fn(now));
        }
      }
      await settle();
    }
    now = end;
    await settle();
  }

  async function settle() {
    await turn();
    collect();
  }

  // Half speed while something moves, quicker through the waits in between.
  async function watch(ms) {
    const end = now + ms;
    let last = await new Promise(realFrame);
    while (now < end) {
      const at = await new Promise(realFrame);
      const speed = moving.size || frames.size ? 0.5 : 6;
      const step = Math.min(end - now, (at - last) * speed, Math.max(1, nextStop() - now + (moving.size ? 16 : 0)));
      if (step > 0) await tick(step);
      last = at;
    }
  }

  window.__casebookClock = {
    tick: (ms) => (cfg.watch && cfg.until === undefined ? watch(ms) : tick(ms)),
    settle,
    // ResizeObserver reports only in a real frame, which a hidden frame may not get.
    paint: () => new Promise((done) => { realFrame(done); realLater(done, 250); }).then(settle),
    now: () => now,
    moving: () => [...moving.keys()].map((a) => a.effect?.target).filter(Boolean),
    count: () => {
      const intervals = [...timers.values()].filter((t) => t.every).length;
      return { frames: frames.size, intervals, timeouts: timers.size - intervals };
    },
    hide: (on) => { hidden = on; },
  };
})();
