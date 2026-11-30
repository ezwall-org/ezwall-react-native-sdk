'use strict';

const DEFAULT_BASE_URL = 'https://ezwall.org';

const EVENT_OPENED = 'ezwall:opened';
const EVENT_CLOSED = 'ezwall:closed';
const EVENT_ERROR = 'ezwall:error';

const VALID_ERROR_CODES = new Set([
  'INVALID_CONFIG',
  'INVALID_PARAMETERS',
  'INVALID_SESSION_URL',
  'NETWORK_ERROR',
  'EXTERNAL_BROWSER_UNAVAILABLE',
  'UNSUPPORTED_PLATFORM',
  'UNKNOWN',
]);

let currentConfig = {
  baseUrl: DEFAULT_BASE_URL,
  collectGaid: true,
};

let activeListener = null;
const globalListeners = new Set();
let nativeBridgeOverride = null;
let nativeSubscriptions = null;

function normalizeBaseUrl(raw) {
  if (typeof raw !== 'string') {
    return null;
  }
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) {
    return null;
  }
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch (_err) {
    return null;
  }
  if (parsed.protocol !== 'https:') {
    return null;
  }
  if (!parsed.hostname || parsed.username || parsed.password) {
    return null;
  }
  if ((parsed.pathname && parsed.pathname !== '/') || parsed.search || parsed.hash) {
    return null;
  }
  const host = parsed.hostname.toLowerCase();
  if (!parsed.port || parsed.port === '443') {
    return 'https://' + host;
  }
  const portNum = Number(parsed.port);
  if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535) {
    return null;
  }
  return 'https://' + host + ':' + parsed.port;
}

function parseNativeErrorCode(rawCode) {
  if (typeof rawCode !== 'string' || !rawCode.trim()) {
    return 'UNKNOWN';
  }
  const normalized = rawCode.trim().toUpperCase();
  return VALID_ERROR_CODES.has(normalized) ? normalized : 'UNKNOWN';
}

function viewToWireName(view) {
  if (typeof view !== 'string') {
    return 'ALL';
  }
  const normalized = view.trim().toLowerCase();
  if (normalized === 'offers') {
    return 'OFFERS';
  }
  if (normalized === 'surveys') {
    return 'SURVEYS';
  }
  return 'ALL';
}

function getRuntimeBridge() {
  if (nativeBridgeOverride) {
    return nativeBridgeOverride;
  }
  // Lazy require so Node unit tests do not need React Native runtime globals.
  // eslint-disable-next-line global-require
  const rn = require('react-native');
  const nativeModule = rn.NativeModules ? rn.NativeModules.EzwallModule : null;
  const emitter = nativeModule ? new rn.NativeEventEmitter(nativeModule) : null;
  return {
    platformOS: rn.Platform ? rn.Platform.OS : 'unknown',
    nativeModule,
    addEventListener: emitter
      ? function (eventName, cb) {
          return emitter.addListener(eventName, cb);
        }
      : null,
  };
}

function emitOpened() {
  if (activeListener && typeof activeListener.onOpened === 'function') {
    activeListener.onOpened();
  }
  for (const listener of globalListeners) {
    if (typeof listener.onOpened === 'function') {
      listener.onOpened();
    }
  }
}

function emitClosed() {
  const listener = activeListener;
  activeListener = null;
  if (listener && typeof listener.onClosed === 'function') {
    listener.onClosed();
  }
  for (const globalListener of globalListeners) {
    if (typeof globalListener.onClosed === 'function') {
      globalListener.onClosed();
    }
  }
}

function emitError(error, explicitListener) {
  const safeError = {
    code: parseNativeErrorCode(error && error.code),
    message:
      error && typeof error.message === 'string' && error.message
        ? error.message
        : 'Unknown Ezwall SDK error.',
  };
  const target = explicitListener !== undefined ? explicitListener : activeListener;
  if (target && typeof target.onError === 'function') {
    target.onError(safeError);
  }
  for (const globalListener of globalListeners) {
    if (typeof globalListener.onError === 'function') {
      globalListener.onError(safeError);
    }
  }
}

function ensureNativeEventListeners(bridge) {
  if (nativeSubscriptions || !bridge.addEventListener) {
    return;
  }
  nativeSubscriptions = [
    bridge.addEventListener(EVENT_OPENED, function () {
      emitOpened();
    }),
    bridge.addEventListener(EVENT_CLOSED, function () {
      emitClosed();
    }),
    bridge.addEventListener(EVENT_ERROR, function (payload) {
      emitError(payload);
    }),
  ];
}

