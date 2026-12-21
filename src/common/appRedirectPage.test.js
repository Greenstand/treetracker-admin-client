import fs from 'fs';
import path from 'path';

const html = fs.readFileSync(
  path.join(__dirname, '../../public/app.html'),
  'utf8'
);
const pageScript = html.match(/<script>([\s\S]*?)<\/script>/)[1];

// Runs the page against the current url. jsdom cannot navigate, so the page's
// own redirect is a no-op here and only the urls it builds are asserted.
function links(search) {
  window.history.replaceState({}, '', `/app.html${search}`);
  document.body.innerHTML =
    '<p id="status"></p><a id="store" href="#"></a>' +
    '<p id="store-web-line" hidden><a id="store-web" href="#"></a></p>';
  window.eval(pageScript);
  return window.treetrackerLinks;
}

// what the app receives: Play decodes the referrer, then the app parses it
function referrerParams(search) {
  const referrer = new URL(links(search).storeUrl()).searchParams.get(
    'referrer'
  );
  return new URLSearchParams(referrer);
}

describe('app.html', () => {
  // the page redirects on load; jsdom cannot navigate and logs that it did not
  let consoleError;

  beforeEach(() => {
    consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleError.mockRestore();
    jest.clearAllTimers();
  });

  it('opens the app deeplink the app already parses', () => {
    expect(links('?org_id=42&org_name=Acme').appUrl()).toBe(
      'app://mobile.treetracker.org/org?id=42&name=Acme'
    );
  });

  it('falls back to the play listing for the right package', () => {
    const url = new URL(links('?org_id=42&org_name=Acme').storeUrl());
    expect(url.origin + url.pathname).toBe(
      'https://play.google.com/store/apps/details'
    );
    expect(url.searchParams.get('id')).toBe(
      'org.greenstand.android.TreeTracker'
    );
  });

  it('carries the org through the referrer', () => {
    const params = referrerParams('?org_id=42&org_name=Acme%20Trees');
    expect(params.get('org_id')).toBe('42');
    expect(params.get('org_name')).toBe('Acme Trees');
  });

  it('keeps an org name containing & and =', () => {
    const params = referrerParams('?org_id=9&org_name=A%26B%3DC%20Trees');
    expect(params.get('org_id')).toBe('9');
    expect(params.get('org_name')).toBe('A&B=C Trees');
  });

  it('omits the referrer when the link carries no org', () => {
    expect(links('').storeUrl()).not.toContain('referrer');
  });

  describe('on Android', () => {
    const ANDROID_UA =
      'Mozilla/5.0 (Linux; Android 17; SM-A556B) AppleWebKit/537.36 ' +
      '(KHTML, like Gecko) Chrome/158.0.0.0 Mobile Safari/537.36';
    let userAgent;

    beforeEach(() => {
      jest.useFakeTimers();
      userAgent = jest
        .spyOn(window.navigator, 'userAgent', 'get')
        .mockReturnValue(ANDROID_UA);
    });

    afterEach(() => {
      userAgent.mockRestore();
      jest.useRealTimers();
    });

    // the intent:// url's query, as the Play Store app receives it
    function intentQuery(url) {
      return new URLSearchParams(
        url.slice('intent://details?'.length, url.indexOf('#'))
      );
    }

    it('opens the Play Store app itself, with the org in the referrer', () => {
      // admin-client#1330: the Google Play web page's own button drops the
      // referrer, so the page must not leave the user there.
      const url = links('?org_id=42&org_name=Acme%20Trees').storeIntentUrl();

      expect(url).toMatch(/^intent:\/\/details\?/);
      expect(url).toContain(';scheme=market;');
      expect(url).toContain(';package=com.android.vending;');
      const query = intentQuery(url);
      expect(query.get('id')).toBe('org.greenstand.android.TreeTracker');
      const referrer = new URLSearchParams(query.get('referrer'));
      expect(referrer.get('org_id')).toBe('42');
      expect(referrer.get('org_name')).toBe('Acme Trees');
    });

    it('falls back to the web listing, with the referrer, without the Play Store app', () => {
      const url = links('?org_id=42&org_name=Acme').storeIntentUrl();
      const fallback = decodeURIComponent(
        url.match(/;S\.browser_fallback_url=([^;]*);/)[1]
      );

      expect(fallback).toBe(links('?org_id=42&org_name=Acme').storeUrl());
    });

    it('shows a button to the Play Store app instead of the web listing', () => {
      links('?org_id=42&org_name=Acme');
      const button = document.getElementById('store');

      expect(button.getAttribute('href')).toBe(
        window.treetrackerLinks.storeIntentUrl()
      );
      expect(button.style.display).not.toBe('inline-block');

      jest.advanceTimersByTime(1500);

      expect(button.style.display).toBe('inline-block');
      expect(document.getElementById('store-web-line').hidden).toBe(false);
      expect(document.getElementById('store-web').getAttribute('href')).toBe(
        window.treetrackerLinks.storeUrl()
      );
      // jsdom reports each navigation as not implemented: only the app link
      // was tried, never the web listing
      const navigations = consoleError.mock.calls.filter((call) =>
        String(call[0]).includes('Not implemented: navigation')
      );
      expect(navigations).toHaveLength(1);
      expect(document.getElementById('status').textContent).toContain(
        'Google Play'
      );
    });

    it('still shows the button when the user switches away during the delay', () => {
      links('?org_id=42&org_name=Acme');
      const visibility = jest
        .spyOn(document, 'visibilityState', 'get')
        .mockReturnValue('hidden');
      document.dispatchEvent(new Event('visibilitychange'));
      window.dispatchEvent(new Event('pagehide'));
      visibility.mockRestore();

      jest.advanceTimersByTime(1500);

      expect(document.getElementById('store').style.display).toBe(
        'inline-block'
      );
    });
  });
});
