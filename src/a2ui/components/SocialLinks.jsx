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


import React from "react"
import { motion } from "framer-motion"
import {
	FaGithub,
	FaLinkedin,
	FaTwitter,
	FaInstagram,
	FaDiscord,
	FaYoutube,
	FaTwitch,
	FaTiktok,
	FaMedium,
	FaDev,
	FaStackOverflow,
	FaDribbble,
	FaBehance,
	FaCodepen,
} from "react-icons/fa"
import { getSocialLinkStyles } from "../../utils/themeUtils"
import { useStagger } from "../context"

// Icon mapping for social links
const iconMap = {
	FaGithub,
	FaLinkedin,
	FaTwitter,
	FaInstagram,
	FaDiscord,
	FaYoutube,
	FaTwitch,
	FaTiktok,
	FaMedium,
	FaDev,
	FaStackOverflow,
	FaDribbble,
	FaBehance,
	FaCodepen,
}

/* The enabled platforms that have a URL and are switched on for `filter`. */
const SocialLinks = ({ platforms, filter }) => {
	const fadeInUp = useStagger()

	const socialLinks = (platforms || []).filter(
		(platform) =>
			platform.enabled &&
			platform.url &&
			platform.url.trim() !== "" &&
			platform[filter]
	)

	return (
		<motion.div className="flex justify-center space-x-6" variants={fadeInUp}>
			{socialLinks.map((social, index) => {
				const IconComponent = iconMap[social.icon]
				return IconComponent ? (
					<motion.a
						key={index}
						href={social.url}
						target="_blank"
						rel="noopener noreferrer"
						className="transition-all duration-300 hover:scale-110"
						style={getSocialLinkStyles(social, false)}
						onMouseEnter={(e) =>
							Object.assign(
								e.currentTarget.style,
								getSocialLinkStyles(social, true)
							)
						}
						onMouseLeave={(e) =>
							Object.assign(
								e.currentTarget.style,
								getSocialLinkStyles(social, false)
							)
						}
						whileHover={{
							scale: 1.2,
							y: -5,
							rotate: [0, -10, 10, 0],
						}}
						whileTap={{ scale: 0.9 }}
						aria-label={social.label}
					>
						<IconComponent className="w-6 h-6" />
					</motion.a>
				) : null
			})}
		</motion.div>
	)
}

export default SocialLinks
