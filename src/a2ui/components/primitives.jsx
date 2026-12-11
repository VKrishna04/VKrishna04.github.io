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
 * Layout and text primitives. No className or style props: the look comes from
 * the named variants below, so a layout written by an agent cannot break the
 * theme. Inside a hero (StaggerContext) Text and Badge are stagger items, as
 * the paragraph and the location line were in Home.jsx.
 */

import React from "react"
import { motion } from "framer-motion"
import { useStagger } from "../context"

const TEXT_CLASSES = {
	lead: "text-lg md:text-xl text-gray-300 max-w-3xl mx-auto mb-8 leading-relaxed",
	body: "text-base text-gray-300 leading-relaxed",
	muted: "text-sm text-gray-400",
}

// Full class names, so Tailwind can see them.
const COLUMN_CLASSES = {
	mobile: { 1: "grid-cols-1", 2: "grid-cols-2", 3: "grid-cols-3", 4: "grid-cols-4" },
	tablet: {
		1: "md:grid-cols-1",
		2: "md:grid-cols-2",
		3: "md:grid-cols-3",
		4: "md:grid-cols-4",
	},
	desktop: {
		1: "lg:grid-cols-1",
		2: "lg:grid-cols-2",
		3: "lg:grid-cols-3",
		4: "lg:grid-cols-4",
	},
}
const GAP_CLASSES = { small: "gap-4", medium: "gap-6", large: "gap-8" }
const HEADING_CLASSES = {
	1: "text-4xl md:text-6xl font-bold mb-6",
	2: "text-3xl md:text-4xl font-bold mb-4",
	3: "text-xl md:text-2xl font-semibold mb-3",
}

export const Page = ({ children }) => <div>{children}</div>

export const Stack = ({ align, children }) => (
	<div
		className={`flex flex-col gap-4 ${
			align === "center" ? "items-center text-center" : "items-start"
		}`}
	>
		{children}
	</div>
)

export const Columns = ({ columns, gap, children }) => {
	const { mobile = 1, tablet = mobile, desktop = tablet } = columns || {}
	return (
		<div
			className={`grid ${COLUMN_CLASSES.mobile[mobile]} ${
				COLUMN_CLASSES.tablet[tablet]
			} ${COLUMN_CLASSES.desktop[desktop]} ${
				GAP_CLASSES[gap] || GAP_CLASSES.medium
			}`}
		>
			{children}
		</div>
	)
}

// A landmark labelled by its heading. With `anchor` the id is the component id
// and data-section-anchor is set, which is what useSectionAnchors looks for.
export const Section = ({ nodeId, heading, subheading, anchor, children }) => (
	<section
		aria-labelledby={heading ? `${nodeId}-heading` : undefined}
		{...(anchor ? { id: nodeId, "data-section-anchor": "" } : {})}
		className="py-12"
	>
		{heading && (
			<h2 id={`${nodeId}-heading`} className={HEADING_CLASSES[2]}>
				{heading}
			</h2>
		)}
		{subheading && <p className={`${TEXT_CLASSES.muted} mb-6`}>{subheading}</p>}
		{children}
	</section>
)

export const Heading = ({ text, level = 2, gradient }) => {
	const Tag = `h${[1, 2, 3].includes(level) ? level : 2}`
	return (
		<Tag
			className={`${HEADING_CLASSES[level] || HEADING_CLASSES[2]} ${
				gradient ? "gradient-text" : "text-white"
			}`}
			style={
				gradient
					? {
							backgroundImage: gradient,
							backgroundSize: "100%",
							backgroundRepeat: "no-repeat",
						}
					: undefined
			}
		>
			{text}
		</Tag>
	)
}

export const Text = ({ text, variant }) => {
	const fadeInUp = useStagger()
	const className = TEXT_CLASSES[variant] || TEXT_CLASSES.body
	return fadeInUp ? (
		<motion.p className={className} variants={fadeInUp}>
			{text}
		</motion.p>
	) : (
		<p className={className}>{text}</p>
	)
}

// A short pill of text such as the location line. When `text` is empty it is
// built from icon, city and country, as Home.jsx did.
export const Badge = ({ text, icon, city, country }) => {
	const fadeInUp = useStagger()
	return (
		<motion.div
			className="flex items-center justify-center text-gray-400 mb-12"
			variants={fadeInUp}
		>
			<span className="text-lg">
				{text || `${icon || "📍"} ${city || ""}, ${country || ""}`}
			</span>
		</motion.div>
	)
}

export const Image = ({ src, alt, caption }) => (
	<figure>
		<img src={src} alt={alt} className="max-w-full h-auto rounded-lg" />
		{caption && (
			<figcaption className={`${TEXT_CLASSES.muted} mt-2`}>{caption}</figcaption>
		)}
	</figure>
)
