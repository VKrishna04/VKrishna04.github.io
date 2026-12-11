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

import React from "react";
import ReactDOM from "react-dom/client";
import "./index.css";
import "./styles.css";
import "./a11y.css";
import App from "./App.jsx";

// Initialize build-time verified protection system
import "./utils/build-time-protection.js";

// Offline support: a reload with no network should show the site, not the
// browser's error page.
import { registerServiceWorker } from "./registerSW.js";

registerServiceWorker();

import { registerWebMcpTools } from "./webmcp.js";

registerWebMcpTools();

ReactDOM.createRoot(document.getElementById("root")).render(
	<React.StrictMode>
		<App />
	</React.StrictMode>
);
