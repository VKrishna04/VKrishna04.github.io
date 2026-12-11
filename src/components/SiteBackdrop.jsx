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

/**
 * The one background every page sits on: near-black with a soft purple glow
 * top left, a cyan one bottom right and a faint dot grid, the same look as the
 * project covers. It is fixed and still, so pages do not each paint their own
 * gradient and the colour no longer shifts between routes. Pages that want
 * movement (the home particles) draw it on top of this.
 *
 * z-index -10 puts it above the body colour and below all page content.
 */
const SiteBackdrop = () => (
	<div
		aria-hidden="true"
		className="pointer-events-none fixed inset-0 -z-10"
		style={{
			backgroundColor: "#0a0a0a",
			backgroundImage: [
				"radial-gradient(60rem 40rem at 12% 8%, rgba(168,85,247,0.16), transparent 70%)",
				"radial-gradient(55rem 38rem at 92% 96%, rgba(34,211,238,0.10), transparent 70%)",
				"radial-gradient(rgba(255,255,255,0.045) 1.2px, transparent 1.2px)",
			].join(", "),
			backgroundSize: "auto, auto, 32px 32px",
		}}
	/>
)

export default SiteBackdrop
