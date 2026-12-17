const MINUTE = 60_000;

export const startInterview = (now) => ({ used: 0, since: now, done: false });
export const usedTime = (interview, now) => interview.used + (interview.since === null ? 0 : now - interview.since);
export const timeLeft = (interview, minutes, now) => Math.max(0, minutes * MINUTE - usedTime(interview, now));
export const pause = (interview, now) => ({ ...interview, used: usedTime(interview, now), since: null });
export const resume = (interview, now) => ({ ...interview, since: interview.since ?? now });

// The clock hands out stages evenly, for someone who hasn't finished the one before.
export const stageByClock = (interview, minutes, stages, now) =>
  Math.min(stages, 1 + Math.floor(usedTime(interview, now) / ((minutes * MINUTE) / stages)));

export function crossed(before, after) {
  return [10, 1, 0].find((m) => before > m * MINUTE && after <= m * MINUTE) ?? null;
}

export const clockFace = (ms) => {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};
