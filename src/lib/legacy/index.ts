// ECMAScript and DOM API polyfills are added by @vitejs/plugin-legacy (see vite.config.mts).
import './jquery';

// These patches adjust browser behavior rather than supplying missing APIs, so every build needs them.
import './domParserTextHtml';
import './elementAppendPrepend';
import './focusPreventScroll';
import './htmlMediaElement';
import './keyboardEvent';
import './mediaQueryList';
import './patchHeaders';
import './vendorStyles';
