---
title: "WebRTC: what your server still has to do"
description: "Signaling, STUN and TURN, two peers that offer at once, and when a media server belongs in the middle of a call."
order: 55
checked: 2026-12-29
sources:
  - name: "W3C: WebRTC, Real-Time Communication in Browsers"
    url: https://www.w3.org/TR/webrtc/
  - name: "RFC 9429: JavaScript Session Establishment Protocol"
    url: https://www.rfc-editor.org/rfc/rfc9429
  - name: "RFC 8445: Interactive Connectivity Establishment"
    url: https://www.rfc-editor.org/rfc/rfc8445
  - name: "RFC 8656: TURN"
    url: https://www.rfc-editor.org/rfc/rfc8656
  - name: "RFC 8827: WebRTC security architecture"
    url: https://www.rfc-editor.org/rfc/rfc8827
  - name: "RFC 7667: RTP topologies"
    url: https://www.rfc-editor.org/rfc/rfc7667
  - name: "RFC 9605: Secure Frame (SFrame)"
    url: https://www.rfc-editor.org/rfc/rfc9605
  - name: "RFC 9725: WebRTC-HTTP Ingestion Protocol"
    url: https://www.rfc-editor.org/rfc/rfc9725
  - name: "W3C: Media Capture and Streams"
    url: https://www.w3.org/TR/mediacapture-streams/
  - name: "coturn: turnserver options, TURN REST API"
    url: https://github.com/coturn/coturn/blob/master/README.turnserver
  - name: "IETF draft, expired: a REST API for TURN credentials"
    url: https://datatracker.ietf.org/doc/html/draft-uberti-behave-turn-rest-00
related:
  - backend/websockets-and-sse
  - ai/voice-agents
  - system-design/chat-messaging
  - system-design/collaborative-editing
---

## In brief

WebRTC lets two browsers send audio, video and data to each other directly, over encrypted channels. It does not find the other person. Your server carries the messages that set the call up, tells each browser how it looks from outside, and relays the media when no direct path exists.

Interviewers ask about it for calls, live collaboration and voice agents. The strong answer says which parts are yours to build and run.

## How it works

Setting up a connection takes three things:

- **Signaling.** Each side describes what it is willing to receive and how to connect, in a session description written in SDP. One side makes an offer and the other answers. The standard does not say how these travel, so you send them over your own channel, usually a WebSocket.
- **ICE.** Each browser collects candidates, the addresses where it might be reached: its own, the one a STUN server sees from outside, and one on a TURN server that relays. ICE tries the pairs and picks one that works.
- **Encryption.** Media must use encrypted transport (DTLS-SRTP), and unencrypted media is not allowed.

The awkward moment is when both sides make an offer at once, called glare. The W3C specification shows a pattern for it named perfect negotiation: one peer is polite and gives way, the other is impolite and ignores the incoming offer.

Paste this into the console of any page. Both peers live in one tab and `send` stands in for your signaling server. It runs the same call twice, without and with the pattern.

```js
async function meet({ careful }) {
  const log = [];
  const peers = {};
  const send = (to, message) => {
    const wire = JSON.stringify(message); // your signalling server carries this
    setTimeout(() => peers[to].receive(JSON.parse(wire)).catch((e) => log.push(`${to}: ${e.name}`)), 20);
  };

  function join(name, other, polite) {
    const pc = new RTCPeerConnection();
    const channel = pc.createDataChannel('chat', { negotiated: true, id: 0 });
    let makingOffer = false;
    let settingAnswer = false;
    let ignoring = false;

    pc.onnegotiationneeded = async () => {
      try {
        makingOffer = true;
        await pc.setLocalDescription();
        send(other, { description: pc.localDescription });
      } finally {
        makingOffer = false;
      }
    };
    pc.onicecandidate = ({ candidate }) => candidate && send(other, { candidate });

    async function receive({ description, candidate }) {
      if (candidate) {
        try {
          await pc.addIceCandidate(candidate);
        } catch (e) {
          if (!ignoring) throw e;
        }
        return;
      }
      if (careful) {
        const free = !makingOffer && (pc.signalingState === 'stable' || settingAnswer);
        ignoring = !polite && description.type === 'offer' && !free;
        if (ignoring) return void log.push(`${name}: ignored the other offer`);
      }
      settingAnswer = description.type === 'answer';
      await pc.setRemoteDescription(description); // rolls back our own offer if one is pending
      settingAnswer = false;
      if (description.type === 'offer') {
        await pc.setLocalDescription();
        send(other, { description: pc.localDescription });
      }
    }
    peers[name] = { pc, channel, receive };
  }

  join('ana', 'ben', false); // impolite: its offer wins
  join('ben', 'ana', true); // polite: gives way
  peers.ben.channel.onmessage = (e) => log.push(`ben got "${e.data}"`);
  peers.ana.channel.onopen = () => peers.ana.channel.send('hello');
  await new Promise((done) => setTimeout(done, 4000));
  const result = [...log.sort(), `channel: ${peers.ana.channel.readyState}`];
  for (const p of Object.values(peers)) p.pc.close();
  return result.join('\n');
}

console.log(`naive\n${await meet({ careful: false })}\n\ncareful\n${await meet({ careful: true })}`);
```

In Chromium 156 it prints:

```text
naive
ana: InvalidStateError
ben: InvalidStateError
channel: connecting

careful
ana: ignored the other offer
ben got "hello"
channel: open
```

