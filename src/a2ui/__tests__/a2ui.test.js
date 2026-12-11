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


import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import { resolvePointer, resolveValue, resolveProps, isVisible, collectPointers } from "../bindings.js"
import { validateLayout } from "../validate.js"

const home = JSON.parse(fs.readFileSync(new URL("../layouts/home.json", import.meta.url), "utf8"))
const known = ["HeroScreen", "HeroTitle", "Text", "Badge", "Heading", "Page", "Stack"]

test("pointers follow RFC 6901", () => {
	const data = { a: { "b/c": 1, "d~e": 2 }, list: ["x", "y"], zero: 0, no: false }
	assert.equal(resolvePointer(data, "/a/b~1c"), 1)
	assert.equal(resolvePointer(data, "/a/d~0e"), 2)
	assert.equal(resolvePointer(data, "/list/1"), "y")
	assert.equal(resolvePointer(data, "/list/9"), undefined)
	assert.equal(resolvePointer(data, "/zero"), 0)
	assert.equal(resolvePointer(data, ""), data)
	assert.equal(resolvePointer(data, "/missing/deeper"), undefined)
	assert.equal(resolvePointer(data, "/toString"), undefined)
})

test("defaults apply only when the pointer resolves to undefined", () => {
	const data = { off: false, empty: "", n: 0 }
	assert.equal(resolveValue({ "@path": "/off", default: true }, data), false)
	assert.equal(resolveValue({ "@path": "/empty", default: "x" }, data), "")
	assert.equal(resolveValue({ "@path": "/n", default: 5 }, data), 0)
	assert.equal(resolveValue({ "@path": "/gone", default: "x" }, data), "x")
	assert.equal(resolveValue("literal", data), "literal")
})

test("resolveProps leaves structural fields alone", () => {
	const props = resolveProps(
		{ id: "a", component: "Text", children: ["b"], text: { "@path": "/t" }, variant: "lead" },
		{ t: "hi" }
	)
	assert.deepEqual(props, { text: "hi", variant: "lead" })
})

test("visible hides on a falsy or unresolved binding", () => {
	const node = { id: "a", component: "Badge", visible: { "@path": "/show" } }
	assert.equal(isVisible(node, { show: true }), true)
	assert.equal(isVisible(node, { show: false }), false)
	assert.equal(isVisible(node, {}), false)
	assert.equal(isVisible({ id: "b", component: "Badge" }, {}), true)
})

test("collectPointers lists every bound path once", () => {
	const paths = collectPointers(home.components)
	assert.ok(paths.includes("/home/name"))
	assert.equal(new Set(paths).size, paths.length)
})

test("the shipped home layout has no errors", () => {
	const { errors } = validateLayout(home, {
		known: [...known, "Avatar", "Typewriter", "ButtonRow", "SocialLinks", "ScrollIndicator"],
	})
	assert.deepEqual(errors, [])
})

const layout = (components) => ({ version: 1, components })
const errorsOf = (components, extra = {}) => validateLayout(layout(components), { known, ...extra }).errors

test("graph problems are errors", () => {
	assert.ok(errorsOf([{ id: "a", component: "Page" }]).some((e) => /root/.test(e)))
	assert.ok(errorsOf([{ id: "root", component: "Nope" }]).some((e) => /Nope/.test(e)))
	assert.ok(errorsOf([{ id: "root", component: "Page" }, { id: "root", component: "Page" }]).some((e) => /duplicate|unique/i.test(e)))
	assert.ok(errorsOf([{ id: "root", component: "Page", children: ["ghost"] }]).some((e) => /ghost/.test(e)))
	assert.ok(
		errorsOf([
			{ id: "root", component: "Page", children: ["a"] },
			{ id: "a", component: "Stack", children: ["root"] },
		]).some((e) => /cycle|twice/i.test(e))
	)
	assert.ok(
		errorsOf([
			{ id: "root", component: "Page", children: ["a", "a"] },
			{ id: "a", component: "Heading", level: 1, text: "x" },
		]).some((e) => /twice|more than once/i.test(e))
	)
})

test("a malformed pointer and a missing required prop are errors", () => {
	assert.ok(errorsOf([{ id: "root", component: "Heading", level: 1, text: { "@path": "no-slash" } }]).length > 0)
	assert.ok(errorsOf([{ id: "root", component: "Heading", level: 1 }], { required: { Heading: ["text"] } }).length > 0)
})

test("a required prop bound to nothing is an error, an optional one a warning", () => {
	const components = [{ id: "root", component: "Heading", level: 1, text: { "@path": "/nope" }, gradient: { "@path": "/nope2" } }]
	const r = validateLayout(layout(components), { known, required: { Heading: ["text"] }, data: {} })
	assert.equal(r.errors.length, 1)
	assert.equal(r.warnings.length, 1)
})

test("more than one h1 is an error", () => {
	const r = errorsOf([
		{ id: "root", component: "Page", children: ["a", "b"] },
		{ id: "a", component: "Heading", level: 1, text: "x" },
		{ id: "b", component: "Heading", level: 1, text: "y" },
	])
	assert.ok(r.some((e) => /h1|level 1/i.test(e)))
})
