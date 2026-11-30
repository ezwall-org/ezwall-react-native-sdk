export const DEFAULT_BASE_URL: 'https://ezwall.org';

export type EzwallView = 'all' | 'offers' | 'surveys';

export type EzwallErrorCode =
  | 'INVALID_CONFIG'
  | 'INVALID_PARAMETERS'
  | 'INVALID_SESSION_URL'
  | 'NETWORK_ERROR'
  | 'EXTERNAL_BROWSER_UNAVAILABLE'
  | 'UNSUPPORTED_PLATFORM'
  | 'UNKNOWN';

export interface EzwallConfig {
  /** HTTPS origin of the Ezwall host without path, query, or fragment. Defaults to https://ezwall.org. */
  baseUrl?: string;
  /** Whether to read optional Google Advertising ID (GAID) off the main thread. Defaults to true. */
  collectGaid?: boolean;
}

export interface EzwallOptions {
  /** Wall sections displayed to the user. Defaults to 'all'. */
  view?: EzwallView;
  subId1?: string | null;
  subId2?: string | null;
  subId3?: string | null;
}

export interface EzwallError {
  code: EzwallErrorCode;
  message: string;
}

export interface EzwallListener {
  onOpened?: () => void;
  onClosed?: () => void;
  onError?: (error: EzwallError) => void;
}

export interface EzwallSubscription {
  remove(): void;
}

export function configure(config?: EzwallConfig): Promise<void>;

export function getConfig(): Required<EzwallConfig>;

export function showOfferwall(
  placementId: string,
  externalUserId: string,
  options?: EzwallOptions,
  listener?: EzwallListener
): Promise<void>;

export function showOfferwallWithSessionUrl(
  sessionUrl: string,
  listener?: EzwallListener
): Promise<void>;

export function addListener(listener: EzwallListener): EzwallSubscription;

export function normalizeBaseUrl(raw: string): string | null;

export function parseNativeErrorCode(rawCode: string | null | undefined): EzwallErrorCode;
