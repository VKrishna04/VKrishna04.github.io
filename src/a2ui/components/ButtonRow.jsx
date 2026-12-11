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


import React, { useState } from "react"
import { motion } from "framer-motion"
import { Link } from "react-router-dom"
import {
	ArrowDownIcon,
	DocumentArrowDownIcon,
	DocumentDuplicateIcon,
	CheckCircleIcon,
} from "@heroicons/react/24/outline"
import { getButtonStyles } from "../../utils/themeUtils"
import { buildPortfolioDigest } from "../portfolioDigest"
import { usePageData, useStagger } from "../context"

// Icon mapping for buttons
const buttonIconMap = {
	ArrowDownIcon,
	DocumentArrowDownIcon,
}

const getButtonIcon = (iconName) => {
	return buttonIconMap[iconName]
}

/* Call to action buttons from home.buttons, then the copy-all-data button. */
const ButtonRow = ({ buttons, copyData }) => {
	const fadeInUp = useStagger()
	// The digest describes the whole portfolio, so it reads the full data model
	// rather than one bound prop.
	const data = usePageData()
	const [hoveredButton, setHoveredButton] = useState(null)
	const [copiedAllData, setCopiedAllData] = useState(false)

	const defaults = {
		enabled: true,
		format: "markdown",
		label: "Copy All Data",
		copiedLabel: "Copied All Data",
		tooltip: "Copy this portfolio as text an AI can read",
		successDurationMs: 2200,
	}

	const copyDataConfig = {
		...defaults,
		...(copyData || {}),
	}

	const copyAllDataToClipboard = async () => {
		const text = buildPortfolioDigest(data, copyDataConfig.format)
		const holdFor = copyDataConfig.successDurationMs
		try {
			await navigator.clipboard.writeText(text)
			setCopiedAllData(true)
			setTimeout(() => setCopiedAllData(false), holdFor)
		} catch {
			try {
				const el = document.createElement("textarea")
				el.value = text
				document.body.appendChild(el)
				el.select()
				document.execCommand("copy")
				document.body.removeChild(el)
				setCopiedAllData(true)
				setTimeout(() => setCopiedAllData(false), holdFor)
			} catch (error) {
				console.warn("Could not copy portfolio data:", error)
			}
		}
	}

	return (
		<motion.div
			className="flex flex-col sm:flex-row gap-4 justify-center items-center mb-12 relative z-20"
			variants={fadeInUp}
		>
			{buttons?.map((button, index) => {
				const ButtonIcon = getButtonIcon(button.icon)
				const isHovered = hoveredButton === index
				if (button.type === "primary") {
					return (
						<Link key={index} to={button.link}>
							<motion.div
								className="group relative inline-flex items-center px-8 py-3 font-semibold rounded-full transition-all duration-300 shadow-lg cursor-pointer"
								style={getButtonStyles(button, false)}
								whileHover={{ scale: 1.05 }}
								whileTap={{ scale: 0.95 }}
							>
								{button.text}
								{ButtonIcon && (
									<ButtonIcon className="ml-2 w-4 h-4 group-hover:translate-y-1 transition-transform" />
								)}
							</motion.div>
						</Link>
					)
				} else if (button.type === "outline") {
					return (
						<Link key={index} to={button.link}>
							<motion.div
								className="group relative inline-flex items-center px-8 py-3 border-2 font-semibold rounded-full transition-all duration-300 cursor-pointer hover:bg-opacity-100"
								style={getButtonStyles(button, isHovered)}
								onMouseEnter={() => setHoveredButton(index)}
								onMouseLeave={() => setHoveredButton(null)}
								whileHover={{ scale: 1.05 }}
								whileTap={{ scale: 0.95 }}
							>
								{button.text}
								{ButtonIcon && (
									<ButtonIcon className="ml-2 w-4 h-4 group-hover:translate-y-1 transition-transform" />
								)}
							</motion.div>
						</Link>
					)
				}
				return null
			})}
			{copyDataConfig.enabled && (
				<motion.button
					type="button"
					onClick={copyAllDataToClipboard}
					className={`group relative inline-flex items-center px-8 py-3 border-2 font-semibold rounded-full transition-all duration-300 cursor-pointer ${
						copiedAllData
							? "text-green-300 border-green-500/60 bg-green-500/10"
							: "text-cyan-300 border-cyan-400/50 hover:border-cyan-300 hover:bg-cyan-500/10"
					}`}
					whileHover={{ scale: 1.05 }}
					whileTap={{ scale: 0.95 }}
					title={copyDataConfig.tooltip}
				>
					{copiedAllData ? (
						<CheckCircleIcon className="mr-2 w-4 h-4" />
					) : (
						<DocumentDuplicateIcon className="mr-2 w-4 h-4" />
					)}
					{copiedAllData ? copyDataConfig.copiedLabel : copyDataConfig.label}
				</motion.button>
			)}
		</motion.div>
	)
}

export default ButtonRow
