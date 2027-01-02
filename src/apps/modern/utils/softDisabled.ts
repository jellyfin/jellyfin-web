interface SoftDisabledOptions {
    /** The class names of the button, which are kept */
    className?: string
    /**
     * Whether the button gets the disabled look, which also blocks pointer events. Turn it off for controls that
     * style the disabled state themselves, or that should stay clickable to explain why they do nothing.
     */
    hasDisabledLook?: boolean
}

/**
 * Props that make a button act disabled without the disabled attribute, which would drop the focus from the
 * button (to the top of the page, or out of a dialog) while an action is in progress. Handlers must ignore
 * clicks themselves. The disabled class gives the button the look the disabled prop would.
 * @param isDisabled Whether the button is soft-disabled.
 * @param options The class names to keep, and whether to give the disabled look.
 */
export const getSoftDisabledProps = (
    isDisabled: boolean,
    { className, hasDisabledLook = true }: SoftDisabledOptions = {}
) => ({
    'aria-disabled': isDisabled || undefined,
    className: isDisabled && hasDisabledLook ? [ className, 'Mui-disabled' ].filter(Boolean).join(' ') : className,
    disableRipple: isDisabled
});
