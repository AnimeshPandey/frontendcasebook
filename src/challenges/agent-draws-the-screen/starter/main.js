import { start, send } from 'casebook/agent';

const screen = document.querySelector('#screen');

document.querySelector('#go').onclick = async () => {
  for await (const event of start({ text: 'Find me a bike' })) {
    if (event.type === 'CUSTOM' && event.name === 'screen') {
      const { id, type, props } = event.value;
      screen.insertAdjacentHTML('beforeend', `<${type} id="${id}">${props?.text ?? ''}</${type}>`);
    }
  }
};
