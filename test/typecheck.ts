import {
  DEFAULT_BASE_URL,
  configure,
  getConfig,
  showOfferwall,
  showOfferwallWithSessionUrl,
  addListener,
  type EzwallError,
  type EzwallOptions,
} from '../src/index';

async function verifyTypes(): Promise<void> {
  await configure({ baseUrl: DEFAULT_BASE_URL, collectGaid: true });
  const cfg = getConfig();
  const base: string = cfg.baseUrl;
  const gaid: boolean = cfg.collectGaid;
  void base;
  void gaid;

  const opts: EzwallOptions = { view: 'offers', subId1: 'shop' };
  await showOfferwall('11111111-1111-4111-8111-111111111111', 'player-1', opts, {
    onOpened: () => {},
    onClosed: () => {},
    onError: (err: EzwallError) => {
      const code: string = err.code;
      void code;
    },
  });

  await showOfferwallWithSessionUrl(
    'https://ezwall.org/wall/11111111-1111-4111-8111-111111111111#s=example'
  );

  const sub = addListener({ onClosed: () => {} });
  sub.remove();
}

void verifyTypes;