async function configure(config) {
  const input = config || {};
  const rawBaseUrl =
    input.baseUrl === undefined || input.baseUrl === null
      ? DEFAULT_BASE_URL
      : input.baseUrl;
  const normalized = normalizeBaseUrl(rawBaseUrl);
  if (!normalized) {
    throw new Error(
      'Ezwall baseUrl must be a valid HTTPS origin without path or query.'
    );
  }
  const collectGaid =
    input.collectGaid === undefined ? true : Boolean(input.collectGaid);

  currentConfig = {
    baseUrl: normalized,
    collectGaid,
  };

  const bridge = getRuntimeBridge();
  if (bridge.platformOS !== 'android') {
    return;
  }
  if (!bridge.nativeModule) {
    throw new Error(
      'EzwallModule native Android module is not linked. Rebuild the Android app.'
    );
  }
  ensureNativeEventListeners(bridge);
  await bridge.nativeModule.configure(currentConfig.baseUrl, currentConfig.collectGaid);
}

function getConfig() {
  return {
    baseUrl: currentConfig.baseUrl,
    collectGaid: currentConfig.collectGaid,
  };
}

async function showOfferwall(placementId, externalUserId, options, listener) {
  const bridge = getRuntimeBridge();
  if (bridge.platformOS !== 'android') {
    emitError(
      {
        code: 'UNSUPPORTED_PLATFORM',
        message: 'Ezwall Android SDK is supported only on Android builds.',
      },
      listener || null
    );
    return;
  }
  if (
    typeof placementId !== 'string' ||
    !placementId.trim() ||
    typeof externalUserId !== 'string' ||
    !externalUserId.trim()
  ) {
    emitError(
      {
        code: 'INVALID_PARAMETERS',
        message: 'placementId and externalUserId must not be empty.',
      },
      listener || null
    );
    return;
  }
  if (!bridge.nativeModule) {
    emitError(
      {
        code: 'INVALID_CONFIG',
        message: 'EzwallModule native Android module is not linked.',
      },
      listener || null
    );
    return;
  }

  ensureNativeEventListeners(bridge);
  activeListener = listener || null;
  const opts = options || {};
  try {
    await bridge.nativeModule.showOfferwall(
      placementId,
      externalUserId,
      viewToWireName(opts.view),
      opts.subId1 == null ? null : String(opts.subId1),
      opts.subId2 == null ? null : String(opts.subId2),
      opts.subId3 == null ? null : String(opts.subId3)
    );
  } catch (err) {
    activeListener = null;
    emitError(
      {
        code: err && err.code ? err.code : 'UNKNOWN',
        message: err && err.message ? err.message : 'Failed to open Ezwall offerwall.',
      },
      listener || null
    );
  }
}

async function showOfferwallWithSessionUrl(sessionUrl, listener) {
  const bridge = getRuntimeBridge();
  if (bridge.platformOS !== 'android') {
    emitError(
      {
        code: 'UNSUPPORTED_PLATFORM',
        message: 'Ezwall Android SDK is supported only on Android builds.',
      },
      listener || null
    );
    return;
  }
  if (typeof sessionUrl !== 'string' || !sessionUrl.trim()) {
    emitError(
      {
        code: 'INVALID_SESSION_URL',
        message: 'sessionUrl must not be empty.',
      },
      listener || null
    );
    return;
  }
  if (!bridge.nativeModule) {
    emitError(
      {
        code: 'INVALID_CONFIG',
        message: 'EzwallModule native Android module is not linked.',
      },
      listener || null
    );
    return;
  }

  ensureNativeEventListeners(bridge);
  activeListener = listener || null;
  try {
    await bridge.nativeModule.showOfferwallWithSessionUrl(sessionUrl);
  } catch (err) {
    activeListener = null;
    emitError(
      {
        code: err && err.code ? err.code : 'UNKNOWN',
        message: err && err.message ? err.message : 'Failed to open Ezwall session URL.',
      },
      listener || null
    );
  }
}

function addListener(listener) {
  if (!listener || typeof listener !== 'object') {
    throw new Error('listener must be an object with optional onOpened, onClosed, or onError callbacks.');
  }
  globalListeners.add(listener);
  return {
    remove: function () {
      globalListeners.delete(listener);
    },
  };
}

function __setBridgeForTests(bridge) {
  if (nativeSubscriptions) {
    for (const sub of nativeSubscriptions) {
      if (sub && typeof sub.remove === 'function') {
        sub.remove();
      }
    }
    nativeSubscriptions = null;
  }
  nativeBridgeOverride = bridge || null;
  currentConfig = { baseUrl: DEFAULT_BASE_URL, collectGaid: true };
  activeListener = null;
  globalListeners.clear();
}

module.exports = {
  DEFAULT_BASE_URL,
  configure,
  getConfig,
  showOfferwall,
  showOfferwallWithSessionUrl,
  addListener,
  normalizeBaseUrl,
  parseNativeErrorCode,
  __setBridgeForTests,
};
