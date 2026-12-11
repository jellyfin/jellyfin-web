import { describe, expect, test } from 'vitest';

import { ItemDto } from 'types/base/models/item-dto';

import { CardShape } from './shape';
import { getCardImageUrl } from './url';

const api = { basePath: 'https://example.com', configuration: {} } as never;

const episode = (extra: Partial<ItemDto> = {}): ItemDto => ({
    Id: 'episode',
    Type: 'Episode',
    SeriesId: 'series',
    SeriesPrimaryImageTag: 'seriesPrimary',
    ImageTags: {},
    ...extra
} as ItemDto);

const nextUpOptions = { preferThumb: true, inheritThumb: true, width: 400 };

describe('getCardImageUrl', () => {
    test('landscape episode card falls back to the series poster when nothing else exists', () => {
        const { imgUrl } = getCardImageUrl({ api, item: episode(), options: nextUpOptions, shape: CardShape.Backdrop });
        expect(imgUrl).toContain('/Items/series/Images/Primary');
        expect(imgUrl).toContain('tag=seriesPrimary');
    });

    test('landscape episode card still prefers the series backdrop over the poster', () => {
        const item = episode({ ParentBackdropImageTags: ['backdrop'], ParentBackdropItemId: 'series' });
        const { imgUrl } = getCardImageUrl({ api, item, options: nextUpOptions, shape: CardShape.Backdrop });
        expect(imgUrl).toContain('/Items/series/Images/Backdrop');
    });

    test('landscape episode card with episode images off still falls back to the poster', () => {
        const { imgUrl } = getCardImageUrl({
            api, item: episode(), options: { ...nextUpOptions, inheritThumb: false }, shape: CardShape.Backdrop
        });
        expect(imgUrl).toContain('/Items/series/Images/Primary');
    });

    test('landscape episode card falls back to the season poster without a series poster', () => {
        const item = episode({
            SeriesPrimaryImageTag: undefined, ParentPrimaryImageTag: 'seasonPrimary', ParentPrimaryImageItemId: 'season'
        });
        const { imgUrl } = getCardImageUrl({ api, item, options: nextUpOptions, shape: CardShape.Backdrop });
        expect(imgUrl).toContain('/Items/season/Images/Primary');
    });

    test('episode with no images anywhere has no image url', () => {
        const item = episode({ SeriesPrimaryImageTag: undefined });
        expect(getCardImageUrl({ api, item, options: nextUpOptions, shape: CardShape.Backdrop }).imgUrl).toBeUndefined();
    });
});
