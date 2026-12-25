import Box from '@mui/material/Box';
import classNames from 'classnames';
import React, { type FC } from 'react';

import useIndicator from 'components/indicators/useIndicator';
import RefreshIndicator from 'elements/emby-itemrefreshindicator/RefreshIndicator';
import globalize from 'lib/globalize';
import { formatDurationShort } from 'utils/duration';

import Media from '../../common/Media';
import CardInnerFooter from './CardInnerFooter';

import { ItemKind } from 'types/base/models/item-kind';
import type { ItemDto } from 'types/base/models/item-dto';
import type { CardOptions } from 'types/cardOptions';

interface CardImageContainerProps {
    item: ItemDto;
    cardOptions: CardOptions;
    coveredImage: boolean;
    overlayText: boolean | undefined;
    imgUrl: string | undefined;
    blurhash: string | undefined;
    forceName: boolean;
}

const CardTimeLeftBadge: FC<{ item: ItemDto }> = ({ item }) => {
    const runtime = item.RunTimeTicks ?? 0;
    const remaining = runtime - (item.UserData?.PlaybackPositionTicks ?? 0);
    if (remaining <= 0) return null;

    const pct = Math.min(100, Math.max(0, ((runtime - remaining) / runtime) * 100));
    const radius = 8;
    const circumference = 2 * Math.PI * radius;
    const dashOffset = circumference * (1 - (pct / 100));
    const timeLeft = globalize.translate('LabelTimeLeft', formatDurationShort(remaining));

    return (
        <Box className='cardOverlayBadge' title={timeLeft}>
            <Box
                component='svg'
                className='cardOverlayBadgeRing'
                viewBox='0 0 20 20'
                aria-hidden='true'
            >
                <circle className='cardOverlayBadgeRingTrack' cx='10' cy='10' r={radius} />
                <circle
                    className='cardOverlayBadgeRingValue'
                    cx='10'
                    cy='10'
                    r={radius}
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                />
            </Box>
            <span>{timeLeft}</span>
        </Box>
    );
};

const CardImageContainer: FC<CardImageContainerProps> = ({
    item,
    cardOptions,
    coveredImage,
    overlayText,
    imgUrl,
    blurhash,
    forceName
}) => {
    const indicator = useIndicator(item);
    const cardImageClass = classNames(
        'cardImageContainer',
        { coveredImage: coveredImage },
        { 'coveredImage-contain': coveredImage && item.Type === ItemKind.TvChannel }
    );

    return (
        <div className={cardImageClass}>
            {cardOptions.disableIndicators !== true && (
                <Box className='indicators'>
                    {indicator.getMediaSourceIndicator()}

                    <Box className='cardIndicators'>
                        {cardOptions.missingIndicator !== false
                            && indicator.getMissingIndicator()}

                        {indicator.getTimerIndicator()}
                        {indicator.getTypeIndicator()}

                        {cardOptions.showGroupCount ?
                            indicator.getChildCountIndicator() :
                            indicator.getPlayedIndicator()}

                        {(item.Type === ItemKind.CollectionFolder
                            || item.CollectionType) && (
                            <RefreshIndicator item={item} />
                        )}
                    </Box>
                </Box>
            )}

            <Media item={item} imgUrl={imgUrl} blurhash={blurhash} imageType={cardOptions.imageType} />

            {cardOptions.showTimeLeftBadge && <CardTimeLeftBadge item={item} />}

            {overlayText && (
                <CardInnerFooter
                    item={item}
                    cardOptions={cardOptions}
                    forceName={forceName}
                    overlayText={overlayText}
                    imgUrl={imgUrl}
                    progressBar={indicator.getProgressBar()}
                />
            )}

            {!overlayText && indicator.getProgressBar()}
        </div>
    );
};

export default CardImageContainer;
