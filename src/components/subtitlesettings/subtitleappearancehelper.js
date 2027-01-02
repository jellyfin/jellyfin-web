/**
 * Subtitle settings visual helper.
 * @module components/subtitleSettings/subtitleAppearanceHelper
 */

export const ANCHOR_BOTTOM_CLASS = 'subtitlesAnchorBottom';

function getFontSize(settings) {
    switch (settings.textSize || '') {
        case 'smaller':
            return '.8em';
        case 'small':
            return 'inherit';
        case 'larger':
            return '2em';
        case 'extralarge':
            return '2.2em';
        case 'large':
            return '1.72em';
        case 'medium':
        default:
            return '1.36em';
    }
}

function getTextStyles(settings) {
    const list = [];

    list.push({ name: 'font-size', value: getFontSize(settings) });

    switch (settings.textWeight || '') {
        case 'bold':
            list.push({ name: 'font-weight', value: 'bold' });
            break;
        case 'normal':
        default:
            list.push({ name: 'font-weight', value: 'normal' });
            break;
    }

    switch (settings.dropShadow || '') {
        case 'raised':
            list.push({ name: 'text-shadow', value: '-0.04em -0.04em #fff, 0px -0.04em #fff, -0.04em 0px #fff, 0.04em 0.04em #000, 0px 0.04em #000, 0.04em 0px #000' });
            break;
        case 'depressed':
            list.push({ name: 'text-shadow', value: '0.04em 0.04em #fff, 0px 0.04em #fff, 0.04em 0px #fff, -0.04em -0.04em #000, 0px -0.04em #000, -0.04em 0px #000' });
            break;
        case 'uniform':
            list.push({ name: 'text-shadow', value: '#000 0px 0.03em, #000 0px -0.03em, #000 0px 0.05em, #000 0px -0.05em, #000 0.03em 0px, #000 -0.03em 0px, #000 0.03em 0.03em, #000 -0.03em 0.03em, #000 0.03em -0.03em, #000 -0.03em -0.03em, #000 0.03em 0.05em, #000 -0.03em 0.05em, #000 0.03em -0.05em, #000 -0.03em -0.05em, #000 0.05em 0px, #000 -0.05em 0px, #000 0.05em 0.03em, #000 -0.05em 0.03em, #000 0.05em -0.03em, #000 -0.05em -0.03em' });
            break;
        case 'none':
            list.push({ name: 'text-shadow', value: 'none' });
            break;
        case 'dropshadow':
        default:
            list.push({ name: 'text-shadow', value: '#000000 0px 0px 7px' });
            break;
    }

    const background = settings.textBackground || 'transparent';
    if (background) {
        list.push({ name: 'background-color', value: background });
    }

    const textColor = settings.textColor || '#ffffff';
    if (textColor) {
        list.push({ name: 'color', value: textColor });
    }

    switch (settings.font || '') {
        case 'typewriter':
            list.push({ name: 'font-family', value: '"Courier New",monospace' });
            list.push({ name: 'font-variant', value: 'none' });
            break;
        case 'print':
            list.push({ name: 'font-family', value: 'Georgia,Times New Roman,Arial,Helvetica,serif' });
            list.push({ name: 'font-variant', value: 'none' });
            break;
        case 'console':
            list.push({ name: 'font-family', value: 'Consolas,Lucida Console,Menlo,Monaco,monospace' });
            list.push({ name: 'font-variant', value: 'none' });
            break;
        case 'cursive':
            list.push({ name: 'font-family', value: 'Lucida Handwriting,Brush Script MT,Segoe Script,cursive,Quintessential,system-ui,-apple-system,BlinkMacSystemFont,sans-serif' });
            list.push({ name: 'font-variant', value: 'none' });
            break;
        case 'casual':
            list.push({ name: 'font-family', value: 'Gabriola,Segoe Print,Comic Sans MS,Chalkboard,Short Stack,system-ui,-apple-system,BlinkMacSystemFont,sans-serif' });
            list.push({ name: 'font-variant', value: 'none' });
            break;
        case 'smallcaps':
            list.push({ name: 'font-family', value: 'Copperplate Gothic,Copperplate Gothic Bold,Copperplate,system-ui,-apple-system,BlinkMacSystemFont,sans-serif' });
            list.push({ name: 'font-variant', value: 'small-caps' });
            break;
        default:
            list.push({ name: 'font-family', value: '-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Helvetica,Arial,sans-serif,Apple Color Emoji,Segoe UI Emoji,Segoe UI Symbol' });
            list.push({ name: 'font-variant', value: 'none' });
            break;
    }

    return list;
}

function getVerticalPosition(settings) {
    return Number.parseInt(settings.verticalPosition, 10);
}

/**
 * Whether the text is anchored to the bottom edge of the window.
 * Negative positions count lines up from the bottom, zero and positive positions count lines down from the top.
 */
function isAnchoredToBottom(settings) {
    return getVerticalPosition(settings) < 0;
}

function getWindowStyles(settings, preview) {
    const list = [];

    if (!preview) {
        // The window spans the whole screen; the text is pushed to the anchored edge (see ANCHOR_BOTTOM_CLASS)
        list.push({ name: 'top', value: '0' });
        list.push({ name: 'bottom', value: '0' });
    }

    return list;
}

/**
 * The vertical offset is applied as the height of a spacer element between the text and the anchored edge,
 * so it can shrink to the space the text leaves instead of pushing the text off screen.
 */
function getSpacerStyles(settings, preview) {
    const list = [];

    if (!preview) {
        const pos = getVerticalPosition(settings);
        const lineHeight = 1.35; // FIXME: It is better to read this value from element
        const lines = pos < 0 ? Math.abs(pos + 1) : pos;
        const offset = `${Number((lines * lineHeight).toFixed(3))}em`;

        // Same font size as the text, so the offset is measured in text lines
        list.push(
            { name: 'font-size', value: getFontSize(settings) },
            { name: '-webkit-flex-basis', value: offset },
            { name: 'flex-basis', value: offset }
        );
    }

    return list;
}

export function getStyles(settings, preview) {
    return {
        text: getTextStyles(settings),
        window: getWindowStyles(settings, preview),
        spacer: getSpacerStyles(settings, preview)
    };
}

function applyStyleList(styles, elem) {
    for (let i = 0, length = styles.length; i < length; i++) {
        const style = styles[i];

        elem.style[style.name] = style.value;
    }
}

export function applyStyles(elements, appearanceSettings) {
    const styles = getStyles(appearanceSettings, !!elements.preview);

    if (elements.text) {
        applyStyleList(styles.text, elements.text);
    }
    if (elements.window) {
        applyStyleList(styles.window, elements.window);

        if (!elements.preview) {
            // Anchoring uses flexbox properties set in stylesheets, so they get vendor prefixes for older engines
            elements.window.classList.toggle(ANCHOR_BOTTOM_CLASS, isAnchoredToBottom(appearanceSettings));
        }
    }
    if (elements.spacer) {
        applyStyleList(styles.spacer, elements.spacer);
    }
}
export default {
    getStyles: getStyles,
    applyStyles: applyStyles
};
