const INTRO = 'Your caches are safe to measure';
const MORE = ' — this command only reads.';
export const HALF = 'du -sh ~/Lib';
export const COMMAND = 'du -sh ~/Library/Caches';
const AFTER = 'If the number is large, quit an app before you delete its folder.';

const start = (fixes) => ({ decode: false, fence: false, follow: false, cut: false, stop: false, ...fixes, got: 0, up: false, stopped: false, dropped: false, wrong: [], log: [] });

const say = (s, text, kind = 'info') => s.log.push({ text, kind });
const fail = (s, key, text) => {
  if (!s.wrong.includes(key)) s.wrong.push(key);
  say(s, text, 'bad');
};

export const view = (s) => {
  const blocks = [];
  // Without stream decoding, the split character is lost for good.
  if (s.got >= 1) blocks.push({ text: INTRO + (s.decode ? (s.got > 1 ? MORE : '') : s.got > 1 ? ' ��� this command only reads.' : ' �') });
  if (s.got === 2) blocks.push(s.fence ? { code: true, open: true, text: HALF } : { text: `\`\`\`sh ${HALF}` });
  if (s.got === 3) blocks.push({ code: true, text: COMMAND }, { text: AFTER });
  return blocks;
};

export const status = (s) => {
  if (s.stopped && s.stop) return 'Stopped';
  if (s.dropped) return s.cut ? 'This answer stopped early. Try again' : '';
  if (s.got === 3) return 'Finished';
  return s.got ? 'Writing' : '';
};

export const can = (s) => {
  const live = s.got > 0 && s.got < 3 && !s.dropped;
  return {
    ask: s.got === 0,
    part: live && !(s.stopped && s.stop),
    up: live && !s.up && !(s.stopped && s.stop),
    stop: live && !s.stopped,
    drop: live && !(s.stopped && s.stop),
  };
};

const actions = {
  ask(s) {
    s.got = 1;
    say(s, 'They ask how to see what is filling the disk, and the first part arrives');
    if (s.decode) return say(s, 'Half a character is held back until the rest comes', 'ok');
    fail(s, 'split', 'Half a character is drawn as a box');
  },
  part(s) {
    s.got += 1;
    say(s, 'The next part arrives');
    if (s.stopped) fail(s, 'runaway', 'Text keeps arriving after Stop');
    if (s.got === 2) {
      if (s.fence) say(s, 'The open command is already drawn as code', 'ok');
      else fail(s, 'raw', 'The command shows as backticks and plain text');
    }
    if (s.up) {
      if (s.follow) return say(s, 'Their place holds while the answer grows below', 'ok');
      s.up = false;
      fail(s, 'yank', 'The view jumps to the newest line while they read');
    }
  },
  up(s) {
    s.up = true;
    say(s, 'They scroll up to read the start again');
  },
  stop(s) {
    s.stopped = true;
    say(s, 'They press Stop');
    if (s.stop) say(s, 'The request is cancelled, and the text stays', 'ok');
  },
  drop(s) {
    s.dropped = true;
    say(s, 'The connection drops before the last event');
    if (s.cut) return say(s, 'It says the answer stopped early', 'ok');
    fail(s, 'cut', 'Half an answer looks like the whole one');
  },
};

export function apply(state, action) {
  const [verb, arg] = action.split(':');
  if (verb === 'reset') return start();
  const fixes = { decode: state.decode, fence: state.fence, follow: state.follow, cut: state.cut, stop: state.stop };
  if (verb === 'restart') return start(fixes);
  const s = { ...state, wrong: [...state.wrong], log: [...state.log] };
  // The boxes are chosen before asking.
  if (arg && verb in fixes) s[verb] = s.got ? s[verb] : arg === 'on';
  else if (can(s)[verb]) actions[verb](s);
  return s;
}

export const run = (list) => list.reduce(apply, start());

export const summary = (s) => ({ got: s.got, status: status(s), wrong: s.wrong });
