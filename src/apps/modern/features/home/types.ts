import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import type { UserDto } from '@jellyfin/sdk/lib/generated-client/models/user-dto';

import type { HomeSectionType } from '@/constants/homeSectionType';

/**
 * The user fields home sections may read. Only these are passed to sections, so volatile fields such as
 * `LastActivityDate` do not reload them. Add a field here (and in `toSectionUser`) before a section reads it.
 */
export type SectionUser = Pick<UserDto, 'Id' | 'Policy' | 'Configuration'>;

/** Props shared by every home section component, React or legacy. */
export interface HomeSectionProps {
    type: HomeSectionType;
    index: number;
    user: SectionUser;
    userViews: BaseItemDto[];
}
