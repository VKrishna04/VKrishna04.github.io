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
 * The checks on a page layout that JSON Schema cannot express: one root,
 * unique ids, every reference exists, no cycles, nothing reachable twice, one
 * h1, and that bound pointers resolve in the data model.
 *
 * Shape (types, enums, unknown props) is the schema's job and is checked at
 * build time by scripts/validate-layouts.js. This file is plain JS with no
 * imports beyond bindings.js so the renderer can run it too.
 */

import { isBinding, isPointer, resolvePointer, STRUCTURAL } from "./bindings.js"

/** Fields that hold ids of other components. */
const REFERENCE_FIELDS = ["children", "overlay"]

/** Components that always render an h1, besides Heading with level 1. */
const H1_COMPONENTS = new Set(["HeroTitle"])

const childIds = (component) => [
	...REFERENCE_FIELDS.flatMap((field) =>
		Array.isArray(component[field]) ? component[field] : []
	),
	...(typeof component.child === "string" ? [component.child] : []),
]

/**
 * @param {object} layout     {version, components: [...]}
 * @param {object} options
 * @param {Iterable<string>} options.known   Catalog names a layout may use.
 * @param {object} [options.required]        {Name: [prop, ...]} that must resolve.
 * @param {object} [options.data]            Data model. Omit to skip binding checks.
 * @returns {{errors: string[], warnings: string[]}}
 */
export function validateLayout(layout, { known, required = {}, data } = {}) {
	const errors = []
	const warnings = []
	const knownNames = new Set(known)
	const components = layout?.components

	if (!Array.isArray(components) || components.length === 0) {
		return { errors: ["layout has no components"], warnings }
	}

	const byId = new Map()
	for (const component of components) {
		const id = component?.id
		if (typeof id !== "string" || !/^[a-z0-9-]+$/.test(id)) {
			errors.push(`component id ${JSON.stringify(id)} must match [a-z0-9-]+`)
			continue
		}
		if (byId.has(id)) errors.push(`duplicate component id "${id}"`)
		else byId.set(id, component)
		if (!knownNames.has(component.component)) {
			errors.push(
				`"${id}": unknown component ${JSON.stringify(component.component)}`
			)
		}
	}

	if (!byId.has("root")) errors.push('no component has id "root"')

	// Walk from the root. A component met twice is either a cycle or a shared
	// child, and either would render the same id in two places.
	const seen = new Set()
	const walk = (id, trail) => {
		const component = byId.get(id)
		if (!component) return
		if (trail.includes(id)) {
			errors.push(`cycle: ${[...trail, id].join(" > ")}`)
			return
		}
		if (seen.has(id)) {
			errors.push(`"${id}" is reachable more than once`)
			return
		}
		seen.add(id)
		for (const next of childIds(component)) {
			if (!byId.has(next)) {
				errors.push(`"${id}" refers to "${next}", which does not exist`)
			} else {
				walk(next, [...trail, id])
			}
		}
	}
	if (byId.has("root")) walk("root", [])

	for (const id of byId.keys()) {
		if (!seen.has(id) && byId.has("root")) {
			warnings.push(`"${id}" is not reachable from root`)
		}
	}

	// One h1 per page. Only the reachable tree counts.
	const h1 = [...seen].filter((id) => {
		const component = byId.get(id)
		return (
			H1_COMPONENTS.has(component.component) ||
			(component.component === "Heading" && component.level === 1)
		)
	})
	if (h1.length > 1) errors.push(`more than one h1: ${h1.join(", ")}`)
	if (h1.length === 0 && byId.has("root")) warnings.push("the page has no h1")

	// Bindings. A malformed pointer is always an error. A pointer that does not
	// resolve is an error on a required prop and a warning anywhere else, and
	// neither when the binding carries a default.
	for (const id of seen) {
		const component = byId.get(id)
		for (const [key, value] of Object.entries(component)) {
			if (!isBinding(value)) continue
			const pointer = value["@path"]
			if (!isPointer(pointer)) {
				errors.push(`"${id}".${key}: "${pointer}" is not a JSON pointer`)
				continue
			}
			if (data === undefined || "default" in value) continue
			if (resolvePointer(data, pointer) !== undefined) continue
			const isRequired = (required[component.component] || []).includes(key)
			const message = `"${id}".${key}: ${pointer} does not resolve`
			if (isRequired) errors.push(message)
			else warnings.push(message)
		}
		for (const name of required[component.component] || []) {
			if (!STRUCTURAL.has(name) && !(name in component)) {
				errors.push(`"${id}" (${component.component}) needs "${name}"`)
			}
		}
	}

	return { errors, warnings }
}
