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
 * Picks the layout a page renders. The defaults ship in the bundle, so a
 * settings.json with no `pages` key renders exactly as it always did and Home
 * needs no second fetch before first paint.
 *
 * A layout from settings.pages wins when it has components and passes the
 * structural checks. If it does not, the default is used and, in development,
 * the reason is logged. Binding checks need the schema and a built data model,
 * so they are left to scripts/validate-layouts.js at build time.
 */

import home from "./layouts/home.json"
import { validateLayout } from "./validate"
import { catalogNames } from "./catalog"

export const DEFAULT_LAYOUTS = { home }

export function pickLayout(page, settings) {
	const fallback = DEFAULT_LAYOUTS[page]
	const custom = settings?.pages?.[page]
	if (!Array.isArray(custom?.components)) return fallback

	const { errors } = validateLayout(custom, { known: catalogNames })
	if (errors.length === 0) return custom

	if (import.meta.env.DEV) {
		console.warn(
			`a2ui: settings.pages.${page} is invalid, using the default layout`,
			errors
		)
	}
	return fallback
}
