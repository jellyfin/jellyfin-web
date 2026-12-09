import Dashboard from '@/utils/dashboard';
import globalize from '@/lib/globalize';
import { ScreensaverPlugin } from '@/types/plugin';
import ScreenSaverManager from '@/scripts/screensavermanager';

function fadeOut(el: Element, iterations: number) {
    const keyframes = [
        { opacity: '1', offset: 0 },
        { opacity: '0', offset: 1 }];
    const timing = { duration: 1000, iterations };
    if (el?.animate) return el.animate(keyframes, timing);
}

class AutoSignoutScreensaver extends ScreensaverPlugin {
    name = 'AutoSignOutScreensaver';
    id = 'autosignoutscreensaver';
    supportsAnonymous = false;
    hideOnClick = true;
    hideOnMouse = true;
    hideOnKey = true;

    private counter: number | null = null;
    private counterMsg: Element | null = null;
    private timeoutId: number | undefined = undefined;

    private countdown() {
        try {
            this.counterMsg!.innerHTML = `${this.counter}`;

            if (!this.counter) {
                const el = document.querySelector('.autoSignoutScreensaver') as HTMLElement;
                if (el) {
                    fadeOut(el as Element, 1);
                    window.setTimeout(() => {
                        // call the manager hide method to emulate a normal event based exit.
                        ScreenSaverManager.hide();
                    }, 1000);
                }
                Dashboard.logout();
            } else {
                fadeOut(this.counterMsg as Element, 1);
                this.counter --;
                this.timeoutId = window.setTimeout(() => {
                    this.countdown();
                }, 1000);
            }
        } catch {
            Dashboard.logout();
            ScreenSaverManager.hide();
        };
    }

    async show() {
        try {
            this.counter = 3;

            await import('./style.scss');
            let el = document.querySelector('.autoSignoutScreensaver') as HTMLElement;
            if (!el) {
                el = document.createElement('div');
                el.classList.add('autoSignoutScreensaver');
                document.body.appendChild(el);
            }

            const el2 = document.createElement('div');
            if (el2) el2.innerHTML = '<span id="autoSignoutMesg" class="autoSignoutMesg"></span>';
            el.appendChild(el2);
            const el3 = '<span id="autoSignoutCounter" class="autoSignoutCounter"></span>';
            const el4 = document.getElementById('autoSignoutMesg');
            if (el4) el4.innerHTML = globalize.translate('SigningOut', el3);

            this.counterMsg = document.getElementById('autoSignoutCounter');
            if (!this.counterMsg) throw new Error("'autoSignoutCounter' element not found.");

            this.countdown();
        } catch {
            Dashboard.logout();
            ScreenSaverManager.hide();
        };
    }

    hide() {
        window.clearTimeout(this.timeoutId);
        const el = document.querySelector('.autoSignoutScreensaver');
        if (el) el.remove();
        return Promise.resolve();
    }
}

export default AutoSignoutScreensaver;
