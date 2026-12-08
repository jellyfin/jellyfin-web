import Dashboard from '@/utils/dashboard';
import globalize from '@/lib/globalize';
import { ScreensaverPlugin } from '@/types/plugin';
import ScreenSaverManager from '@/scripts/screensavermanager';
import type { Nullable } from '@/types/nullable';

function fadeOut(elem: Element, iterations: number) {
    const keyframes = [
        { opacity: '1', offset: 0 },
        { opacity: '0', offset: 1 }];
    const timing = { duration: 1000, iterations };
    if (elem?.animate) return elem.animate(keyframes, timing);
}

class AutoSignoutScreensaver extends ScreensaverPlugin {
    name = 'AutoSignOutScreensaver';
    id = 'autosignoutscreensaver';
    supportsAnonymous = false;
    hideOnClick = true;
    hideOnMouse = true;
    hideOnKey = true;

    private counter: number | null = null;
    private interval: Nullable<ReturnType<typeof setInterval>>;

    private stopInterval() {
        if (this.interval) {
            clearInterval(this.interval);
            this.interval = null;
        }
    }

    private countdown(inst: AutoSignoutScreensaver) {
        try {
            const msgCounter = document.getElementById('autoSignoutCounter');
            if (msgCounter) msgCounter.innerHTML = `${inst.counter}`;

            if (!inst.counter) {
                inst.stopInterval();
                const elem = document.querySelector('.autoSignoutScreensaver') as HTMLElement;
                if (elem) fadeOut(elem as Element, 1);
                Dashboard.logout();
                if (elem) {
                    setTimeout(() => {
                        // call the manager hide method to emulate a normal event based exit.
                        ScreenSaverManager.hide();
                    }, 1000);
                }
            } else {
                fadeOut(msgCounter as Element, 1);
                inst.counter --;
            }
        } catch {
            Dashboard.logout();
            ScreenSaverManager.hide();
        };
    }

    async show() {
        try {
            // Stop any instance that could be running.
            this.stopInterval();

            this.counter = 3;

            await import('./style.scss');
            let e = document.querySelector('.autoSignoutScreensaver') as HTMLElement;
            if (!e) {
                e = document.createElement('div');
                e.classList.add('autoSignoutScreensaver');
                document.body.appendChild(e);
            }

            const e2 = document.createElement('div');
            if (e2) e2.innerHTML = '<span id="autoSignoutMesg" class="autoSignoutMesg"></span>';
            e.appendChild(e2);
            const e3 = '<span id="autoSignoutCounter" class="autoSignoutCounter"></span>';
            const e4 = document.getElementById('autoSignoutMesg');
            if (e4) e4.innerHTML = globalize.translate('SigningOut', e3);

            this.countdown(this);
            this.interval = setInterval(() => { 
                this.countdown(this); 
            }, 1000);
        } catch {
            Dashboard.logout();
            ScreenSaverManager.hide();
        };
    }

    hide() {
        this.stopInterval();
        const elem = document.querySelector('.autoSignoutScreensaver');
        if (elem) {
            return new Promise<void>((resolve) => {
                elem.remove();
                resolve();
            });
        }
        return Promise.resolve();
    }
}

export default AutoSignoutScreensaver;
