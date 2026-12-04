import Dashboard from '@/utils/dashboard';
import globalize from '@/lib/globalize';
import { ScreensaverPlugin } from '@/types/plugin';
import ScreenSaverManager from '@/scripts/screensavermanager';
import type { Nullable } from '@/types/nullable';

function fadeOut(elem: Element, iterations: number) {
    const keyframes = [
        { opacity: '1', offset: 0 },
        { opacity: '0', offset: 1 }];
    const timing = { duration: 1000, iterations: iterations };
    if (elem?.animate) return elem.animate(keyframes, timing);
}

class AutoLogoutScreensaver extends ScreensaverPlugin {
    name = 'AutoLogoutScreensaver';
    version = '1.0';
    id = 'autologoutscreensaver';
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

    private countdown() {
        try {
            const msgCounter = document.getElementById('autoLogoutCounter');
            if (msgCounter) msgCounter.innerHTML = '' + this.counter;

            if (!this.counter) {
                this.stopInterval();
                const elem = document.querySelector('.autoLogoutScreenSaver') as HTMLElement;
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
                this.counter --;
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
            let elem = document.querySelector('.autoLogoutScreenSaver') as HTMLElement;
            if (!elem) {
                elem = document.createElement('div');
                elem.classList.add('autoLogoutScreenSaver');
                document.body.appendChild(elem);
            }

            const elem2 = document.createElement('div');
            elem2.classList.add('autoLogoutText');
            elem2.innerHTML = '<span id="autoLogoutMesg" class="autoLogoutMesg"></span>';
            elem2.innerHTML += '<br><span id="autoLogoutCounter" class="autoLogoutCounter"></span>';
            elem.appendChild(elem2);

            const _msg_ = document.getElementById('autoLogoutMesg');
            if (_msg_) _msg_.innerHTML = globalize.translate('SigningOut');

            this.countdown();
            this.interval = setInterval(this.countdown.bind(this), 1000);
        } catch {
            Dashboard.logout();
            ScreenSaverManager.hide();
        };
    }

    hide() {
        this.stopInterval();
        const elem = document.querySelector('.autoLogoutScreenSaver');
        if (elem) {
            return new Promise<void>((resolve) => {
                elem.remove();
                resolve();
            });
        }
        return Promise.resolve();
    }
}

export default AutoLogoutScreensaver;
