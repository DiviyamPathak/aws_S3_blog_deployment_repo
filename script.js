(() => {
    "use strict";

    const postList = document.getElementById("post-list");
    const postPage = document.getElementById("post-page");
    const postContent = document.getElementById("post-content");
    const backButtons = [
        document.getElementById("back-btn"),
        document.getElementById("back-btn-bottom")
    ];
    const year = document.getElementById("current-year");
    const postIndexUrl = new URL("posts/posts.json", document.baseURI);
    const postCache = new Map();

    if (year) year.textContent = String(new Date().getFullYear());

    function setMessage(message, className = "loading-note") {
        const paragraph = document.createElement("p");
        paragraph.className = className;
        paragraph.textContent = message;
        postList.replaceChildren(paragraph);
    }

    function getTitle(markdown, filename) {
        const heading = markdown.match(/^#\s+(.+)$/m);
        return heading ? heading[1].replace(/\s+/g, " ").trim() : filename.replace(/\.md$/i, "");
    }

    function getExcerpt(markdown) {
        const paragraph = markdown
            .replace(/^#.*$/gm, "")
            .replace(/![[^\]]*\]\([^)]*\)/g, "")
            .replace(/\[[^\]]+\]\([^)]*\)/g, "$&")
            .replace(/\*\*|__|\*|_|\x60/g, "")
            .split(/\n\s*\n/)
            .map(part => part.replace(/\s+/g, " ").trim())
            .find(part => part.length > 55);
        if (!paragraph) return "Open this note to read the full article.";
        return paragraph.length > 150 ? paragraph.slice(0, 147).trimEnd() + "…" : paragraph;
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
            });
            postCache.set(filename, request);
        }
        return postCache.get(filename);
    }

    function renderMarkdown(source) {
        const lines = source.replace(/\r\n?/g, "\n").split("\n");
        const out = [];
        let paragraph = [];
        let listType = null;
        let code = false;
        let codeFence = "";
        let codeLines = [];

        const escape = value => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
        const inline = value => {
            let safe = escape(value);
            safe = safe.replace(/\x60([^\x60]+)\x60/g, "<code>$1</code>");
            safe = safe.replace(/!\[([^\]]*)\]\((https?:\/\/[^\s)]+|[^\s)]+)\)/g, '<img alt="$1" src="$2" loading="lazy" decoding="async">');
            safe = safe.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
            safe = safe.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/__([^_]+)__/g, "<strong>$1</strong>");
            safe = safe.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, "$1<em>$2</em>").replace(/(^|[^_])_([^_]+)_(?!_)/g, "$1<em>$2</em>");
            return safe;
        };
        const flushParagraph = () => {
            if (paragraph.length) {
                out.push("<p>" + inline(paragraph.join(" ")) + "</p>");
                paragraph = [];
            }
        };
        const closeList = () => {
            if (listType) { out.push("</" + listType + ">"); listType = null; }
        };
        const flushText = () => { flushParagraph(); closeList(); };

        for (const line of lines) {
            const fence = line.match(/^\s*(```+|~~~+)/);
            if (fence) {
                if (!code) {
                    flushText();
                    code = true;
                    codeFence = fence[1];
                    codeLines = [];
                } else if (fence[1][0] === codeFence[0]) {
                    out.push("<pre><code>" + escape(codeLines.join("\n")) + "</code></pre>");
                    code = false;
                    codeFence = "";
                }
                continue;
            }
            if (code) { codeLines.push(line); continue; }
            if (!line.trim()) { flushText(); continue; }
            if (/^\s*([-*_])\1\1+\s*$/.test(line)) { flushText(); out.push("<hr>"); continue; }

            const heading = line.match(/^(#{1,6})\s+(.+)$/);
            if (heading) {
                flushText();
                const level = heading[1].length;
                out.push("<h" + level + ">" + inline(heading[2].replace(/\s+#+\s*$/, "")) + "</h" + level + ">");
                continue;
            }
            const quote = line.match(/^>\s?(.*)$/);
            if (quote) {
                flushText();
                out.push("<blockquote><p>" + inline(quote[1]) + "</p></blockquote>");
                continue;
            }
            const unordered = line.match(/^\s*[-*+]\s+(.+)$/);
            const ordered = line.match(/^\s*\d+[.)]\s+(.+)$/);
            const item = unordered || ordered;
            if (item) {
                flushParagraph();
                const type = unordered ? "ul" : "ol";
                if (listType !== type) { closeList(); out.push("<" + type + ">"); listType = type; }
                out.push("<li>" + inline(item[1]) + "</li>");
                continue;
            }
            closeList();
            paragraph.push(line.trim());
        }
        if (code) out.push("<pre><code>" + escape(codeLines.join("\n")) + "</code></pre>");
        flushText();
        return out.join("\n");
    }

    async function openPost(filename) {
        postList.closest(".writing-section").classList.add("hidden");
        postPage.classList.remove("hidden");
        postContent.textContent = "Loading article…";
        history.pushState({ post: filename }, "", "#post=" + encodeURIComponent(filename));
        window.scrollTo({ top: 0, behavior: "auto" });

        try {
            const markdown = await fetchMarkdown(filename);
            postContent.innerHTML = renderMarkdown(markdown);
            document.title = getTitle(markdown, filename) + " — Diviyam's Learning Blog";
        } catch (error) {
            postContent.textContent = error.message || "The article could not be loaded.";
        }
    }

    function closePost(updateHistory = true) {
        postPage.classList.add("hidden");
        postList.closest(".writing-section").classList.remove("hidden");
        document.title = "Diviyam's Learning Blog — Diviyam Pathak";
        if (updateHistory && location.hash.startsWith("#post=")) {
            history.pushState({}, "", location.pathname + location.search);
        }
        window.scrollTo({ top: 0, behavior: "auto" });
    }

    function createEntry(filename, title, excerpt, index) {
        const row = document.createElement("div");
        row.className = "post-entry";

        const number = document.createElement("span");
        number.className = "post-number";
        number.textContent = String(index + 1).padStart(2, "0");

        const link = document.createElement("a");
        link.className = "post-entry-link";
        link.href = "#post=" + encodeURIComponent(filename);

        const heading = document.createElement("span");
        heading.className = "post-entry-title";
        heading.textContent = title;

        const description = document.createElement("span");
        description.className = "post-entry-description";
        description.textContent = excerpt;

        const arrow = document.createElement("span");
        arrow.className = "post-arrow";
        arrow.setAttribute("aria-hidden", "true");
        arrow.textContent = "↗";

        link.append(heading, description);
        link.addEventListener("click", event => {
            event.preventDefault();
            openPost(filename);
        });
        row.append(number, link, arrow);
        return row;
    }

    async function loadArchive() {
        try {
            const response = await fetch(postIndexUrl);
            if (!response.ok) throw new Error("The post index could not be loaded.");
            const files = await response.json();
            if (!Array.isArray(files)) throw new Error("The post index has an invalid format.");

            const entries = await Promise.all(files.map(async filename => {
                const markdown = await fetchMarkdown(filename);
                return { filename, title: getTitle(markdown, filename), excerpt: getExcerpt(markdown) };
            }));

            postList.replaceChildren(...entries.map((entry, index) =>
                createEntry(entry.filename, entry.title, entry.excerpt, index)
            ));
            if (!entries.length) setMessage("No articles have been published yet.", "empty-note");
        } catch (error) {
            setMessage(error.message || "The archive could not be loaded.", "error-note");
        }
    }

    backButtons.forEach(button => button.addEventListener("click", () => closePost()));
    window.addEventListener("popstate", () => {
        const match = location.hash.match(/^#post=(.+)$/);
        if (match) openPost(decodeURIComponent(match[1]));
        else closePost(false);
    });

    loadArchive().then(() => {
        const match = location.hash.match(/^#post=(.+)$/);
        if (match) openPost(decodeURIComponent(match[1]));
    });
})();
