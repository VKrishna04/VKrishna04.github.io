/*
 * Copyright 2025 Krishna GSVV
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */


/*
 * The catalog: the only components a layout can name. The props each one takes
 * are described in public/schemas/settings/pages.schema.json, which is the
 * source of truth; this file only maps names to React.
 *
 * Everything is imported eagerly. Home's entries have to be, so first paint
 * does not wait on a chunk. Heavier entries added by later pages are the ones
 * to React.lazy.
 */

import { HeroScreen, Avatar, HeroTitle, TypewriterLine, ScrollIndicator } from "./components/hero"
import ButtonRow from "./components/ButtonRow"
import SocialLinks from "./components/SocialLinks"
import { Page, Stack, Columns, Section, Heading, Text, Badge, Image } from "./components/primitives"

export const catalog = {
	Page,
	Section,
	Columns,
	Stack,
	Heading,
	Text,
	Badge,
	Image,
	HeroScreen,
	Avatar,
	HeroTitle,
	Typewriter: TypewriterLine,
	ButtonRow,
	SocialLinks,
	ScrollIndicator,
}

export const catalogNames = Object.keys(catalog)
