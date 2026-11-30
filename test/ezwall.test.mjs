import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Ezwall = require('../src/index.js');

function createFakeAndroidBridge() {
  const calls = [];
  const listeners = new Map();

  return {
    calls,
    emit(eventName, payload) {
      const set = listeners.get(eventName);
      if (!set) return;
      for (const cb of set) {
        cb(payload);
      }
    },
    bridge: {
      platformOS: 'android',
      nativeModule: {
        async configure(baseUrl, collectGaid) {
          calls.push({ method: 'configure', args: [baseUrl, collectGaid] });
        },
        async showOfferwall(placementId, externalUserId, view, subId1, subId2, subId3) {
          calls.push({
            method: 'showOfferwall',
            args: [placementId, externalUserId, view, subId1, subId2, subId3],
          });
        },
        async showOfferwallWithSessionUrl(sessionUrl) {
          calls.push({ method: 'showOfferwallWithSessionUrl', args: [sessionUrl] });
        },
      },
      addEventListener(eventName, cb) {
        if (!listeners.has(eventName)) listeners.set(eventName, new Set());
        listeners.get(eventName).add(cb);
        return {
          remove() {
            listeners.get(eventName)?.delete(cb);
          },
        };
      },
    },
  };
}

test('configure normalizes HTTPS origin and calls native module on Android', async () => {
  const fake = createFakeAndroidBridge();
  Ezwall.__setBridgeForTests(fake.bridge);

  await Ezwall.configure({ baseUrl: 'HTTPS://Dev.Ezwall.org/', collectGaid: false });
  assert.deepEqual(Ezwall.getConfig(), {
    baseUrl: 'https://dev.ezwall.org',
    collectGaid: false,
  });
  assert.deepEqual(fake.calls, [
    { method: 'configure', args: ['https://dev.ezwall.org', false] },
  ]);

  await assert.rejects(() => Ezwall.configure({ baseUrl: 'http://ezwall.org' }));
  await assert.rejects(() => Ezwall.configure({ baseUrl: 'https://ezwall.org/wall' }));
});

test('showOfferwall passes arguments and forwards onOpened, onClosed, and onError', async () => {
  const fake = createFakeAndroidBridge();
  Ezwall.__setBridgeForTests(fake.bridge);

  let opened = 0;
  let closed = 0;
  const errors = [];
  const globalEvents = [];

  const sub = Ezwall.addListener({
    onOpened: () => globalEvents.push('opened'),
    onClosed: () => globalEvents.push('closed'),
    onError: (err) => globalEvents.push('error:' + err.code),
  });

  await Ezwall.showOfferwall(
    '11111111-1111-4111-8111-111111111111',
    'user-77',
    { view: 'surveys', subId1: 'earn_tab' },
    {
      onOpened: () => opened++,
      onClosed: () => closed++,
      onError: (err) => errors.push(err),
    }
  );

  assert.deepEqual(fake.calls, [
    {
      method: 'showOfferwall',
      args: [
        '11111111-1111-4111-8111-111111111111',
        'user-77',
        'SURVEYS',
        'earn_tab',
        null,
        null,
      ],
    },
  ]);

  fake.emit('ezwall:opened');
  fake.emit('ezwall:error', { code: 'NETWORK_ERROR', message: 'Offline' });
  fake.emit('ezwall:closed');

  assert.equal(opened, 1);
  assert.equal(closed, 1);
  assert.equal(errors.length, 1);
  assert.equal(errors[0].code, 'NETWORK_ERROR');
  assert.deepEqual(globalEvents, ['opened', 'error:NETWORK_ERROR', 'closed']);

  sub.remove();
  fake.emit('ezwall:opened');
  assert.equal(globalEvents.length, 3);
});

test('showOfferwall reports UNSUPPORTED_PLATFORM on iOS without invoking native module', async () => {
  const fake = createFakeAndroidBridge();
  fake.bridge.platformOS = 'ios';
  Ezwall.__setBridgeForTests(fake.bridge);

  let captured = null;
  await Ezwall.showOfferwall(
    '11111111-1111-4111-8111-111111111111',
    'user-1',
    {},
    { onError: (err) => (captured = err) }
  );

  assert.equal(fake.calls.length, 0);
  assert.equal(captured?.code, 'UNSUPPORTED_PLATFORM');
});

test('showOfferwallWithSessionUrl validates blank URL and forwards valid URL', async () => {
  const fake = createFakeAndroidBridge();
  Ezwall.__setBridgeForTests(fake.bridge);

  let captured = null;
  await Ezwall.showOfferwallWithSessionUrl('  ', { onError: (e) => (captured = e) });
  assert.equal(captured?.code, 'INVALID_SESSION_URL');
  assert.equal(fake.calls.length, 0);

  const url = 'https://ezwall.org/wall/11111111-1111-4111-8111-111111111111#s=' + 'a'.repeat(40);
  await Ezwall.showOfferwallWithSessionUrl(url);
  assert.deepEqual(fake.calls, [
    { method: 'showOfferwallWithSessionUrl', args: [url] },
  ]);
});
