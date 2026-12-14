import browser from '../scripts/browser';

function fallback(urls) {
    let i = 0;

    (function createIframe() {
        const frame = document.createElement('iframe');
        frame.style.display = 'none';
        frame.src = urls[i++];
        document.documentElement.appendChild(frame);

        // the download init has to be sequential otherwise IE only use the first
        const interval = setInterval(function () {
            if (frame.contentWindow.document.readyState === 'complete' || frame.contentWindow.document.readyState === 'interactive') {
                clearInterval(interval);

                // Safari needs a timeout
                setTimeout(function () {
                    frame.parentNode.removeChild(frame);
                }, 1000);

                if (i < urls.length) {
                    createIframe();
                }
            }
        }, 100);
    })();
}

function download(url, filename) {
    const a = document.createElement('a');
    // Names a converted copy; the server names originals itself
    a.download = filename || '';
    a.href = url;
    a.click();
}

export default function multiDownload(urls, filenames = []) {
    if (!urls) {
        throw new Error('`urls` required');
    }

    // Named downloads are converted copies and only the link saves those on iOS
    if (typeof document.createElement('a').download === 'undefined' || (browser.iOS && !filenames.some(Boolean))) {
        return fallback(urls);
    }

    let delay = 0;

    urls.forEach(function (url, i) {
        setTimeout(download.bind(null, url, filenames[i]), 100 * ++delay);
    });
}