In the first run each browser drops its own offer to accept the other one. Both then receive an answer to an offer they no longer have, and the channel never opens.

On the server, the job that is easy to get wrong is access to the relay. A TURN password built into your page can be copied by anyone and used to push their traffic through your bill. Issue credentials that expire instead. coturn and many hosted services accept a username that holds the expiry time, with an HMAC of it as the password.

Save this as `turn-credentials.mjs`.

```js
import { createHmac } from 'node:crypto';

export function turnCredentials({ secret, userId, ttlSeconds, now = Date.now() }) {
  const username = `${Math.floor(now / 1000) + ttlSeconds}:${userId}`;
  const credential = createHmac('sha1', secret).update(username).digest('base64');
  return { username, credential };
}

// A fixed clock and a made up secret, so the output is the same every time.
console.log(turnCredentials({ secret: 'demo-secret', userId: 'user-42', ttlSeconds: 600, now: Date.UTC(2026, 11, 29) }));
```

It prints:

```text
{
  username: '1798503000:user-42',
  credential: 'QTX/r+zwPFLFScFmfV/fWacJL7k='
}
```

The server hands these to a signed in person before a call. They work again and again until they expire, so keep the shared secret on the server, keep the lifetime short, and limit what one user can request.

A signed in user can also ask the relay to send packets to any address it can reach. Block private, link local and other internal addresses (`denied-peer-ip` in coturn), or the relay becomes a way into your own network.

## Where it breaks in production

- **No TURN server.** Calls work between laptops on one network and fail behind strict firewalls. Run TURN, offer TCP with TLS on port 443 for networks that block UDP, and do not let the relay reach your internal addresses.
- **The network changes mid call.** A phone moves from Wi-Fi to mobile data. Watch `connectionState`. Fetch fresh TURN credentials, apply them with `setConfiguration()`, then call `restartIce()`, which negotiates new candidates without rebuilding the call.
- **Signaling assumed reliable.** A WebSocket reconnects and an offer or candidate is lost. Make messages safe to resend, and be able to ask for a fresh negotiation.
- **Mesh in a group.** Each person uploads a copy of their video to everyone else, so upload use grows with every person who joins.
- **Forgotten permissions.** The microphone needs a secure page and the person's consent. Handle refusal and a missing device as ordinary screens.

## Trade-offs

| Shape | Each person sends | The server does | Choose it for |
|---|---|---|---|
| Mesh | A copy to every other person | Signaling, and relay when needed | Two to a few people |
| Forwarding unit (SFU) | One stream, or a few sizes of it | Forwards to everyone else without mixing | Group calls, recording |
| Mixer (MCU) | One stream | Decodes, combines and encodes again | Weak receivers, telephone bridges |

A forwarding unit ends the encrypted hop, so it can read the media. If it must not, add end to end encryption on the frames, for which SFrame is the IETF standard.

For one way publishing to a media service, WHIP replaces your own signaling with one HTTP request: you post the offer and receive the answer. For text updates from a server, use server sent events or a WebSocket and skip WebRTC.

## Interview questions

### If WebRTC is peer to peer, why do you need a server at all? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The peers must first swap descriptions and candidates, and that needs a channel both can reach: my signaling service, which also decides who may call whom. STUN tells a browser its outside address. TURN relays media when no direct path exists. None of this is optional in production.

**Follow-ups**

- What does the TURN server see? (Encrypted packets it forwards, not the media.)
- How do you authenticate someone on the signaling channel?

**Red flags**

- "No server is needed."
- Leaves TURN out of the design and the cost.

</details>

### Two people press call at the same moment and neither connects. What happened? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Glare. Both created offers, and each received the other one while waiting for an answer. I would give the two sides fixed roles, for example by who joined first. The polite one drops its offer and answers. The impolite one ignores the incoming offer and waits.

**Follow-ups**

- What if both are impolite? (Both ignore, and nobody answers.)
- Who decides the roles? (The server, so both sides agree.)

**Red flags**

- Adds a random delay and hopes.
- Forbids one side from ever starting a negotiation, with no story for a later change such as screen sharing.

</details>

### Calls work in the office and fail for some customers. Where do you look? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** At which candidate pair was chosen, or that none was. I read the connection statistics with `getStats()` and log the ICE state changes. No relay candidate means TURN is unreachable or the credentials are wrong or expired. If UDP is blocked I need TURN over TLS on 443.

**Follow-ups**

- How do you know what share of calls use the relay?
- What does that share do to cost?

**Red flags**

- Blames the browser with no data.
- Has no way to see ICE states from real users.

</details>

### Design video calls for rooms of 30. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A forwarding unit, not a mesh. Each sender uploads a few sizes of the video and the unit forwards the size each viewer needs, more for the active speaker and little or nothing for tiles off screen. I place units by region, keep signaling separate, plan what happens when a unit dies, and decide recording and encryption early because they pull against each other.

**Follow-ups**

- How do you move a room when a unit fails?
- What do you measure for quality?

**Red flags**

- A mesh of 30.
- Sizes servers by number of rooms and ignores streams and bandwidth.

</details>

## Practise

**Exercise.** Run the console sample, then make `ben` impolite too by passing `false` as its last argument to `join`. Say what you expect before you run it.

**Expected result.** Both sides ignore the other offer and nobody answers. The channel stays at `connecting`, and both are left in `have-local-offer`. Log `signalingState` to see it. One side has to give way.
