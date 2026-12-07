(() => {
    "use strict";

    const postList = document.getElementById("post-list");
    const postPage = document.getElementById("post-page");
    const postContent = document.getElementById("post-content");
    const archiveSection = postList.closest(".writing-section");
    const backButtons = [
        document.getElementById("back-btn"),
        document.getElementById("back-btn-bottom")
    ];
    const year = document.getElementById("current-year");
    const postCache = new Map();
    const postMetadata = new Map();
    let markedPromise;

    if (year) year.textContent = String(new Date().getFullYear());

    function setMessage(message, className = "loading-note") {
        const paragraph = document.createElement("p");
        paragraph.className = className;
        paragraph.textContent = message;
        postList.replaceChildren(paragraph);
    }

    function loadMarkdownParser() {
        if (window.marked && typeof window.marked.parse === "function") {
            return Promise.resolve(window.marked);
        }
        if (!markedPromise) {
            markedPromise = new Promise((resolve, reject) => {
                const script = document.createElement("script");
                script.src = "https://cdn.jsdelivr.net/npm/marked@12.0.2/lib/marked.umd.min.js";
                script.async = true;
                script.onload = () => {
                    if (window.marked && typeof window.marked.parse === "function") {
                        resolve(window.marked);
                    } else {
                        reject(new Error("The Markdown renderer could not be initialized."));
                    }
                };
                script.onerror = () => reject(new Error("The Markdown renderer could not be loaded. Check your connection and try again."));
                document.head.appendChild(script);
            });
        }
        return markedPromise;
    }

    async function fetchMarkdown(filename) {
        if (!/^[a-zA-Z0-9_-]+\.md$/.test(filename)) {
            throw new Error("Invalid post filename.");
        }
        if (!postCache.has(filename)) {
            const url = new URL("posts/" + encodeURIComponent(filename), document.baseURI);
            const request = fetch(url).then(response => {
                if (!response.ok) throw new Error("Could not load " + filename + ".");
                return response.text();
            }).catch(error => {
                postCache.delete(filename);
                throw error;
            });
            postCache.set(filename, request);
        }
        return postCache.get(filename);
    }

    function createEntry(entry, index) {
        const row = document.createElement("div");
        row.className = "post-entry";

        const number = document.createElement("span");
        number.className = "post-number";
        number.textContent = String(index + 1).padStart(2, "0");
        number.setAttribute("aria-hidden", "true");

        const link = document.createElement("a");
        link.className = "post-entry-link";
        link.href = "#post=" + encodeURIComponent(entry.file);
        link.setAttribute("aria-label", "Read: " + entry.title);

        const heading = document.createElement("span");
        heading.className = "post-entry-title";
        heading.textContent = entry.title;

        const description = document.createElement("span");
        description.className = "post-entry-description";
        description.textContent = entry.description || "Open this note to read the full article.";

        const arrow = document.createElement("span");
        arrow.className = "post-arrow";
        arrow.setAttribute("aria-hidden", "true");
        arrow.textContent = "↗";

        link.append(heading, description);
        link.addEventListener("click", event => {
            event.preventDefault();
            openPost(entry.file);
        });
        row.append(number, link, arrow);
        return row;
    }

    async function openPost(filename, pushHistory = true) {
        if (!/^[a-zA-Z0-9_-]+\.md$/.test(filename)) {
            postContent.textContent = "That article could not be found.";
            archiveSection.classList.add("hidden");
            postPage.classList.remove("hidden");
            return;
        }

        archiveSection.classList.add("hidden");
        postPage.classList.remove("hidden");
        postContent.textContent = "Loading article…";

        if (pushHistory) {
            history.pushState({ post: filename }, "", "#post=" + encodeURIComponent(filename));
        }
        window.scrollTo({ top: 0, behavior: "auto" });

        const metadata = postMetadata.get(filename);
        document.title = (metadata ? metadata.title : "Article") + " — Diviyam's Learning Blog";

        try {
            const [markdown, parser] = await Promise.all([
                fetchMarkdown(filename),
                loadMarkdownParser()
            ]);
            parser.setOptions({ breaks: true, gfm: true });
            postContent.innerHTML = parser.parse(markdown);
        } catch (error) {
            postContent.textContent = error.message || "The article could not be loaded.";
        }
    }

    function closePost(updateHistory = true) {
        postPage.classList.add("hidden");
        archiveSection.classList.remove("hidden");
        document.title = "Diviyam's Learning Blog — Diviyam Pathak";
        if (updateHistory && location.hash.startsWith("#post=")) {
            history.pushState({}, "", location.pathname + location.search);
        }
        window.scrollTo({ top: 0, behavior: "auto" });
    }

    async function loadArchive() {
        try {
            const response = await fetch(new URL("posts/posts.json", document.baseURI));
            if (!response.ok) throw new Error("The post index could not be loaded.");
            const rawEntries = await response.json();
            if (!Array.isArray(rawEntries)) throw new Error("The post index has an invalid format.");

            // Metadata is an enhancement only: a missing metadata file must not hide the archive.
            let metadataByFile = new Map();
            try {
                const metadataResponse = await fetch(new URL("posts/posts-metadata.json", document.baseURI));
                if (metadataResponse.ok) {
                    const metadata = await metadataResponse.json();
                    if (Array.isArray(metadata)) {
                        metadataByFile = new Map(metadata
                            .filter(item => item && typeof item.file === "string")
                            .map(item => [item.file, item]));
                    }
                }
            } catch (metadataError) {
                console.warn("Post descriptions are temporarily unavailable:", metadataError);
            }

            // Keep the historical filename-only index so cached legacy scripts continue to work.
            const entries = rawEntries.map(item => {
                const entry = typeof item === "string" ? { file: item } : item;
                if (!entry || typeof entry.file !== "string" || !/^[a-zA-Z0-9_-]+\\.md$/.test(entry.file)) {
                    throw new Error("The post index contains an invalid entry.");
                }
                const details = metadataByFile.get(entry.file) || entry;
                return {
                    file: entry.file,
                    title: typeof details.title === "string" && details.title.trim()
                        ? details.title.trim()
                        : entry.file.replace(/\\.md$/i, ""),
                    description: typeof details.description === "string" ? details.description.trim() : ""
                };
            });

            entries.forEach(entry => postMetadata.set(entry.file, entry));
            postList.replaceChildren(...entries.map(createEntry));
            if (!entries.length) setMessage("No articles have been published yet.", "empty-note");
        } catch (error) {
            setMessage(error.message || "The archive could not be loaded.", "error-note");
        }
    }

    backButtons.forEach(button => button.addEventListener("click", () => closePost()));
    window.addEventListener("popstate", () => {
        const match = location.hash.match(/^#post=(.+)$/);
        if (match) openPost(decodeURIComponent(match[1]), false);
        else closePost(false);
    });

    loadArchive().then(() => {
        const match = location.hash.match(/^#post=(.+)$/);
        if (match) openPost(decodeURIComponent(match[1]), false);
    });
})();