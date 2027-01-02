/**
 * @file
 * @copyright 2018-2026 styled-components
 * @license MIT
 */
import cssjanus from 'cssjanus';
import {
    COMMENT,
    compile,
    DECLARATION,
    IMPORT,
    RULESET,
    serialize,
    strlen,
    Middleware,
    KEYFRAMES,
    MEDIA,
    SUPPORTS
} from 'stylis';

type MiddlewareParams = Parameters<Middleware>;

function stringifyPreserveComments(
    element: MiddlewareParams[0]
): string {
    switch (element.type) {
        case IMPORT:
        case DECLARATION:
        case COMMENT:
            element.return = element.return || element.value;
            return element.return;
        case RULESET: {
            element.value = Array.isArray(element.props) ? element.props.join(',') : element.props;

            if (Array.isArray(element.children)) {
                element.children.forEach((x) => {
                    if (x.type === COMMENT) x.children = x.value;
                });
            }
        }
    }

    const serializedChildren = serialize(Array.prototype.concat(element.children), stringifyPreserveComments);
    if (strlen(serializedChildren)) {
        element.return = element.value + '{' + serializedChildren + '}';
        return element.return;
    }

    return '';
}

export function rtlTransformer(
    element: MiddlewareParams[0]
): string | void {
    if (
        element.type === KEYFRAMES
    || element.type === SUPPORTS
    || (element.type === RULESET && (!element.parent || element.parent.type === MEDIA || element.parent.type === RULESET))
    ) {
        const stringified = cssjanus.transform(stringifyPreserveComments(element));

        element.children = stringified ? compile(stringified)[0].children : [];

        element.return = '';
    }
}
