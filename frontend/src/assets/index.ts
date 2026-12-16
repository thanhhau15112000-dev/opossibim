import logoKtx from './images/logo-ktx.png';

/**
 * Central static asset registry for Opossibim KTX.
 * Add new images under `src/assets/images/` and re-export them here.
 */
export const ASSETS = {
  logoKtx,
} as const;

export const BRAND_LOGO = logoKtx;
