#!/usr/bin/env node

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
 * Checks the page layouts: the ones in settings.pages and the defaults shipped
 * in src/a2ui/layouts. Two passes, because they catch different things.
 *
 *   1. JSON Schema (public/schemas/settings/pages.schema.json) for shape: only
 *      catalog names, only the props each one has, no className or style.
 *   2. src/a2ui/validate.js for what a schema cannot say: one root, unique ids,
 *      every reference exists, no cycles, one h1, and that bound pointers
 *      resolve in the settings. A missing pointer on a required prop is an
 *      error; anywhere else it is a warning.
 *
 * Usage: node scripts/validate-layouts.js [path/to/settings.json]
 * Part of `npm run validate:settings`.
 */

/* global process */

import fs from "fs"
import path from "path"
import { fileURLToPath } from "url"
import Ajv from "ajv"
import { resolveDerivedValues } from "../src/utils/awards.js"
import { validateLayout } from "../src/a2ui/validate.js"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const read = (file) => JSON.parse(fs.readFileSync(file, "utf8"))

const settingsFile = path.resolve(process.argv[2] || path.join(root, "public/settings.json"))
const pagesSchema = read(path.join(root, "public/schemas/settings/pages.schema.json"))
delete pagesSchema.$schema

const ajv = new Ajv({ allErrors: true, strict: false })
const validateShape = ajv.compile(pagesSchema)

const known = pagesSchema.definitions.component.properties.component.enum
const required = Object.fromEntries(
	Object.entries(pagesSchema.definitions.catalog).map(([name, entry]) => [
		name,
		entry.required.filter((prop) => prop !== "id" && prop !== "component"),
	])
)

const settings = resolveDerivedValues(read(settingsFile))
const rel = (file) => path.relative(root, file) || file

let failed = false
let checked = 0
const fail = (where, message) => {
	console.error(`❌ ${where}: ${message}`)
	failed = true
}

// Shape of a whole `pages` object, then the graph checks of each layout in it.
const checkPages = (pages, where) => {
	if (!validateShape(pages)) {
		for (const e of validateShape.errors) {
			// Most of the noise from the per-component if/then is the branch that
			// did not apply. Report only the leaves that name a real problem.
			if (e.keyword === "if") continue
			const extra = Object.values(e.params).flat().join(", ")
			fail(where, `${e.instancePath || "(root)"} ${e.message}${extra ? ` - ${extra}` : ""}`)
		}
		return
	}
	for (const [page, layout] of Object.entries(pages)) {
		if (!layout.components) continue
		checked++
		const { errors, warnings } = validateLayout(layout, { known, required, data: settings })
		warnings.forEach((w) => console.warn(`⚠️  ${where} pages.${page}: ${w}`))
		errors.forEach((e) => fail(`${where} pages.${page}`, e))
	}
}

// The defaults are validated against the real settings too, so a settings
// change that leaves a default layout pointing at nothing fails here, not in
// a visitor's browser.
const defaultsDir = path.join(root, "src/a2ui/layouts")
const defaults = Object.fromEntries(
	fs
		.readdirSync(defaultsDir)
		.filter((f) => f.endsWith(".json"))
		.map((f) => [path.basename(f, ".json"), read(path.join(defaultsDir, f))])
)
checkPages(defaults, "src/a2ui/layouts")

if (settings.pages !== undefined) checkPages(settings.pages, rel(settingsFile))

if (failed) process.exit(1)
console.log(
	`✅ ${checked} page layout${checked === 1 ? "" : "s"} valid (${Object.keys(defaults).length} default, ${
		settings.pages ? Object.keys(settings.pages).length : 0
	} in ${rel(settingsFile)})`
)
