---
title: "Voice agents"
description: "Turn taking, interruption and the choice between one speech model and a chain of three stages, with a small model of how a pause becomes two turns."
order: 30
checked: 2026-12-28
sources:
  - name: "OpenAI: voice agents"
    url: https://developers.openai.com/api/docs/guides/voice-agents
  - name: "OpenAI: voice activity detection"
    url: https://developers.openai.com/api/docs/guides/realtime-vad
  - name: "OpenAI: realtime conversations"
    url: https://developers.openai.com/api/docs/guides/realtime-conversations
  - name: "OpenAI: realtime with WebRTC"
    url: https://developers.openai.com/api/docs/guides/realtime-webrtc
  - name: "MDN: WebRTC connectivity"
    url: https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API/Connectivity
related:
  - ai/latency-and-cost
  - ai/streaming-through-your-server
  - ai/human-approval
  - backend/websockets-and-sse
---

## In brief

A voice agent listens, decides when the caller has finished, answers aloud and stops when it is talked over. Text chat hides all four, because a person presses send. In voice your system has to guess.

## How it works

- **Designs.** This guide compares two. One model takes speech in and gives speech out. A chained pipeline turns speech to text, runs your agent, then turns text to speech, and lets you inspect the text between the stages. Some providers also offer a live voice model that hands the work to a separate backend.
- **Turn detection.** Voice activity detection decides when a turn ends. One kind waits for a stretch of silence. Another also judges from the words whether the person has finished.
- **Interruption.** When the caller starts speaking, stop the reply.
- **What was heard.** The history should hold the words that were played, not all the words that were generated.
- **Transport.** A browser can connect over WebRTC. Your server either relays the session setup or issues a short lived key, so that your standard API key never reaches the page.

Save this as `turns.mjs`.

```js
// When has the caller finished speaking? One frame is 100 ms: true is voice.
const voice = (ms) => Array(ms / 100).fill(true);
const quiet = (ms) => Array(ms / 100).fill(false);
// "A table, please" ... a moment of thought ... "for two."
const call = [...voice(1000), ...quiet(600), ...voice(500), ...quiet(1500)];

function turnEnds(frames, silenceMs) {
  const ends = [];
  let talking = false;
  let silentFor = 0;
  frames.forEach((heard, i) => {
    if (heard) {
      talking = true;
      silentFor = 0;
      return;
    }
    silentFor += 100;
    if (talking && silentFor === silenceMs) {
      ends.push((i + 1) * 100);
      talking = false;
    }
  });
  return ends;
}

for (const silenceMs of [300, 500, 800]) {
  const ends = turnEnds(call, silenceMs);
  console.log(`${silenceMs} ms: ${ends.length} turn(s), first reply can start at ${ends[0] / 1000} s`);
}

// The caller interrupts 1.2 s into the reply. Keep only what was played.
const reply = [['We', 0], ['have', 300], ['tables', 600], ['at', 1000], ['seven', 1300], ['and', 1700], ['nine.', 2000]];
const played = (stoppedAt) => reply.filter(([, at]) => at < stoppedAt).map(([word]) => word).join(' ');
console.log(`history after the interruption: "${played(1200)}"`);
```

It prints:

```text
300 ms: 2 turn(s), first reply can start at 1.3 s
500 ms: 2 turn(s), first reply can start at 1.5 s
800 ms: 1 turn(s), first reply can start at 2.9 s
history after the interruption: "We have tables at"
```

The setting that keeps this caller in one turn also makes them wait longest for the answer. The last line is what the history should keep after an interruption.

## Where it breaks in production

- **A pause read as the end.** The caller stops to think and the agent talks over them.
- **A long wait after every sentence.** Raising the silence setting avoids that and makes each reply later.
- **The model remembers what nobody heard.** After an interruption it may rely on a sentence that was never played. With WebSocket your client stops playback and truncates the history. With WebRTC the server does it. The audio is cut by time, so do not expect the exact words that were heard, as the small sample here assumes.
- **Noise.** A television or a second voice starts a turn. Tune the threshold on recordings from where the product is used.
- **Acting on a misheard word.** Read back names, numbers and dates, and ask for approval before anything that is hard to undo.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| One speech model | Fewer stages between caller and reply | Less to inspect before it speaks |
| Chained pipeline | Text you can check, parts you can swap | Delay adds up across stages |
| Short silence setting | Quick replies | Cuts people off |
| Long silence setting | Lets people think | Feels slow |

## Interview questions

### How does a voice agent know you have finished? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** It guesses from voice activity, usually a stretch of silence, sometimes also from whether the words sound complete.

**Follow-ups**

- What happens if you pause to find a card?

**Red flags**

- Saying the model simply knows.

</details>

### The agent keeps cutting callers off. What do you change? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Lengthen the silence setting or use detection that reads the words, measure on real recordings, and watch how much delay it adds. Callers reading numbers may need a different setting.

**Follow-ups**

- Only some callers are cut off.

**Red flags**

- Raising it to several seconds for everyone.

</details>

### Design a voice agent that books tables by phone. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Telephony into the session, turn detection tuned for a noisy room, tools for availability and booking, read back before booking, handover to a person, a recording and transcript policy, and tests from recorded calls.

**Follow-ups**

- The booking system is slow.

**Red flags**

- No way to reach a person.

</details>

### How do you measure whether it is good? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Task completion, wrong actions, how often turns are cut or left hanging, time from end of speech to first sound, handover rate, and review of sampled calls, split by language and line quality.

**Follow-ups**

- The average delay looks fine.

**Red flags**

- A score of word accuracy alone.

</details>

## Practise

**Exercise.** In `turns.mjs`, shorten the pause in the call from 600 to 400 milliseconds. Predict the number of turns at a silence setting of 500.

**Expected result.** One turn, and the first reply can start at 2.4 seconds. The pause is now shorter than the setting, so it no longer ends the turn.
