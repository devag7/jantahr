'use client';
import * as React from 'react';
import { FIRST_CAMPAIGN_KEY, firstCampaign } from './analytics.rules';

/**
 * Remembers, for this browser tab only, the utm_* tags of the outreach link a visitor arrived through, so the contact
 * form can send them with a message. No cookie, nothing sent anywhere by itself; storage that throws (private mode,
 * blocked site data) simply means no source is attached.
 */
export function CampaignMemo() {
  React.useEffect(() => {
    try {
      const next = firstCampaign(sessionStorage.getItem(FIRST_CAMPAIGN_KEY), window.location.search);
      if (next) sessionStorage.setItem(FIRST_CAMPAIGN_KEY, next);
    } catch { /* no storage: no source */ }
  }, []);
  return null;
}

/** The kept tags, cleaned again, or '' when there are none or storage is unavailable. */
export function rememberedCampaign(): string {
  try {
    return firstCampaign(null, `?${sessionStorage.getItem(FIRST_CAMPAIGN_KEY) ?? ''}`) ?? '';
  } catch { return ''; }
}
