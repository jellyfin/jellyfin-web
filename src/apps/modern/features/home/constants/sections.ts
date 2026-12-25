import type { FC } from 'react';

import type { HomeSectionType } from '@/constants/homeSectionType';

import type { HomeSectionProps } from '../types';

/**
 * React implementations of home sections. Types without an entry fall back to `LegacyHomeSection`.
 * Migrating a section is a one-entry change here (components live in `components/sections/`).
 */
export const SECTION_COMPONENTS: Partial<Record<HomeSectionType, FC<HomeSectionProps>>> = {};
