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
 * Bindings for page layouts (see docs/design/a2ui-pages.md).
 *
 * A prop in a layout is a literal or {"@path": "/json/pointer", "default": x}.
 * The pointer is RFC 6901 and is read from the page's data model, which is the
 * resolved settings object. Plain JS with no imports, so the renderer, the
 * build-time validator and the endpoint generator all share it.
 */

/** True for {"@path": "..."}. A literal object that merely has other keys is not one. */
export const isBinding = (value) =>
	value !== null &&
	typeof value === "object" &&
	!Array.isArray(value) &&
	typeof value["@path"] === "string"

/** An RFC 6901 pointer is "" (the whole document) or "/" followed by tokens. */
export const isPointer = (pointer) =>
	typeof pointer === "string" && (pointer === "" || pointer.startsWith("/"))

/**
 * Reads a JSON pointer. Returns undefined for anything that does not resolve,
 * including a malformed pointer and a step through a non-object.
 */
export function resolvePointer(data, pointer) {
	if (!isPointer(pointer)) return undefined
	if (pointer === "") return data
	let node = data
	for (const raw of pointer.slice(1).split("/")) {
		if (node === null || typeof node !== "object") return undefined
		// "~1" first, then "~0", so "~01" decodes to "~1" and not "/".
		const token = raw.replace(/~1/g, "/").replace(/~0/g, "~")
		if (Array.isArray(node) && !/^(0|[1-9]\d*)$/.test(token)) return undefined
		if (!Object.hasOwn(node, token)) return undefined
		node = node[token]
	}
	return node
}

/** A literal comes back as it is; a binding is read, with its default on undefined. */
export function resolveValue(value, data) {
	if (!isBinding(value)) return value
	const found = resolvePointer(data, value["@path"])
	return found === undefined ? value.default : found
}

/** Resolves every prop of a component except the structural ones. */
export function resolveProps(component, data) {
	const props = {}
	for (const [key, value] of Object.entries(component)) {
		if (STRUCTURAL.has(key)) continue
		props[key] = resolveValue(value, data)
	}
	return props
}

/** Keys that describe the tree and are not component props. */
export const STRUCTURAL = new Set([
	"id",
	"component",
	"children",
	"child",
	"overlay",
	"visible",
])

/** Every distinct pointer a layout binds, sorted. The endpoint ships only these. */
export function collectPointers(components) {
	const pointers = new Set()
	for (const component of components || []) {
		for (const [key, value] of Object.entries(component)) {
			if (isBinding(value) && (key === "visible" || !STRUCTURAL.has(key))) {
				pointers.add(value["@path"])
			}
		}
	}
	return [...pointers].sort()
}

/** True when a component should render: `visible` absent means yes, falsy means no. */
export function isVisible(component, data) {
	if (!("visible" in component)) return true
	return Boolean(resolveValue(component.visible, data))
}
