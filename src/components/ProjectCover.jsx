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

import { useState } from "react"
import { parseColor, applyOpacity } from "../utils/themeUtils"
import { nameHash } from "../utils/projectCover"

/**
 * The picture at the top of a project card. Same look as the cover SVGs in
 * public/covers (dark base, dot grid, soft glow in the project's colour). When
 * a project has no cover file, or the file fails to load, the same look is
 * drawn here from its name and accent colour, so every card has
 * a themed header and none shows a blank or white box.
 *
 * The box is always 1200x630 so the layout does not jump while images load.
 */
const ProjectCover = ({
	src = "",
	name = "",
	accent = "#a855f7",
	priority = false,
	className = "",
}) => {
	// Remember which file failed, so a new src gets a fresh try
	const [failedSrc, setFailedSrc] = useState("")

	const color = parseColor(accent) || "#a855f7"
	const seed = nameHash(name)
	const glowX = 55 + Math.round(seed * 40)
	const glowY = 5 + Math.round(((seed * 7) % 1) * 30)

	const showImage = src && failedSrc !== src

	return (
		<div
			className={`relative w-full overflow-hidden ${className}`}
			style={{ aspectRatio: "1200 / 630", backgroundColor: "#0d0c1a" }}
		>
			{showImage ? (
				<img
					src={src}
					alt={`${name} cover`}
					width={1200}
					height={630}
					loading={priority ? "eager" : "lazy"}
					fetchPriority={priority ? "high" : "auto"}
					decoding="async"
					className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
					onError={() => {
						setFailedSrc(src)
						window.dispatchEvent(new Event("projects:masonry-reflow"))
					}}
				/>
			) : (
				<div aria-hidden="true" className="absolute inset-0">
					<div
						className="absolute inset-0"
						style={{
							backgroundImage:
								"radial-gradient(rgba(255,255,255,0.09) 1.5px, transparent 1.5px)",
							backgroundSize: "24px 24px",
						}}
					/>
					<div
						className="absolute rounded-full"
						style={{
							width: "75%",
							aspectRatio: "1 / 1",
							left: `${glowX}%`,
							top: `${glowY}%`,
							transform: "translate(-50%, -50%)",
							background: `radial-gradient(circle, ${applyOpacity(
								color,
								0.55
							)} 0%, ${applyOpacity(color, 0)} 70%)`,
						}}
					/>
					<div className="absolute inset-y-0 left-[7%] right-[10%] flex flex-col justify-center gap-2">
						<div
							className="h-2.5 w-2.5 rounded-full"
							style={{ backgroundColor: color }}
						/>
						<div className="text-2xl font-extrabold leading-tight text-white break-words">
							{name}
						</div>
						<div
							className="h-1 w-12 rounded-full"
							style={{ backgroundColor: color }}
						/>
					</div>
				</div>
			)}
		</div>
	)
}

export default ProjectCover
