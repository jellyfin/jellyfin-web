/**
 * Builds placeholder cards for a home-section items container while its data loads.
 * The real card markup replaces this content in ItemsContainer#onDataFetched.
 */
export const getHomeSectionSkeletonHtml = (count = 6) => {
    let html = '';

    for (let i = 0; i < count; i++) {
        html += '<div class="homeSectionSkeletonCard" aria-hidden="true">'
            + '<div class="homeSectionSkeletonImage">'
            + '<div class="homeSectionSkeletonBadge"></div>'
            + '</div>'
            + '<div class="homeSectionSkeletonLine"></div>'
            + '<div class="homeSectionSkeletonLine homeSectionSkeletonLine-short"></div>'
            + '</div>';
    }

    return html;
};
