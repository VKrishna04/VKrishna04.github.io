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

import { useState, useEffect } from "react";

const PrivacyNotice = () => {
	const [showNotice, setShowNotice] = useState(false);

	useEffect(() => {
		// Check if user has already acknowledged the notice
		const hasAcknowledged = localStorage.getItem("privacy-notice-acknowledged");
		if (!hasAcknowledged) {
			setShowNotice(true);
		}
	}, []);

	const handleAcknowledge = () => {
		localStorage.setItem("privacy-notice-acknowledged", "true");
		setShowNotice(false);
	};

	if (!showNotice) return null;

	return (
		<div
			role="region"
			aria-label="Local storage notice"
			className="fixed inset-x-0 bottom-0 z-50 border-t border-white/10 bg-gray-950/95 backdrop-blur-md px-4 py-2 text-white"
		>
			<div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
				<p className="text-xs text-white/80">
					This site uses local storage to cache GitHub data and an anonymous
					visit counter. No personal data is stored or shared.
				</p>
				<button
					onClick={handleAcknowledge}
					className="shrink-0 min-h-[28px] px-3 py-1 bg-primary-500 text-white text-xs rounded hover:bg-primary-600 transition-colors"
				>
					Got it
				</button>
			</div>
		</div>
	);
};

export default PrivacyNotice;
