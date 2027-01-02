import { MILLISECONDS_PER_MINUTE, TICKS_PER_MILLISECOND } from 'constants/time';
import globalize from 'lib/globalize';
import datetime from 'scripts/datetime';

import dialogHelper from '../dialogHelper/dialogHelper';
import { sleepTimer } from '../playback/playbackmanager';

import '../../elements/emby-button/emby-button';
import '../../elements/emby-button/paper-icon-button-light';
import 'material-design-icons-iconfont';
import './sleepTimerSheet.scss';

const PRESET_MINUTES = [5, 15, 30, 60];
const MIN_CUSTOM_MINUTES = 1;
const MAX_CUSTOM_MINUTES = 240;
const REPEAT_DELAY_MS = 500;
const REPEAT_INTERVAL_MS = 100;

let customMinutes = 20;

function getHtml() {
    const presets = PRESET_MINUTES.map(minutes => `
        <button type="button" class="sleepTimerPreset" data-minutes="${minutes}" aria-label="${globalize.translate('ValueMinutes', minutes)}">
            <span class="sleepTimerPresetValue" aria-hidden="true">${minutes}</span>
            <span class="sleepTimerPresetUnit" aria-hidden="true">${globalize.translate('SleepTimerMinutesShort')}</span>
        </button>`).join('');

    return `
        <h2 class="sleepTimerSheetTitle">${globalize.translate('SleepTimer')}</h2>
        <p class="sleepTimerRemaining hide"></p>
        <div class="sleepTimerPresets">${presets}</div>
        <div class="sleepTimerCustom">
            <button is="paper-icon-button-light" type="button" class="btnSleepTimerDecrement" data-step="-1" title="${globalize.translate('SleepTimerDecrease')}">
                <span class="material-icons remove" aria-hidden="true"></span>
            </button>
            <div class="sleepTimerCustomValue" aria-live="polite"></div>
            <button is="paper-icon-button-light" type="button" class="btnSleepTimerIncrement" data-step="1" title="${globalize.translate('SleepTimerIncrease')}">
                <span class="material-icons add" aria-hidden="true"></span>
            </button>
            <button type="button" class="btnSleepTimerStart" title="${globalize.translate('ButtonStart')}">
                <span class="material-icons check" aria-hidden="true"></span>
            </button>
        </div>
        <button is="emby-button" type="button" class="btnSleepTimerOff button-flat hide">
            <span class="material-icons timer_off" aria-hidden="true"></span>
            <span>${globalize.translate('SleepTimerTurnOff')}</span>
        </button>`;
}

function bindRepeatingButton(button: HTMLElement, onStep: () => void) {
    let delayTimeout: ReturnType<typeof setTimeout> | undefined;
    let repeatInterval: ReturnType<typeof setInterval> | undefined;

    const stop = () => {
        clearTimeout(delayTimeout);
        clearInterval(repeatInterval);
        delayTimeout = undefined;
        repeatInterval = undefined;
    };

    button.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        stop();
        onStep();
        delayTimeout = setTimeout(() => {
            repeatInterval = setInterval(onStep, REPEAT_INTERVAL_MS);
        }, REPEAT_DELAY_MS);
    });
    for (const type of ['pointerup', 'pointerleave', 'pointercancel']) {
        button.addEventListener(type, stop);
    }
    // Pointer presses are handled above, so only react to the keyboard or missing pointer events (iOS < 13) here
    button.addEventListener('click', (e) => {
        if (e.detail === 0 || !window.PointerEvent) onStep();
    });
    button.addEventListener('contextmenu', (e) => e.preventDefault());

    return stop;
}

function show(): Promise<void> {
    const dlg = dialogHelper.createDialog({
        removeOnClose: true,
        scrollY: false,
        entryAnimation: 'slideup',
        exitAnimation: 'slidedown',
        entryAnimationDuration: 200,
        exitAnimationDuration: 150
    });
    dlg.classList.add('sleepTimerSheet');
    dlg.innerHTML = getHtml();

    const remainingElem = dlg.querySelector('.sleepTimerRemaining') as HTMLElement;
    const offButton = dlg.querySelector('.btnSleepTimerOff') as HTMLElement;
    const customValueElem = dlg.querySelector('.sleepTimerCustomValue') as HTMLElement;

    const updateCustomValue = () => {
        customValueElem.textContent = globalize.translate('ValueMinutes', customMinutes);
    };

    const updateRemaining = () => {
        const remainingTime = sleepTimer.getRemainingTime();
        remainingElem.classList.toggle('hide', remainingTime === undefined);
        offButton.classList.toggle('hide', remainingTime === undefined);
        if (remainingTime !== undefined) {
            remainingElem.textContent = globalize.translate('SleepTimerRemaining',
                datetime.getDisplayRunningTime(remainingTime * TICKS_PER_MILLISECOND));
        }
    };

    const start = (minutes: number) => {
        sleepTimer.start(minutes * MILLISECONDS_PER_MINUTE);
        dialogHelper.close(dlg);
    };

    for (const preset of dlg.querySelectorAll<HTMLElement>('.sleepTimerPreset')) {
        preset.addEventListener('click', () => start(Number(preset.dataset.minutes)));
    }

    const stopRepeating = [...dlg.querySelectorAll<HTMLElement>('[data-step]')].map(button =>
        bindRepeatingButton(button, () => {
            customMinutes = Math.min(MAX_CUSTOM_MINUTES,
                Math.max(MIN_CUSTOM_MINUTES, customMinutes + Number(button.dataset.step)));
            updateCustomValue();
        })
    );

    dlg.querySelector('.btnSleepTimerStart')?.addEventListener('click', () => start(customMinutes));

    offButton.addEventListener('click', () => {
        sleepTimer.cancel();
        dialogHelper.close(dlg);
    });

    updateCustomValue();
    updateRemaining();
    const remainingInterval = setInterval(updateRemaining, 1000);

    return dialogHelper.open(dlg).then(() => {
        clearInterval(remainingInterval);
        for (const stop of stopRepeating) stop();
    });
}

export default {
    show
};
