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


import React, { Component, useMemo } from "react"
import { catalog } from "./catalog"
import { isVisible, resolveProps } from "./bindings"
import { PageDataContext } from "./context"

// One bad node must not blank the page. It renders nothing and says why in
// development.
class NodeBoundary extends Component {
	state = { failed: false }

	static getDerivedStateFromError() {
		return { failed: true }
	}

	componentDidCatch(error) {
		if (import.meta.env.DEV) {
			console.warn(`a2ui: "${this.props.nodeId}" failed to render`, error)
		}
	}

	render() {
		return this.state.failed ? null : this.props.children
	}
}

/**
 * Renders a validated layout from its root. `data` is the data model that
 * bindings read from. Validation is the caller's job (see layouts.js), so this
 * only guards the walk against a repeated id.
 */
const PageRenderer = ({ layout, data }) => {
	const byId = useMemo(
		() => new Map(layout.components.map((c) => [c.id, c])),
		[layout]
	)

	const renderNode = (id, trail) => {
		const node = byId.get(id)
		if (!node || trail.includes(id)) return null
		if (!isVisible(node, data)) return null

		const Component = catalog[node.component]
		if (!Component) {
			if (import.meta.env.DEV) {
				console.warn(`a2ui: unknown component "${node.component}"`)
			}
			return null
		}

		const next = [...trail, id]
		const render = (ids) => ids.map((childId) => renderNode(childId, next))
		const children = Array.isArray(node.children)
			? render(node.children)
			: node.child
				? renderNode(node.child, next)
				: undefined

		return (
			<NodeBoundary key={id} nodeId={id}>
				<Component
					{...resolveProps(node, data)}
					nodeId={id}
					overlay={Array.isArray(node.overlay) ? render(node.overlay) : undefined}
				>
					{children}
				</Component>
			</NodeBoundary>
		)
	}

	return (
		<PageDataContext.Provider value={data}>
			{renderNode("root", [])}
		</PageDataContext.Provider>
	)
}

export default PageRenderer
