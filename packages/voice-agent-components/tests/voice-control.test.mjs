import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

let dom;
before(async () => {
  dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
  for (const key of ['window', 'document', 'HTMLElement', 'CustomEvent', 'customElements']) {
    globalThis[key] = key === 'customElements' ? dom.window.customElements : dom.window[key];
  }
  await import('../voice-control.js');
});
after(() => {
  dom?.window.close();
  for (const key of ['window', 'document', 'HTMLElement', 'CustomEvent', 'customElements']) delete globalThis[key];
});

test('registers a usable custom element and emits voice controls', () => {
  const element = document.createElement('mycomind-voice-control');
  document.body.append(element);
  const events = [];
  for (const name of ['voice-toggle', 'voice-stop', 'voice-mute', 'voice-mode']) {
    element.addEventListener(name, event => events.push({ name, detail: event.detail }));
  }
  element.shadowRoot.querySelector('.talk').click();
  element.shadowRoot.querySelector('.mute').click();
  element.shadowRoot.querySelector('.mode').value = 'handsfree';
  element.shadowRoot.querySelector('.mode').dispatchEvent(new window.Event('change', { bubbles: true }));
  element.shadowRoot.querySelector('.stop').click();
  assert.deepEqual(events.map(event => event.name), ['voice-toggle', 'voice-mute', 'voice-mode', 'voice-stop']);
  assert.deepEqual(events[1].detail, { muted: true });
  assert.deepEqual(events[2].detail, { mode: 'handsfree' });
});

test('updates accessible state, transcript, and mute controls', () => {
  const element = document.createElement('mycomind-voice-control');
  document.body.append(element);
  element.setState('recording');
  element.setTranscript('Recognized words');
  element.setMuted(true);
  assert.equal(element.getAttribute('state'), 'recording');
  assert.equal(element.shadowRoot.querySelector('.status').textContent, 'Listening · click mic to finish');
  assert.equal(element.shadowRoot.querySelector('.transcript').textContent, 'Recognized words');
  assert.equal(element.shadowRoot.querySelector('.mute').getAttribute('aria-pressed'), 'true');
});
