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

import React, { useState, useEffect, useMemo } from "react"

import PageRenderer from "../a2ui/PageRenderer"
import { pickLayout } from "../a2ui/layouts"
import { fetchSettings } from "../utils/settingsCache"

/*
 * Home is a page layout: src/a2ui/layouts/home.json, unless settings.pages.home
 * replaces it. The pieces it names live in src/a2ui/components. See
 * docs/design/a2ui-pages.md.
 */
const Home = () => {
	const [settings, setSettings] = useState({})

	useEffect(() => {
		// Fetch settings for home page configuration
		fetchSettings()
			.then((data) => setSettings(data))
			.catch((error) => console.warn("Could not fetch settings:", error))
	}, [])

	const layout = useMemo(() => pickLayout("home", settings), [settings])

	return <PageRenderer layout={layout} data={settings} />
}

export default Home
