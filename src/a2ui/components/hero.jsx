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
 * The pieces of the old Home.jsx hero, one component each. The JSX and the
 * class names are the ones Home.jsx had; what changed is that each piece now
 * gets its values as props (bound from settings by the layout) instead of
 * reading the whole settings object.
 *
 * Every piece that was a `motion` element with the stagger variants still is,
 * and takes the variants from HeroScreen through StaggerContext, so the DOM is
 * the same as before and framer-motion still staggers them in order.
 */

import React from "react"
import { motion, useReducedMotion } from "framer-motion"
import Typewriter from "typewriter-effect"
import { ArrowDownIcon } from "@heroicons/react/24/outline"
import AnimatedBackground from "../../components/AnimatedBackground"
import { parseColor } from "../../utils/themeUtils"
import { getGitHubUsername } from "../../utils/identity"
import { StaggerContext, usePageData, useStagger } from "../context"

export const HeroScreen = ({ background, animations, children, overlay }) => {
	const fadeInUp = {
		initial: { opacity: 0, y: 60 },
		animate: { opacity: 1, y: 0 },
		transition: { duration: animations?.fadeInDuration || 0.6 },
	}

	const staggerContainer = {
		animate: {
			transition: {
				staggerChildren: animations?.staggerDelay || 0.1,
			},
		},
	}

	return (
		<motion.div
			className="relative min-h-screen flex items-center justify-center overflow-hidden"
			initial={{ opacity: 0 }}
			animate={{ opacity: 1 }}
			exit={{ opacity: 0 }}
			transition={{ duration: 0.5 }}
		>
			{/* Animated Background */}
			<div className="absolute inset-0">
				<AnimatedBackground config={background} />
			</div>

			<StaggerContext.Provider value={fadeInUp}>
				<motion.div
					className="relative z-10 text-center px-4 pt-20 pb-16 max-w-6xl mx-auto"
					variants={staggerContainer}
					initial="initial"
					animate="animate"
				>
					{children}
				</motion.div>

				{/* Outside the stagger container, with an animation of its own */}
				{overlay}
			</StaggerContext.Provider>
		</motion.div>
	)
}

export const Avatar = ({ image }) => {
	const fadeInUp = useStagger()
	const data = usePageData()

	const getProfileImageUrl = () => {
		if (!image) return data.display?.profileImage

		switch (image.type) {
			case "github":
				return (
					image.customUrl ||
					`https://github.com/${
						image.devUsername || getGitHubUsername(data)
					}.png`
				)
			case "display":
				return data.display?.profileImage
			case "custom":
				return image.customUrl
			default:
				return data.display?.profileImage
		}
	}

	return (
		<motion.div className="mb-8 relative" variants={fadeInUp}>
			<div
				className="w-32 h-32 md:w-40 md:h-40 mx-auto rounded-full overflow-hidden border-4 shadow-2xl hover:scale-105 transition-transform duration-300"
				style={{
					borderColor: parseColor(
						image?.borderColor || "rgba(168, 85, 247, 0.3)"
					),
					boxShadow: `0 25px 50px -12px ${parseColor(
						image?.shadowColor || "rgba(168, 85, 247, 0.2)"
					)}`,
				}}
			>
				<img
					src={getProfileImageUrl()}
					alt={image?.altText || data.display?.officialName || "Profile"}
					className="w-full h-full object-cover hover:scale-110 transition-transform duration-500"
				/>
			</div>
			{/* Subtle pulse ring effect */}
			<div className="absolute inset-0 w-32 h-32 md:w-40 md:h-40 mx-auto rounded-full border-2 border-purple-400/20 animate-pulse"></div>
		</motion.div>
	)
}

export const HeroTitle = ({ greeting, name, gradient }) => {
	const fadeInUp = useStagger()
	const data = usePageData()

	return (
		<>
			{/* Greeting */}
			<motion.div className="mb-6" variants={fadeInUp}>
				<span className="text-xl md:text-2xl text-gray-300 font-light">
					{greeting || "Hi There! 👋🏻 I'm"}
				</span>
			</motion.div>

			{/* Name with Gradient */}
			<motion.h1
				className="text-4xl md:text-6xl lg:text-7xl font-bold mb-6 gradient-text"
				variants={fadeInUp}
				style={{
					backgroundImage:
						gradient || "linear-gradient(to right, #c770f0, #ec4899, #ef4444)",
					backgroundSize: "100%",
					backgroundRepeat: "no-repeat",
				}}
			>
				{name || data.display?.officialName || "Your Name"}
			</motion.h1>
		</>
	)
}

/* Typewriter Effect. The box keeps its height from the first paint, and
   the first string is shown whole, so there is never a lone letter and a
   gap. Reduced motion gets that first string and nothing else. */
export const TypewriterLine = ({ strings, options }) => {
	const fadeInUp = useStagger()
	const reduceMotion = useReducedMotion()
	const typewriterStrings = strings || []
	const typewriterSettings = options || {}

	return (
		<motion.div
			className="text-2xl md:text-3xl lg:text-4xl text-purple-400 font-semibold mb-8 min-h-[1.6em]"
			variants={fadeInUp}
		>
			{typewriterStrings.length > 0 &&
				(reduceMotion ? (
					<span>{typewriterStrings[0]}</span>
				) : (
					<Typewriter
						options={{
							loop: typewriterSettings.loop ?? true,
							delay: typewriterSettings.delay || 100,
						}}
						onInit={(typewriter) => {
							const deleteSpeed = typewriterSettings.deleteSpeed || 50
							typewriterStrings.forEach((text, i) => {
								if (i === 0) typewriter.pasteString(text, null)
								else typewriter.typeString(text)
								typewriter.pauseFor(2000).deleteAll(deleteSpeed)
							})
							typewriter.start()
						}}
					/>
				))}
		</motion.div>
	)
}

export const ScrollIndicator = () => (
	<motion.div
		className="absolute bottom-8 left-1/2 transform -translate-x-1/2 z-20"
		initial={{ opacity: 0, y: 20 }}
		animate={{ opacity: 1, y: 0 }}
		transition={{ delay: 1, duration: 0.6 }}
	>
		<motion.div
			animate={{ y: [0, 10, 0] }}
			transition={{ duration: 2, repeat: Infinity }}
			className="text-gray-400 hover:text-purple-400 transition-colors cursor-pointer"
		>
			<ArrowDownIcon className="w-6 h-6" />
		</motion.div>
	</motion.div>
)
