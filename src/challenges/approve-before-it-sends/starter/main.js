import { start, resume } from 'casebook/agent';

const talk = document.querySelector('#talk');
const asks = document.querySelector('#asks');

async function play(events) {
  for await (const event of events) {
    if (event.type === 'TEXT_MESSAGE_CONTENT') talk.append(event.delta);
    if (event.type === 'RUN_FINISHED' && event.outcome?.type === 'interrupt') {
      for (const ask of event.outcome.interrupts) {
        const button = document.createElement('button');
        button.textContent = 'Approve: ' + ask.message;
        button.onclick = () => play(resume([{ interruptId: ask.id, status: 'resolved', payload: { approved: true } }]));
        asks.append(button);
      }
    }
  }
}

document.querySelector('#run').onclick = () => play(start({ text: '18:40 cancelled' }));
