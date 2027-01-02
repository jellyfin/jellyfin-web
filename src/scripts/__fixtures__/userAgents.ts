/* eslint-disable sonarjs/no-hardcoded-ip -- Chrome version numbers such as 120.0.0.0 look like IPv4 addresses */
/**
 * Corpus of user agent strings with the exact detection result of `detectBrowser(ua)` recorded under the
 * deterministic baseline environment of `browserEnvironment.ts` (no touch support, `navigator.platform` and
 * `navigator.appVersion` empty, `maxTouchPoints` 0, no `window.tizen`, no `animate`).
 *
 * `expected` lists every own key of the result except `supportsCssAnimation` (a function). Keys whose value is
 * `undefined` are listed explicitly: the golden test uses `toStrictEqual`, which distinguishes a key that is
 * present with the value `undefined` from an absent key. Entries with `throws` are known to throw.
 *
 * Many entries are synthetic composites of documented formats (see the source comment), not captured strings.
 * Recorded results are CURRENT behavior, including questionable results.
 */
export interface UserAgentFixture {
    name: string;
    ua: string;
    expected?: Record<string, string | number | boolean | readonly number[] | undefined>;
    throws?: string;
}

export const USER_AGENT_CORPUS: readonly UserAgentFixture[] = [
    // chrome Windows. Source: https://developer.chrome.com/docs/multidevice/user-agent
    {
        name: 'chromeWindows',
        ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        expected: {
            chrome: true,
            version: '120.0.0.0',
            versionMajor: 120,
            windows: true,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            orsay: false,
            keyboard: false,
            iOS: undefined
        }
    },
    // chrome Mac. Source: https://developer.chrome.com/docs/multidevice/user-agent
    {
        name: 'chromeMac',
        ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        expected: {
            chrome: true,
            version: '120.0.0.0',
            versionMajor: 120,
            edgeChromium: undefined,
            osx: true,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            orsay: false,
            keyboard: false,
            iOS: undefined
        }
    },
    // chrome Linux. Source: https://developer.chrome.com/docs/multidevice/user-agent
    {
        name: 'chromeLinux',
        ua: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        expected: {
            chrome: true,
            version: '120.0.0.0',
            versionMajor: 120,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            orsay: false,
            keyboard: false,
            iOS: undefined
        }
    },
    // chrome Android Phone. Source: https://developer.chrome.com/docs/multidevice/user-agent (reduced UA)
    {
        name: 'chromeAndroidPhone',
        ua: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
        expected: {
            chrome: true,
            version: '120.0.0.0',
            versionMajor: 120,
            android: true,
            edgeChromium: undefined,
            osx: false,
            mobile: true,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            orsay: false,
            slow: true,
            keyboard: false,
            iOS: undefined
        }
    },
    // chrome Android Phone Pixel (pre-reduction format, Chrome 110+ sends 'Android 10; K'). Source: https://www.chromium.org/updates/ua-reduction
    {
        name: 'chromeAndroidPhonePixel',
        ua: 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/109.0.5414.86 Mobile Safari/537.36',
        expected: {
            chrome: true,
            version: '109.0.5414.86',
            versionMajor: 109,
            android: true,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: false,
            iOS: undefined,
            mobile: true,
            orsay: false,
            slow: true
        }
    },
    // chrome Android Tablet. Source: https://developer.chrome.com/docs/multidevice/user-agent (tablet has no 'Mobile')
    {
        name: 'chromeAndroidTablet',
        ua: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        expected: {
            chrome: true,
            version: '120.0.0.0',
            versionMajor: 120,
            android: true,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            orsay: false,
            keyboard: false,
            iOS: undefined
        }
    },
    // chrome IOS. Source: https://whatmyuseragent.com/browser/browser-chrome-mobile-ios
    {
        name: 'chromeIOS',
        ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/125.0.6422.69 Mobile/15E148 Safari/604.1',
        expected: {
            safari: true,
            version: '604.1',
            versionMajor: 604,
            iphone: true,
            edgeChromium: undefined,
            osx: true,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: false,
            iOS: true,
            mobile: true,
            orsay: false,
            slow: true,
            iOSVersion: []
        }
    },
    // chrome IOS 26 (Chrome reports the real OS version). Source: https://whatmyuseragent.com/browser/browser-chrome-mobile-ios
    {
        name: 'chromeIOS26',
        ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_3_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/154.0.8037.49 Mobile/15E148 Safari/604.1',
        expected: {
            safari: true,
            version: '604.1',
            versionMajor: 604,
            iphone: true,
            edgeChromium: undefined,
            osx: true,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: false,
            iOS: true,
            mobile: true,
            orsay: false,
            slow: true,
            iOSVersion: []
        }
    },
    // firefox Windows. Source: https://developer.mozilla.org/docs/Web/HTTP/Headers/User-Agent/Firefox
    {
        name: 'firefoxWindows',
        ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0',
        expected: {
            firefox: true,
            version: '121.0',
            versionMajor: 121,
            windows: true,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            orsay: false,
            keyboard: false,
            iOS: undefined
        }
    },
    // firefox Mac. Source: https://developer.mozilla.org/docs/Web/HTTP/Headers/User-Agent/Firefox
    {
        name: 'firefoxMac',
        ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:121.0) Gecko/20100101 Firefox/121.0',
        expected: {
            firefox: true,
            version: '121.0',
            versionMajor: 121,
            edgeChromium: undefined,
            osx: true,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            orsay: false,
            keyboard: false,
            iOS: undefined
        }
    },
    // firefox Linux. Source: https://developer.mozilla.org/docs/Web/HTTP/Headers/User-Agent/Firefox
    {
        name: 'firefoxLinux',
        ua: 'Mozilla/5.0 (X11; Linux x86_64; rv:121.0) Gecko/20100101 Firefox/121.0',
        expected: {
            firefox: true,
            version: '121.0',
            versionMajor: 121,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            orsay: false,
            keyboard: false,
            iOS: undefined
        }
    },
    // firefox Android Phone. Source: https://developer.mozilla.org/docs/Web/HTTP/Headers/User-Agent/Firefox
    {
        name: 'firefoxAndroidPhone',
        ua: 'Mozilla/5.0 (Android 13; Mobile; rv:121.0) Gecko/121.0 Firefox/121.0',
        expected: {
            firefox: true,
            version: '121.0',
            versionMajor: 121,
            android: true,
            edgeChromium: undefined,
            osx: false,
            mobile: true,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            orsay: false,
            slow: true,
            keyboard: false,
            iOS: undefined
        }
    },
    // firefox Android Tablet. Source: https://developer.mozilla.org/docs/Web/HTTP/Headers/User-Agent/Firefox
    {
        name: 'firefoxAndroidTablet',
        ua: 'Mozilla/5.0 (Android 13; Tablet; rv:121.0) Gecko/121.0 Firefox/121.0',
        expected: {
            firefox: true,
            version: '121.0',
            versionMajor: 121,
            android: true,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            orsay: false,
            keyboard: false,
            iOS: undefined
        }
    },
    // firefox IOS. Source: https://developer.mozilla.org/docs/Web/HTTP/Headers/User-Agent/Firefox
    {
        name: 'firefoxIOS',
        ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/121.0 Mobile/15E148 Safari/605.1.15',
        expected: {
            safari: true,
            version: '605.1.15',
            versionMajor: 605,
            iphone: true,
            edgeChromium: undefined,
            osx: true,
            mobile: true,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            orsay: false,
            slow: true,
            keyboard: false,
            iOS: true,
            iOSVersion: []
        }
    },
    // safari Mac. Source: Apple Safari desktop UA format
    {
        name: 'safariMac',
        ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1 Safari/605.1.15',
        expected: {
            safari: true,
            version: '17.1',
            versionMajor: 17,
            edgeChromium: undefined,
            osx: true,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            orsay: false,
            keyboard: false,
            iOS: undefined
        }
    },
    // safari Mac 26 (also sent by desktop-mode iPads on iPadOS 26). Source: https://nielsleenheer.com/articles/2025/the-user-agent-string-of-safari-on-ios-26-and-macos-26/
    {
        name: 'safariMac26',
        ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15',
        expected: {
            safari: true,
            version: '26.0',
            versionMajor: 26,
            edgeChromium: undefined,
            osx: true,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: false,
            iOS: undefined,
            orsay: false
        }
    },
    // safari Mac Old. Source: Safari 7 on OS X 10.9
    {
        name: 'safariMacOld',
        ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_9_3) AppleWebKit/537.75.14 (KHTML, like Gecko) Version/7.0.3 Safari/7046A194A',
        expected: {
            safari: true,
            version: '7.0.3',
            versionMajor: 7,
            edgeChromium: undefined,
            osx: true,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            orsay: false,
            keyboard: false,
            iOS: undefined
        }
    },
    // safari IPhone. Source: Apple Safari iPhone UA format
    {
        name: 'safariIPhone',
        ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1 Mobile/15E148 Safari/604.1',
        expected: {
            safari: true,
            version: '17.1',
            versionMajor: 17,
            iphone: true,
            edgeChromium: undefined,
            osx: true,
            mobile: true,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            orsay: false,
            slow: true,
            keyboard: false,
            iOS: true,
            iOSVersion: []
        }
    },
    // safari iPhone 26 (OS version frozen at 18_6). Source: https://nielsleenheer.com/articles/2025/the-user-agent-string-of-safari-on-ios-26-and-macos-26/
    {
        name: 'safariIPhone26',
        ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1',
        expected: {
            safari: true,
            version: '26.0',
            versionMajor: 26,
            iphone: true,
            edgeChromium: undefined,
            osx: true,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: false,
            iOS: true,
            mobile: true,
            orsay: false,
            slow: true,
            iOSVersion: []
        }
    },
    // safari IPhone Old. Source: iOS 9 Safari
    {
        name: 'safariIPhoneOld',
        ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 9_3_5 like Mac OS X) AppleWebKit/601.1.46 (KHTML, like Gecko) Version/9.0 Mobile/13G36 Safari/601.1',
        expected: {
            safari: true,
            version: '9.0',
            versionMajor: 9,
            iphone: true,
            edgeChromium: undefined,
            osx: true,
            mobile: true,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            orsay: false,
            slow: true,
            keyboard: false,
            iOS: true,
            iOSVersion: []
        }
    },
    // safari IPad Old. Source: iPadOS/iOS 12 Safari
    {
        name: 'safariIPadOld',
        ua: 'Mozilla/5.0 (iPad; CPU OS 12_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.1.2 Mobile/15E148 Safari/604.1',
        expected: {
            safari: true,
            version: '12.1.2',
            versionMajor: 12,
            ipad: true,
            edgeChromium: undefined,
            osx: true,
            mobile: true,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            orsay: false,
            slow: true,
            keyboard: false,
            iOS: true,
            iOSVersion: []
        }
    },
    // safari iPad 26 (OS version frozen at 18_6). Source: https://nielsleenheer.com/articles/2025/the-user-agent-string-of-safari-on-ios-26-and-macos-26/
    {
        name: 'safariIPad26',
        ua: 'Mozilla/5.0 (iPad; CPU OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1',
        expected: {
            safari: true,
            version: '26.0',
            versionMajor: 26,
            ipad: true,
            edgeChromium: undefined,
            osx: true,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: false,
            iOS: true,
            mobile: true,
            orsay: false,
            slow: true,
            iOSVersion: []
        }
    },
    // safari IPad Desktop Mode. Source: iPadOS 13+ 'Request Desktop Website' UA (identical to macOS Safari; detected only via maxTouchPoints)
    {
        name: 'safariIPadDesktopMode',
        ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1 Safari/605.1.15',
        expected: {
            safari: true,
            version: '17.1',
            versionMajor: 17,
            edgeChromium: undefined,
            osx: true,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            orsay: false,
            keyboard: false,
            iOS: undefined
        }
    },
    // safari IPod. Source: iPod touch iOS 12
    {
        name: 'safariIPod',
        ua: 'Mozilla/5.0 (iPod touch; CPU iPhone OS 12_5_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.1.2 Mobile/15E148 Safari/604.1',
        expected: {
            safari: true,
            version: '12.1.2',
            versionMajor: 12,
            iphone: true,
            edgeChromium: undefined,
            osx: true,
            mobile: true,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            orsay: false,
            slow: true,
            keyboard: false,
            iOS: true,
            iOSVersion: []
        }
    },
    // edge Legacy. Source: https://learn.microsoft.com/microsoft-edge/web-platform/user-agent-guidance (legacy EdgeHTML)
    {
        name: 'edgeLegacy',
        ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/70.0.3538.102 Safari/537.36 Edge/18.19582',
        expected: {
            edge: true,
            version: '18.19582',
            versionMajor: 18,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: false,
            orsay: false,
            keyboard: false,
            iOS: undefined
        }
    },
    // edge Chromium Windows. Source: https://learn.microsoft.com/microsoft-edge/web-platform/user-agent-guidance
    {
        name: 'edgeChromiumWindows',
        ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0',
        expected: {
            edg: true,
            version: '120.0.0.0',
            versionMajor: 120,
            windows: true,
            edgeChromium: true,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: false,
            orsay: false,
            keyboard: false,
            iOS: undefined
        }
    },
    // edge Chromium Mac. Source: https://learn.microsoft.com/microsoft-edge/web-platform/user-agent-guidance
    {
        name: 'edgeChromiumMac',
        ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0',
        expected: {
            edg: true,
            version: '120.0.0.0',
            versionMajor: 120,
            edgeChromium: true,
            osx: true,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: false,
            orsay: false,
            keyboard: false,
            iOS: undefined
        }
    },
    // edge Android. Source: https://learn.microsoft.com/microsoft-edge/web-platform/user-agent-guidance
    {
        name: 'edgeAndroid',
        ua: 'Mozilla/5.0 (Linux; Android 10; HD1913) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36 EdgA/120.0.0.0',
        expected: {
            edga: true,
            version: '120.0.0.0',
            versionMajor: 120,
            android: true,
            edgeChromium: true,
            osx: false,
            mobile: true,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: false,
            orsay: false,
            slow: true,
            keyboard: false,
            iOS: undefined
        }
    },
    // edge IOS. Source: https://learn.microsoft.com/microsoft-edge/web-platform/user-agent-guidance
    {
        name: 'edgeIOS',
        ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_1_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 EdgiOS/120.0.2210.84 Mobile/15E148 Safari/605.1.15',
        expected: {
            edgios: true,
            version: '17.0',
            versionMajor: 17,
            iphone: true,
            edgeChromium: true,
            osx: true,
            mobile: true,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: false,
            orsay: false,
            slow: true,
            keyboard: false,
            iOS: true,
            iOSVersion: []
        }
    },
    // opera Windows. Source: https://dev.opera.com/blog/opera-user-agent-strings-opera-15-and-beyond/
    {
        name: 'operaWindows',
        ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 OPR/106.0.0.0',
        expected: {
            opera: true,
            version: '106.0.0.0',
            versionMajor: 106,
            windows: true,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            orsay: false,
            keyboard: false,
            iOS: undefined
        }
    },
    // opera Presto. Source: Opera 12 Presto UA
    {
        name: 'operaPresto',
        ua: 'Opera/9.80 (Windows NT 6.1; U; en) Presto/2.10.289 Version/12.02',
        expected: {
            opera: true,
            version: '12.02',
            versionMajor: 12,
            windows: true,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            orsay: false,
            keyboard: false,
            iOS: undefined
        }
    },
    // opera Mini. Source: Opera Mini Android UA
    {
        name: 'operaMini',
        ua: 'Opera/9.80 (Android; Opera Mini/36.2.2254/119.132; U; id) Presto/2.12.423 Version/12.16',
        expected: {
            opera: true,
            version: '12.16',
            versionMajor: 12,
            android: true,
            edgeChromium: undefined,
            osx: false,
            mobile: true,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            orsay: false,
            slow: true,
            keyboard: false,
            iOS: undefined
        }
    },
    // opera Mobile Android. Source: https://github.com/danbooru/danbooru/issues/5693 (OPR/Chrome pairing; reduced Android token)
    {
        name: 'operaMobileAndroid',
        ua: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.6261.149 Mobile Safari/537.36 OPR/81.6.4292.79147',
        expected: {
            opera: true,
            version: '81.6.4292.79147',
            versionMajor: 81,
            android: true,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: false,
            iOS: undefined,
            mobile: true,
            orsay: false,
            slow: true
        }
    },
    // ie 11. Source: https://learn.microsoft.com/previous-versions/windows/internet-explorer/ie-developer/compatibility/hh869301(v=vs.85)
    {
        name: 'ie11',
        ua: 'Mozilla/5.0 (Windows NT 10.0; WOW64; Trident/7.0; rv:11.0) like Gecko',
        expected: {
            mozilla: true,
            version: '11.0',
            versionMajor: 11,
            windows: true,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            orsay: false,
            keyboard: false,
            iOS: undefined
        }
    },
    // ie 10. Sources: IE10 UA; https://learn.microsoft.com/previous-versions/windows/internet-explorer/ie-developer/compatibility/hh869301(v=vs.85)
    {
        name: 'ie10',
        ua: 'Mozilla/5.0 (compatible; MSIE 10.0; Windows NT 6.2; Trident/6.0)',
        expected: {
            windows: true,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: false,
            iOS: undefined,
            orsay: false
        }
    },
    // samsung Internet. Source: Samsung Internet UA format
    {
        name: 'samsungInternet',
        ua: 'Mozilla/5.0 (Linux; Android 13; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/23.0 Chrome/115.0.0.0 Mobile Safari/537.36',
        expected: {
            chrome: true,
            version: '115.0.0.0',
            versionMajor: 115,
            android: true,
            edgeChromium: undefined,
            osx: false,
            mobile: true,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            orsay: false,
            slow: true,
            keyboard: false,
            iOS: undefined
        }
    },
    // kindle Fire Silk (tablet). Source: https://whatmyuseragent.com/browser/browser-mobile-silk/120
    {
        name: 'kindleFireSilk',
        ua: 'Mozilla/5.0 (Linux; Android 9; KFTRWI) AppleWebKit/537.36 (KHTML, like Gecko) Silk/120.4.5 like Chrome/120.0.6099.279 Safari/537.36',
        expected: {
            chrome: true,
            version: '120.0.6099.279',
            versionMajor: 120,
            android: true,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: false,
            iOS: undefined,
            mobile: true,
            orsay: false,
            slow: true
        }
    },
    // kindle Fire Silk (desktop mode). Source: https://whatmyuseragent.com/browser/browser-mobile-silk/120
    {
        name: 'kindleFireSilkDesktop',
        ua: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Silk/120.6.1 like Chrome/120.0.6099.295 Safari/537.36',
        expected: {
            chrome: true,
            version: '120.0.6099.295',
            versionMajor: 120,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: false,
            iOS: undefined,
            mobile: true,
            orsay: false,
            slow: true
        }
    },
    // kindle Fire Silk 68 (tablet). Source: https://whatmyuseragent.com/browser/browser-mobile-silk/68
    {
        name: 'kindleFireSilk68',
        ua: 'Mozilla/5.0 (Linux; Android 5.1.1; KFGIWI Build/LVY48F) AppleWebKit/537.36 (KHTML, like Gecko) Silk/68.2.6 like Chrome/68.0.3440.85 Safari/537.36',
        expected: {
            chrome: true,
            version: '68.0.3440.85',
            versionMajor: 68,
            android: true,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: false,
            iOS: undefined,
            mobile: true,
            orsay: false,
            slow: true
        }
    },
    // fire Phone Silk (the only Silk device that sends Mobile). Source: https://whatmyuseragent.com/browser/browser-mobile-silk/3
    {
        name: 'firePhoneSilk',
        ua: 'Mozilla/5.0 (Linux; U; Android 4.4.4; en-us; SD4930UR Build/KTU84P) AppleWebKit/537.36 (KHTML, like Gecko) Silk/3.56 like Chrome/37.0.2026.117 Mobile Safari/537.36',
        expected: {
            chrome: true,
            version: '37.0.2026.117',
            versionMajor: 37,
            android: true,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: false,
            iOS: undefined,
            mobile: true,
            orsay: false,
            slow: true
        }
    },
    // kindle Fire Old Silk. Source: https://whatmyuseragent.com/browser/browser-mobile-silk/3
    {
        name: 'kindleFireOldSilk',
        ua: 'Mozilla/5.0 (Linux; U; Android 4.0.3; en-us; KFTT Build/IML74K) AppleWebKit/535.19 (KHTML, like Gecko) Silk/3.68 like Chrome/39.0.2171.93 Safari/535.19 Silk-Accelerated=true',
        expected: {
            chrome: true,
            version: '39.0.2171.93',
            versionMajor: 39,
            android: true,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: false,
            iOS: undefined,
            mobile: true,
            orsay: false,
            slow: true
        }
    },
    // kindle Fire Legacy. Source: Kindle Fire gen 1 stock browser
    {
        name: 'kindleFireLegacy',
        ua: 'Mozilla/5.0 (Linux; U; Android 2.3.4; en-us; Kindle Fire Build/GINGERBREAD) AppleWebKit/533.1 (KHTML, like Gecko) Version/4.0 Mobile Safari/533.1',
        expected: {
            safari: true,
            version: '4.0',
            versionMajor: 4,
            android: true,
            edgeChromium: undefined,
            osx: false,
            mobile: true,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            orsay: false,
            slow: true,
            keyboard: false,
            iOS: undefined
        }
    },
    // nexus 7. Source: Nexus 7 Chrome (no 'Mobile')
    {
        name: 'nexus7',
        ua: 'Mozilla/5.0 (Linux; Android 4.4.4; Nexus 7 Build/KTU84P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/36.0.1985.135 Safari/537.36',
        expected: {
            chrome: true,
            version: '36.0.1985.135',
            versionMajor: 36,
            android: true,
            edgeChromium: undefined,
            osx: false,
            mobile: true,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            orsay: false,
            slow: true,
            keyboard: false,
            iOS: undefined
        }
    },
    // galaxy Tab Gt P1000. Source: Galaxy Tab GT-P1000
    {
        name: 'galaxyTabGtP1000',
        ua: 'Mozilla/5.0 (Linux; U; Android 2.2; en-us; GT-P1000 Build/FROYO) AppleWebKit/533.1 (KHTML, like Gecko) Version/4.0 Mobile Safari/533.1',
        expected: {
            safari: true,
            version: '4.0',
            versionMajor: 4,
            android: true,
            edgeChromium: undefined,
            osx: false,
            mobile: true,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            orsay: false,
            slow: true,
            keyboard: false,
            iOS: undefined
        }
    },
    // motorola Edge. Source: Motorola Edge device name (Chrome); code strips 'motorola edge'
    {
        name: 'motorolaEdge',
        ua: 'Mozilla/5.0 (Linux; Android 11; motorola edge 20 pro) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
        expected: {
            chrome: true,
            version: '120.0.0.0',
            versionMajor: 120,
            android: true,
            edgeChromium: undefined,
            osx: false,
            mobile: true,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            orsay: false,
            slow: true,
            keyboard: false,
            iOS: undefined
        }
    },
    // motorola Edge Firefox. Source: synthetic: Firefox for Android never appends a device name; regression test for the motorola edge workaround
    {
        name: 'motorolaEdgeFirefox',
        ua: 'Mozilla/5.0 (Android 12; Mobile; rv:121.0) Gecko/121.0 Firefox/121.0 motorola edge',
        expected: {
            firefox: true,
            version: '121.0',
            versionMajor: 121,
            android: true,
            edgeChromium: undefined,
            osx: false,
            mobile: true,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            orsay: false,
            slow: true,
            keyboard: false,
            iOS: undefined
        }
    },
    // oculus Browser (Quest 3). Source: https://developers.meta.com/horizon/documentation/web/browser-specs/
    {
        name: 'oculusBrowser',
        ua: 'Mozilla/5.0 (X11; Linux x86_64; Quest 3) AppleWebKit/537.36 (KHTML, like Gecko) OculusBrowser/39.2.0.0.56.754450099 Chrome/136.0.7103.177 VR Safari/537.36',
        expected: {
            chrome: true,
            version: '136.0.7103.177',
            versionMajor: 136,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: false,
            iOS: undefined,
            orsay: false
        }
    },
    // oculus Browser Mobile (Quest 2, mobile mode). Source: https://developers.meta.com/horizon/documentation/web/browser-specs/ ('Mobile VR' token order; build number illustrative)
    {
        name: 'oculusBrowserMobile',
        ua: 'Mozilla/5.0 (Linux; Android 10; Quest 2) AppleWebKit/537.36 (KHTML, like Gecko) OculusBrowser/25.0.0.0.0 SamsungBrowser/4.0 Chrome/102.0.5005.125 Mobile VR Safari/537.36',
        expected: {
            chrome: true,
            version: '102.0.5005.125',
            versionMajor: 102,
            android: true,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: false,
            iOS: undefined,
            mobile: true,
            orsay: false,
            slow: true
        }
    },
    // webos 1 App. Sources: https://webostv.developer.lge.com/develop/specifications/web-api-and-web-engine; https://whatmyuseragent.com/platforms/webos/1
    {
        name: 'webos1App',
        ua: 'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.41 (KHTML, like Gecko) Large Screen WebAppManager Safari/537.41',
        expected: {
            version: '537.41',
            versionMajor: 537,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: true,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: true,
            iOS: undefined,
            web0sVersion: 1,
            slow: true
        }
    },
    // webos 2 App. Sources: webOS 2 app UA; webOS TV docs; https://whatmyuseragent.com/platforms/webos/2
    {
        name: 'webos2App',
        ua: 'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/538.2 (KHTML, like Gecko) Large Screen WebAppManager Safari/538.2',
        expected: {
            version: '538.2',
            versionMajor: 538,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: true,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            web0sVersion: 2,
            slow: true,
            keyboard: true,
            iOS: undefined
        }
    },
    // webos 3 Chrome 38. Source: https://webostv.developer.lge.com/develop/specifications/web-api-and-web-engine
    {
        name: 'webos3Chrome38',
        ua: 'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) QtWebEngine/5.2.1 Chrome/38.0.2125.122 Safari/537.36 WebAppManager',
        expected: {
            version: '38.0.2125.122',
            versionMajor: 38,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: true,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: true,
            iOS: undefined,
            web0sVersion: 3,
            slow: true
        }
    },
    // webos 4 Chrome 53. Source: https://webostv.developer.lge.com/develop/specifications/web-api-and-web-engine
    {
        name: 'webos4Chrome53',
        ua: 'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/53.0.2785.34 Safari/537.36 WebAppManager',
        expected: {
            version: '53.0.2785.34',
            versionMajor: 53,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: true,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            web0sVersion: 4,
            slow: true,
            keyboard: true,
            iOS: undefined
        }
    },
    // webos 5 Chrome 68. Source: https://webostv.developer.lge.com/develop/specifications/web-api-and-web-engine
    {
        name: 'webos5Chrome68',
        ua: 'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/68.0.3440.106 Safari/537.36 WebAppManager',
        expected: {
            version: '68.0.3440.106',
            versionMajor: 68,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: true,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            web0sVersion: 5,
            slow: true,
            keyboard: true,
            iOS: undefined
        }
    },
    // webos 6 Chrome 79. Sources: https://webostv.developer.lge.com/develop/specifications/web-api-and-web-engine; https://whatmyuseragent.com/platforms/webos/6
    {
        name: 'webos6Chrome79',
        ua: 'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/79.0.3945.79 Safari/537.36 WebAppManager',
        expected: {
            version: '79.0.3945.79',
            versionMajor: 79,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: true,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            web0sVersion: 6,
            slow: true,
            keyboard: true,
            iOS: undefined
        }
    },
    // webos 22 Chrome 87. Source: https://webostv.developer.lge.com/develop/specifications/web-api-and-web-engine
    {
        name: 'webos22Chrome87',
        ua: 'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/87.0.4280.88 Safari/537.36 WebAppManager',
        expected: {
            version: '87.0.4280.88',
            versionMajor: 87,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: true,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            web0sVersion: 22,
            slow: true,
            keyboard: true,
            iOS: undefined
        }
    },
    // webos 23 Chrome 94. Sources: https://webostv.developer.lge.com/develop/specifications/web-api-and-web-engine; https://whatmyuseragent.com/platforms/webos/23
    {
        name: 'webos23Chrome94',
        ua: 'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/94.0.4606.128 Safari/537.36 WebAppManager',
        expected: {
            version: '94.0.4606.128',
            versionMajor: 94,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: true,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            web0sVersion: 23,
            slow: true,
            keyboard: true,
            iOS: undefined
        }
    },
    // webos 24 Chrome 108. Sources: https://webostv.developer.lge.com/develop/specifications/web-api-and-web-engine; https://whatmyuseragent.com/platforms/webos/24
    {
        name: 'webos24Chrome108',
        ua: 'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/108.0.5359.215 Safari/537.36 WebAppManager',
        expected: {
            version: '108.0.5359.215',
            versionMajor: 108,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: true,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            web0sVersion: 24,
            slow: true,
            keyboard: true,
            iOS: undefined
        }
    },
    // webos 25 Chrome 120. Source: https://whatmyuseragent.com/platforms/webos/25
    {
        name: 'webos25Chrome120',
        ua: 'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.6099.291 Safari/537.36 WebAppManager',
        expected: {
            version: '120.0.6099.291',
            versionMajor: 120,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: true,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: true,
            iOS: undefined,
            web0sVersion: 25,
            slow: true
        }
    },
    // webos 26 Chrome 132. Sources: https://webostv.developer.lge.com/develop/specifications/web-api-and-web-engine; https://whatmyuseragent.com/platforms/webos/1 (the site files it under webOS 1)
    {
        name: 'webos26Chrome132',
        ua: 'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.6834.207 Safari/537.36 WebAppManager',
        expected: {
            version: '132.0.6834.207',
            versionMajor: 132,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: true,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: true,
            iOS: undefined,
            web0sVersion: 26,
            slow: true
        }
    },
    // webos app on an engine newer than webOS 26 (Chrome 144). Source: https://whatmyuseragent.com/platforms/webos/1 (the site files it under webOS 1)
    {
        name: 'webosChrome144',
        ua: 'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/144.0.7559.238 Safari/537.36 WebAppManager',
        expected: {
            version: '144.0.7559.238',
            versionMajor: 144,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: true,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: true,
            iOS: undefined,
            web0sVersion: 26,
            slow: true
        }
    },
    // webos Browser Webkit. Source: Palm webOS phone-era UA (not an LG TV; lowercase 'webos' does not match 'web0s')
    {
        name: 'webosBrowserWebkit',
        ua: 'Mozilla/5.0 (webOS/1.4.5; U; en-US) AppleWebKit/532.2 (KHTML, like Gecko) Version/1.0 Safari/532.2 Pre/1.0',
        expected: {
            safari: true,
            version: '1.0',
            versionMajor: 1,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            orsay: false,
            keyboard: false,
            iOS: undefined
        }
    },
    // lg Browser on webOS 1 (reports a NetCast compatibility token). Source: https://whatmyuseragent.com/platforms/webos/1
    {
        name: 'lgBrowserWebos1',
        ua: 'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.41 (KHTML, like Gecko) Large Screen Safari/537.41 LG Browser/7.00.00(LGE; WEBOS1; 05.06.10; 1); webOS.TV-2014; LG NetCast.TV-2013 Compatible (LGE, WEBOS1, wireless)',
        expected: {
            version: '537.41',
            versionMajor: 537,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: true,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: true,
            iOS: undefined,
            web0sVersion: 1,
            slow: true
        }
    },
    // lg Browser on webOS 4 (2018; sends 'Chr0me' instead of 'Chrome'). Source: https://whatmyuseragent.com/platforms/webos/4
    {
        name: 'lgBrowserWebos4',
        ua: 'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chr0me/53.0.2785.34 Safari/537.36 LG Browser/8.00.00(LGE; 49UK6300BUB; 05.50.70; 1; DTV_W18A); webOS.TV-2018; LG NetCast.TV-2013 Compatible (LGE, 49UK6300BUB, wireless)',
        expected: {
            version: '537.36',
            versionMajor: 537,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: true,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: true,
            iOS: undefined,
            web0sVersion: 1,
            slow: true
        }
    },
    // lg Browser on webOS 22. Source: https://whatmyuseragent.com/platforms/webos/10 (the site files it under webOS 10)
    {
        name: 'lgBrowserWebos22',
        ua: 'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/94.0.4606.119 Safari/537.36 LG Browser/8.00.00(LGE; OLED55C1PTA; 03.21.30; WEBOS10); webOS TV 22.1.0',
        expected: {
            version: '94.0.4606.119',
            versionMajor: 94,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: true,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: true,
            iOS: undefined,
            web0sVersion: 23,
            slow: true
        }
    },
    // tizen 2.3 (2015). Source: https://developer.samsung.com/smarttv/develop/guides/fundamentals/retrieving-platform-information.html
    {
        name: 'tizen2',
        ua: 'Mozilla/5.0 (SMART-TV; Linux; Tizen 2.3) AppleWebKit/538.1 (KHTML, like Gecko) SamsungBrowser/1.0 TV Safari/538.1',
        expected: {
            version: '538.1',
            versionMajor: 538,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: true,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: true,
            iOS: undefined,
            tizenVersion: 2.3,
            slow: true
        }
    },
    // tizen 2_4. Source: Samsung Tizen 2.4 TV
    {
        name: 'tizen2_4',
        ua: 'Mozilla/5.0 (SMART-TV; Linux; Tizen 2.4.0) AppleWebKit/538.1 (KHTML, like Gecko) Version/2.4.0 TV Safari/538.1',
        expected: {
            version: '2.4.0',
            versionMajor: 2,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: true,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            tizenVersion: 2.4,
            slow: true,
            keyboard: true,
            iOS: undefined
        }
    },
    // tizen 3. Source: Samsung Tizen 3.0 TV
    {
        name: 'tizen3',
        ua: 'Mozilla/5.0 (SMART-TV; Linux; Tizen 3.0) AppleWebKit/538.1 (KHTML, like Gecko) Version/3.0 TV Safari/538.1',
        expected: {
            version: '3.0',
            versionMajor: 3,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: true,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            tizenVersion: 3,
            slow: true,
            keyboard: true,
            iOS: undefined
        }
    },
    // tizen 4 (2018, web app). Source: https://developer.samsung.com/smarttv/develop/guides/fundamentals/retrieving-platform-information.html
    {
        name: 'tizen4',
        ua: 'Mozilla/5.0 (SMART-TV; LINUX; Tizen 4.0) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 TV Safari/537.36',
        expected: {
            version: '4.0',
            versionMajor: 4,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: true,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: true,
            iOS: undefined,
            tizenVersion: 4,
            slow: true
        }
    },
    // tizen 5 (2019, web app). Source: https://developer.samsung.com/smarttv/develop/guides/fundamentals/retrieving-platform-information.html
    {
        name: 'tizen5',
        ua: 'Mozilla/5.0 (SMART-TV; LINUX; Tizen 5.0) AppleWebKit/537.36 (KHTML, like Gecko) Version/5.0 TV Safari/537.36',
        expected: {
            version: '5.0',
            versionMajor: 5,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: true,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: true,
            iOS: undefined,
            tizenVersion: 5,
            slow: true
        }
    },
    // tizen 5 (2019, Samsung Internet for TV, Chrome 63). Source: https://gist.github.com/jakub-g/b7b54852011dfd8d708fa88300452f5a
    {
        name: 'tizen5Browser',
        ua: 'Mozilla/5.0 (SMART-TV; LINUX; Tizen 5.0) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/2.2 Chrome/63.0.3239.84 TV Safari/537.36',
        expected: {
            version: '63.0.3239.84',
            versionMajor: 63,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: true,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: true,
            iOS: undefined,
            tizenVersion: 5,
            slow: true
        }
    },
    // tizen 5_5. Source: Samsung Tizen 5.5 TV
    {
        name: 'tizen5_5',
        ua: 'Mozilla/5.0 (SMART-TV; Linux; Tizen 5.5) AppleWebKit/537.36 (KHTML, like Gecko) 69.0.3497.106.1/5.5 TV Safari/537.36',
        expected: {
            version: '537.36',
            versionMajor: 537,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: true,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            tizenVersion: 5.5,
            slow: true,
            keyboard: true,
            iOS: undefined
        }
    },
    // tizen 6. Source: Samsung Tizen 6.0 TV
    {
        name: 'tizen6',
        ua: 'Mozilla/5.0 (SMART-TV; Linux; Tizen 6.0) AppleWebKit/537.36 (KHTML, like Gecko) 76.0.3809.146/6.0 TV Safari/537.36',
        expected: {
            version: '537.36',
            versionMajor: 537,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: true,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            tizenVersion: 6,
            slow: true,
            keyboard: true,
            iOS: undefined
        }
    },
    // tizen 6_5. Source: Samsung Tizen 6.5 TV
    {
        name: 'tizen6_5',
        ua: 'Mozilla/5.0 (SMART-TV; Linux; Tizen 6.5) AppleWebKit/537.36 (KHTML, like Gecko) 85.0.4183.93/6.5 TV Safari/537.36',
        expected: {
            version: '537.36',
            versionMajor: 537,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: true,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            tizenVersion: 6.5,
            slow: true,
            keyboard: true,
            iOS: undefined
        }
    },
    // tizen 7. Source: Samsung Tizen 7.0 TV
    {
        name: 'tizen7',
        ua: 'Mozilla/5.0 (SMART-TV; Linux; Tizen 7.0) AppleWebKit/537.36 (KHTML, like Gecko) 94.0.4606.31/7.0 TV Safari/537.36',
        expected: {
            version: '537.36',
            versionMajor: 537,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: true,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            tizenVersion: 7,
            slow: true,
            keyboard: true,
            iOS: undefined
        }
    },
    // tizen 8. Source: Samsung Tizen 8.0 TV
    {
        name: 'tizen8',
        ua: 'Mozilla/5.0 (SMART-TV; Linux; Tizen 8.0) AppleWebKit/537.36 (KHTML, like Gecko) 108.0.5359.1/8.0 TV Safari/537.36',
        expected: {
            version: '537.36',
            versionMajor: 537,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: true,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            tizenVersion: 8,
            slow: true,
            keyboard: true,
            iOS: undefined
        }
    },
    // tizen 9 (2025). Source: https://developer.samsung.com/smarttv/develop/guides/fundamentals/retrieving-platform-information.html
    {
        name: 'tizen9',
        ua: 'Mozilla/5.0 (SMART-TV; LINUX; Tizen 9.0) AppleWebKit/537.36 (KHTML, like Gecko) 120.0.6099.5/9.0 TV Safari/537.36',
        expected: {
            version: '537.36',
            versionMajor: 537,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: true,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: true,
            iOS: undefined,
            tizenVersion: 9,
            slow: true
        }
    },
    // tizen 10 (2026). Source: https://developer.samsung.com/smarttv/develop/guides/fundamentals/retrieving-platform-information.html
    {
        name: 'tizen10',
        ua: 'Mozilla/5.0 (SMART-TV; LINUX; Tizen 10.0) AppleWebKit/537.36 (KHTML, like Gecko) 130.0.6723.116/10.0 TV Safari/537.36',
        expected: {
            version: '537.36',
            versionMajor: 537,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: true,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: true,
            iOS: undefined,
            tizenVersion: 10,
            slow: true
        }
    },
    // tizen No Version. Source: synthetic: Tizen without X.Y
    {
        name: 'tizenNoVersion',
        ua: 'Mozilla/5.0 (SMART-TV; Linux; Tizen) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/69.0.3497.106 TV Safari/537.36',
        throws: 'TypeError'
    },
    // tizen Phone (Samsung Z1, a Tizen phone). Source: Samsung Z1 Tizen phone (unverified)
    {
        name: 'tizenPhone',
        ua: 'Mozilla/5.0 (Linux; Tizen 2.3; SAMSUNG SM-Z130H) AppleWebKit/537.3 (KHTML, like Gecko) Version/2.3 Mobile Safari/537.3',
        expected: {
            version: '2.3',
            versionMajor: 2,
            edgeChromium: undefined,
            osx: false,
            mobile: true,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: true,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            tizenVersion: 2.3,
            slow: true,
            keyboard: false,
            iOS: undefined
        }
    },
    // orsay Tizen Maple2012 (Tizen 2.3 TV with Orsay compatibility tokens). Source: https://whatmyuseragent.com/platforms/orsay/unknown
    {
        name: 'orsayTizenMaple2012',
        ua: 'Mozilla/5.0 (Linux; Tizen 2.3; SmartHub; SMART-TV; SmartTV; U; Maple2012) AppleWebKit/538.1+ (KHTML, like Gecko) TV Safari/538.1+',
        expected: {
            version: '538.1',
            versionMajor: 538,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: true,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: true,
            iOS: undefined,
            tizenVersion: 2.3,
            slow: true
        }
    },
    // orsay Tizen Maple2012 (waipu.tv app). Source: https://whatmyuseragent.com/platforms/orsay/unknown
    {
        name: 'orsayTizenWaipu',
        ua: 'Mozilla/5.0 (Linux; Tizen 2.3; SmartHub; SMART-TV; SmartTV; U; Maple2012) waipu/2023.6.11-2494 (TV; Samsung; 17_KANTM_UHD; waipu; Tizen 3.0)',
        expected: {
            mozilla: true,
            version: '0',
            versionMajor: 0,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: true,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: true,
            iOS: undefined,
            tizenVersion: 2.3,
            slow: true
        }
    },
    // orsay SmartTV+2014. Source: https://whatmyuseragent.com/platforms/orsay/unknown
    {
        name: 'orsaySmartTv2014',
        ua: 'Mozilla/5.0 (SmartHub; SMART-TV; U; Linux/SmartTV+2014; Maple2012) AppleWebKit/537.42+ (KHTML, like Gecko) SmartTV Safari/537.42+',
        expected: {
            safari: true,
            version: '537.42',
            versionMajor: 537,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: true,
            iOS: undefined,
            orsay: true,
            slow: true
        }
    },
    // orsay Maple2012 (2012). Sources: Samsung Orsay SmartHub UA; https://developer.samsung.com/smarttv/develop/guides/fundamentals/retrieving-platform-information.html
    {
        name: 'orsayMaple2012',
        ua: 'Mozilla/5.0 (SmartHub; SMART-TV; U; Linux/SmartTV; Maple2012) AppleWebKit/534.7 (KHTML, like Gecko) SmartTV Safari/534.7',
        expected: {
            safari: true,
            version: '534.7',
            versionMajor: 534,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: true,
            iOS: undefined,
            orsay: true,
            slow: true
        }
    },
    // orsay SmartTV+2013 (Samsung UN40H6400). Source: https://whatmyuseragent.com/platforms/orsay/unknown
    {
        name: 'orsaySmartTv2013',
        ua: 'Mozilla/5.0 (SmartHub; SMART-TV; U; Linux/SmartTV+2013; Maple2012) AppleWebKit/535.20+ (KHTML, like Gecko) SmartTV Safari/535.20+ SamsungTV/T-MST14AKUC-0407.0 (Samsung, UN40H6400, Wired)',
        expected: {
            safari: true,
            version: '535.20',
            versionMajor: 535,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: true,
            iOS: undefined,
            orsay: true,
            slow: true
        }
    },
    // vidaa 4 (Toshiba 43C351I, Odin 74). Source: https://whatmyuseragent.com/platforms/vidaa/4
    {
        name: 'vidaa4Odin74',
        ua: 'Mozilla/5.0 (X11; Linux armv7l) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/74.0.3729.108 Odin/74.3729.2.10 Safari/537.36 Model/Hisense-MSD6886 VIDAA/4.0(TOSHIBA;SmartTV;43C351I;mstar6886/V0000.01.00U.P0218;UHD)',
        expected: {
            chrome: true,
            version: '74.0.3729.108',
            versionMajor: 74,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: true,
            web0s: false,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: true,
            iOS: undefined,
            orsay: false,
            slow: true
        }
    },
    // vidaa 4 (Hisense HE55A6803FUWTS, Opera Devices). Source: https://whatmyuseragent.com/platforms/vidaa/4
    {
        name: 'vidaa4Opera',
        ua: 'Mozilla/5.0 (Linux armv7l) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/77.0.3865.120 Safari/537.36 OPR/46.0.2207.0 OMI/4.20.3.54.Catcher2.205 Model/Hisense-MSD6886 VIDAA/4.0(Hisense;SmartTV;HE55A6803FUWTS;mstar6886/V0000.01.00K.M0518;UHD)',
        expected: {
            opera: true,
            version: '46.0.2207.0',
            versionMajor: 46,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: true,
            web0s: false,
            tv: true,
            operaTv: true,
            edgeUwp: undefined,
            keyboard: true,
            iOS: undefined,
            orsay: false,
            slow: true
        }
    },
    // vidaa 5 (Hisense 55A53FUV, Odin 88). Source: https://whatmyuseragent.com/platforms/vidaa/5
    {
        name: 'vidaa5Odin88',
        ua: 'Mozilla/5.0 (X11; Linux armv7l) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/88.0.4324.182 Odin/88.4324.2.10 Safari/537.36 Model/Hisense-MT9602 VIDAA/5.0(Hisense;SmartTV;55A53FUV;MTK9602/V0000.01.00U.M0930;UHD;HU55A6100F;)',
        expected: {
            chrome: true,
            version: '88.0.4324.182',
            versionMajor: 88,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: true,
            web0s: false,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: true,
            iOS: undefined,
            orsay: false,
            slow: true
        }
    },
    // vidaa 5 (Sencor VS1040FC1, Opera Devices). Source: https://whatmyuseragent.com/platforms/vidaa/5
    {
        name: 'vidaa5Opera',
        ua: 'Mozilla/5.0 (Linux armv7l) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/84.0.4147.140 Safari/537.36 OPR/46.0.2207.0 OMI/4.21.4.112.Catcher4.69 Model/Hisense-MT9602 VIDAA/5.0(SENCOR;SmartTV;VS1040FC1;MTK9602/V0000.01.00L.M1013;FHD)',
        expected: {
            opera: true,
            version: '46.0.2207.0',
            versionMajor: 46,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: true,
            web0s: false,
            tv: true,
            operaTv: true,
            edgeUwp: undefined,
            keyboard: true,
            iOS: undefined,
            orsay: false,
            slow: true
        }
    },
    // vidaa 6 (Hisense 55E83GAVT, Odin 88, aarch64). Source: https://whatmyuseragent.com/platforms/vidaa/6
    {
        name: 'vidaa6Odin88',
        ua: 'Mozilla/5.0 (X11; Linux aarch64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/88.0.4324.182 Odin/88.4324.2.10 Safari/537.36 Model/Hisense-MTK9900 VIDAA/6.0(Hisense;SmartTV;55E83GAVT;MTK9900/V0000.06.29X.P0813;UHD;55U8H;)',
        expected: {
            chrome: true,
            version: '88.0.4324.182',
            versionMajor: 88,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: true,
            web0s: false,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: true,
            iOS: undefined,
            orsay: false,
            slow: true
        }
    },
    // vidaa 6 (Hisense 65A56FEVS, Opera Devices). Source: https://whatmyuseragent.com/platforms/vidaa/6
    {
        name: 'vidaa6Opera',
        ua: 'Mozilla/5.0 (Linux armv7l) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/84.0.4147.140 Safari/537.36 OPR/46.0.2207.0 OMI/4.21.2.50.Honey.220 Model/Hisense-NT72671D VIDAA/6.0(Hisense;SmartTV;65A56FEVS;NT72671/V0000.06.12K.N1213;UHD;65A5FE;)',
        expected: {
            opera: true,
            version: '46.0.2207.0',
            versionMajor: 46,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: true,
            web0s: false,
            tv: true,
            operaTv: true,
            edgeUwp: undefined,
            keyboard: true,
            iOS: undefined,
            orsay: false,
            slow: true
        }
    },
    // vidaa 7 (Hisense 32A33EXVT, Odin 100). Source: https://whatmyuseragent.com/platforms/vidaa/7
    {
        name: 'vidaa7Odin100',
        ua: 'Mozilla/5.0 (X11; Linux aarch64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/100.0.4896.127 Odin/100.4896.4.10 Safari/537.36 Model/VIDAA-NT72690 VIDAA/7.0(Hisense;SmartTV;32A33EXVT;NT72690/V0000.07.00T.O0614;HD;32A3EX;)',
        expected: {
            chrome: true,
            version: '100.0.4896.127',
            versionMajor: 100,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: true,
            web0s: false,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: true,
            iOS: undefined,
            orsay: false,
            slow: true
        }
    },
    // vidaa 7 (Hisense 100U7Q PRO, Odin 120). Source: https://whatmyuseragent.com/platforms/vidaa/7
    {
        name: 'vidaa7Odin120',
        ua: 'Mozilla/5.0 (X11; Linux aarch64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.6099.230 Odin/120.6099.4.10 Safari/537.36 Model/Hisense-MT9618 VIDAA/7.0(Hisense;SmartTV;100U7Q_PRO;MTK9618/V0000.07.00R.O0115;UHD;100U7Q_PRO;)',
        expected: {
            chrome: true,
            version: '120.0.6099.230',
            versionMajor: 120,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: true,
            web0s: false,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: true,
            iOS: undefined,
            orsay: false,
            slow: true
        }
    },
    // vidaa 8.5 (Hisense 75Q60QAVT, Odin 111). Source: https://whatmyuseragent.com/platforms/vidaa/8
    {
        name: 'vidaa8Odin111',
        ua: 'Mozilla/5.0 (X11; Linux armv7l) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/111.0.5563.146 Odin/111.5563.5.1 Safari/537.36 Model/VIDAA-MTK9603 VIDAA/8.5(Hisense;SmartTV;75Q60QAVT;MTK9603/V0000.08.52V.P0114;UHD;75Q6Q;)',
        expected: {
            chrome: true,
            version: '111.0.5563.146',
            versionMajor: 111,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: true,
            web0s: false,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: true,
            iOS: undefined,
            orsay: false,
            slow: true
        }
    },
    // vidaa 9 (Hisense 65A51HUV, Odin 111). Source: https://whatmyuseragent.com/platforms/vidaa/9
    {
        name: 'vidaa9Odin111',
        ua: 'Mozilla/5.0 (X11; Linux armv7l) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/111.0.5563.146 Odin/111.5563.5.1 Safari/537.36 Model/VIDAA-MTK9603 VIDAA/9.0(Hisense;SmartTV;65A51HUV;MTK9603/V0000.09.01U.P0728;UHD;65A6NU;)',
        expected: {
            chrome: true,
            version: '111.0.5563.146',
            versionMajor: 111,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: true,
            web0s: false,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: true,
            iOS: undefined,
            orsay: false,
            slow: true
        }
    },
    // vidaa 9 (Toshiba 55UV3363DA, Odin 111, no "Hisense" anywhere). Source: https://github.com/jellyfin/jellyfin-web/issues/9038
    {
        name: 'vidaa9ToshibaOdin111',
        ua: 'Mozilla/5.0 (X11; Linux armv7l) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/111.0.5563.146 Odin/111.5563.5.1 Safari/537.36 Model/VIDAA-MT9602 VIDAA/9.0(Toshiba-Vestel;SmartTV;VS1155UE1;MTK9602/V0000.09.09W.Q0306;UHD;VS1155U;)',
        expected: {
            chrome: true,
            version: '111.0.5563.146',
            versionMajor: 111,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: true,
            web0s: false,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: true,
            iOS: undefined,
            orsay: false,
            slow: true
        }
    },
    // titanos 1 (Philips PUS7009). Source: https://whatmyuseragent.com/platforms/titan-os/1
    {
        name: 'titanos1Philips',
        ua: 'Mozilla/5.0 (Linux armv7l) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/112.0.4147.62 Safari/537.36 OPR/46.0.2207.0 OMI/4.24.1.79, TV_NT72690_2024/246.010.000.121 (Philips, PUS7009, wireless) CE-HTML/1.0 NETTV/4.6.0.7 SignOn/2.0 SmartTvA/5.0.0 WhaleTV/2.0 TitanOS/1.0 en Ginga',
        expected: {
            titanos: true,
            version: '1.0',
            versionMajor: 1,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: true,
            edgeUwp: undefined,
            keyboard: true,
            iOS: undefined,
            slow: true
        }
    },
    // titanos 3 (Philips PUS7000). Source: https://whatmyuseragent.com/platforms/titan-os/3
    {
        name: 'titanosPhilips',
        ua: 'Mozilla/5.0 (Linux armv7l) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/112.0.4147.62 Safari/537.36 OPR/46.0.2207.0 OMI/4.24, TV_NT72690_2025_4K/056.010.026.001 (Philips, PUS7000, wireless) CE-HTML/1.0 NETTV/4.6.0.8 SignOn/2.0 SmartTvA/5.0.0 WhaleTV/2.0 TitanOS/3.0 en Ginga',
        expected: {
            titanos: true,
            version: '3.0',
            versionMajor: 3,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: true,
            edgeUwp: undefined,
            keyboard: true,
            iOS: undefined,
            slow: true
        }
    },
    // titanos 3 (JVC, Vestel MB190). Source: https://whatmyuseragent.com/platforms/titan-os/3
    {
        name: 'titanosJvc',
        ua: 'Mozilla/5.0 (Linux ) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.6261.128 Safari/537.36 OMI/4.24.3.93.MIKE.242 Model/Vestel-MB190 VSTVB MB100 TitanOS/3.0 (Vestel MB190 JVC) SmartTvA/3.0.0',
        expected: {
            titanos: true,
            version: '3.0',
            versionMajor: 3,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: true,
            edgeUwp: undefined,
            keyboard: true,
            iOS: undefined,
            slow: true
        }
    },
    // vega. Source: https://developer.amazon.com/docs/vega/0.21/webview-development-best-practices-tv.html#avoid-relying-on-the-useragent
    {
        name: 'vega',
        ua: 'Mozilla/5.0 (Linux; Kepler 1.1; AFTCA002 user/1234; wv) AppleWebKit/537.36 (KHTML, like Gecko) Mobile Chrome/130.0.6723.192 Safari/537.36',
        expected: {
            version: '130.0.6723.192',
            versionMajor: 130,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: true,
            vidaa: false,
            web0s: false,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            slow: true,
            keyboard: true,
            iOS: undefined
        }
    },
    // xbox One Edge Html. Source: Xbox One Edge (EdgeHTML)
    {
        name: 'xboxOneEdgeHtml',
        ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; Xbox; Xbox One) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/70.0.3538.102 Safari/537.36 Edge/18.19041',
        expected: {
            edge: true,
            version: '18.19041',
            versionMajor: 18,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: true,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: true,
            operaTv: false,
            edgeUwp: false,
            orsay: false,
            slow: true,
            keyboard: true,
            iOS: undefined
        }
    },
    // xbox One Web View 2. Source: from src/scripts/browser.test.ts
    {
        name: 'xboxOneWebView2',
        ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36 Edg/142.0.0.0 WebView2 Xbox',
        expected: {
            edg: true,
            version: '142.0.0.0',
            versionMajor: 142,
            windows: true,
            edgeChromium: true,
            osx: false,
            ps4: false,
            xboxOne: true,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: true,
            operaTv: false,
            edgeUwp: true,
            orsay: false,
            slow: true,
            keyboard: true,
            iOS: undefined
        }
    },
    // xbox Edge Uwp. Source: Xbox UWP app WebView (MSAppHost)
    {
        name: 'xboxEdgeUwp',
        ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; Xbox; Xbox One) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/46.0.2486.0 Safari/537.36 Edge/13.10586 MSAppHost/3.0',
        expected: {
            edge: true,
            version: '13.10586',
            versionMajor: 13,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: true,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: true,
            operaTv: false,
            edgeUwp: true,
            orsay: false,
            slow: true,
            keyboard: true,
            iOS: undefined
        }
    },
    // xbox Series Edge Chromium. Source: https://learn.microsoft.com/microsoft-edge/web-platform/user-agent-guidance (Chromium Edge sends Edg/; Xbox tokens unverified)
    {
        name: 'xboxSeriesEdgeChromium',
        ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; Xbox; Xbox Series X) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/111.0.0.0 Safari/537.36 Edg/111.0.1661.54',
        expected: {
            edg: true,
            version: '111.0.1661.54',
            versionMajor: 111,
            windows: true,
            edgeChromium: true,
            osx: false,
            ps4: false,
            xboxOne: true,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: true,
            operaTv: false,
            edgeUwp: false,
            keyboard: true,
            iOS: undefined,
            orsay: false,
            slow: true
        }
    },
    // ps 4. Source: PS4 browser UA
    {
        name: 'ps4',
        ua: 'Mozilla/5.0 (PlayStation 4 11.00) AppleWebKit/605.1.15 (KHTML, like Gecko)',
        expected: {
            mozilla: true,
            version: '0',
            versionMajor: 0,
            edgeChromium: undefined,
            safari: true,
            osx: false,
            ps4: true,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            orsay: false,
            slow: true,
            keyboard: true,
            iOS: undefined
        }
    },
    // ps 4 Old. Source: PS4 firmware 3.11
    {
        name: 'ps4Old',
        ua: 'Mozilla/5.0 (PlayStation 4 3.11) AppleWebKit/537.73 (KHTML, like Gecko)',
        expected: {
            mozilla: true,
            version: '0',
            versionMajor: 0,
            edgeChromium: undefined,
            safari: true,
            osx: false,
            ps4: true,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: true,
            operaTv: false,
            edgeUwp: undefined,
            orsay: false,
            slow: true,
            keyboard: true,
            iOS: undefined
        }
    },
    // chromecast. Source: https://developers.google.com/cast/docs/web_receiver/device_capabilities
    {
        name: 'chromecast',
        ua: 'Mozilla/5.0 (X11; Linux armv7l) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/112.0.0.0 Safari/537.36 CrKey/1.56.500000',
        expected: {
            chrome: true,
            version: '112.0.0.0',
            versionMajor: 112,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            orsay: false,
            keyboard: false,
            iOS: undefined
        }
    },
    // chromecast Google Tv (Cast receiver on Android). Source: https://chromium.googlesource.com/chromium/src/+/7a69db2f55d7472bf5648f1a6158366c01b917f8/chromecast/common/user_agent_unittest.cc (DeviceType suffix community-sourced)
    {
        name: 'chromecastGoogleTv',
        ua: 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 CrKey/1.56.500000 DeviceType/Chromecast',
        expected: {
            chrome: true,
            version: '120.0.0.0',
            versionMajor: 120,
            android: true,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            keyboard: false,
            iOS: undefined,
            orsay: false
        }
    },
    // empty. Source: empty string
    {
        name: 'empty',
        ua: '',
        expected: {
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            orsay: false,
            keyboard: false,
            iOS: undefined
        }
    },
    // garbage. Source: garbage
    {
        name: 'garbage',
        ua: 'asdf!@#$%^&*()_+ qwerty',
        expected: {
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            orsay: false,
            keyboard: false,
            iOS: undefined
        }
    },
    // whitespace Only. Source: whitespace
    {
        name: 'whitespaceOnly',
        ua: '   ',
        expected: {
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            orsay: false,
            keyboard: false,
            iOS: undefined
        }
    },
    // curl. Source: curl
    {
        name: 'curl',
        ua: 'curl/8.4.0',
        expected: {
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            orsay: false,
            keyboard: false,
            iOS: undefined
        }
    },
    // googlebot. Source: https://developers.google.com/search/docs/crawling-indexing/overview-google-crawlers
    {
        name: 'googlebot',
        ua: 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
        expected: {
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            orsay: false,
            keyboard: false,
            iOS: undefined
        }
    },
    // mozilla Only. Source: bare Mozilla
    {
        name: 'mozillaOnly',
        ua: 'Mozilla/5.0',
        expected: {
            mozilla: true,
            version: '0',
            versionMajor: 0,
            edgeChromium: undefined,
            osx: false,
            ps4: false,
            xboxOne: false,
            animate: false,
            tizen: false,
            vega: false,
            vidaa: false,
            web0s: false,
            tv: false,
            operaTv: false,
            edgeUwp: undefined,
            orsay: false,
            keyboard: false,
            iOS: undefined
        }
    }
];
/* eslint-enable sonarjs/no-hardcoded-ip */
