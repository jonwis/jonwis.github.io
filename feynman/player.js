import {
    COOKIE_NAME,
    formatTime,
    progressCookie,
    readProgress,
} from "./progress.js";

const CALTECH = "https://www.feynmanlectures.caltech.edu/";
const cookiePath = new URL(".", import.meta.url).pathname;
const secure = location.protocol === "https:";
const get = (id) => document.getElementById(id);
const audio = get("audio");
let lectures = [];
let current = null;
let pendingTime = null;
let lastSavedAt = 0;
let remember = false;

function showError(id, message) {
    get(id).textContent = message;
    get(id).hidden = false;
}

function reportMediaError() {
    showError(
        "media-error",
        "The recording could not be loaded from Caltech. Check your connection or listen on the original site using the link below. Your saved position has been kept.",
    );
}

function saveProgress() {
    if (!current || !remember) return;
    const progress = {
        v: 1,
        id: current.id,
        time: pendingTime ?? audio.currentTime,
    };
    if (!Number.isFinite(progress.time) || progress.time < 0) return;
    try {
        document.cookie = progressCookie(progress, cookiePath, secure);
        const saved = readProgress(
            document.cookie,
            new Set(lectures.map((lecture) => lecture.id)),
        );
        if (saved?.id !== progress.id || saved.time !== progress.time) {
            throw new Error("The browser did not retain the progress cookie.");
        }
        get("storage-error").hidden = true;
        get("saved-position").textContent =
            `Saved: #${current.number} at ${formatTime(progress.time)}`;
        lastSavedAt = Date.now();
    } catch (error) {
        showError(
            "storage-error",
            `Progress could not be saved. ${error.message} Allow cookies for this site to resume on your next visit.`,
        );
    }
}

function renderCatalog() {
    const query = get("search").value.trim().toLowerCase();
    const volume = get("volume").value;
    const filtered = lectures.filter(
        (lecture) =>
            (!volume || lecture.chapter.split("_")[0] === volume) &&
            `${lecture.number} ${lecture.title} ${lecture.date}`
                .toLowerCase()
                .includes(query),
    );
    const fragment = document.createDocumentFragment();
    for (const lecture of filtered) {
        const item = document.createElement("li");
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.id = lecture.id;
        button.setAttribute("aria-current", String(lecture.id === current?.id));
        for (const [className, text] of [
            ["number", `#${lecture.number}`],
            ["lecture-title", lecture.title],
            ["lecture-meta", `Volume ${lecture.chapter.split("_")[0]} / ${lecture.date}`],
        ]) {
            const span = document.createElement("span");
            span.className = className;
            span.textContent = text;
            button.append(span);
        }
        item.append(button);
        fragment.append(item);
    }
    get("lectures").replaceChildren(fragment);
    get("count").textContent = `${filtered.length} of ${lectures.length} recordings`;
    get("empty").hidden = filtered.length !== 0;
}

function selectLecture(lecture, time = 0, persist = true) {
    // Pause before changing identity so the old lecture's final position is saved.
    audio.pause();
    saveProgress();
    current = lecture;
    pendingTime = time > 0 ? time : null;
    remember = persist;
    get("now-playing").textContent = lecture.title;
    get("lecture-detail").textContent =
        `Recording #${lecture.number} / ${lecture.date}`;
    get("chapter").href = `${CALTECH}${lecture.chapter}.html`;
    get("chapter").hidden = false;
    const index = lectures.indexOf(lecture);
    get("previous").disabled = index === 0;
    get("next").disabled = index === lectures.length - 1;
    get("media-error").hidden = true;
    get("playback-status").textContent = time
        ? `Returning to ${formatTime(time)}. Press Play to continue.`
        : "Press Play to begin this lecture.";
    let failedSources = 0;
    const sources = [
        ["mp4", "audio/mp4"],
        ["ogg", "audio/ogg"],
    ].map(([extension, type]) => {
        const source = document.createElement("source");
        source.src = `${CALTECH}protectedaudio/${extension}/${lecture.id}.${extension}`;
        source.type = type;
        source.addEventListener("error", () => {
            if (source.parentElement !== audio) return;
            failedSources += 1;
            if (failedSources === sources.length) reportMediaError();
        });
        return source;
    });
    audio.replaceChildren(...sources);
    audio.load();
    renderCatalog();
    saveProgress();
}

audio.addEventListener("loadedmetadata", () => {
    if (pendingTime === null) return;
    const target = Number.isFinite(audio.duration)
        ? Math.min(pendingTime, Math.max(0, audio.duration - 0.1))
        : pendingTime;
    try {
        audio.currentTime = target;
        pendingTime = null;
    } catch (error) {
        showError(
            "media-error",
            `The saved position could not be restored. ${error.message} Your saved timestamp has been kept; try reloading.`,
        );
    }
});

audio.addEventListener("play", () => {
    remember = true;
    get("playback-status").textContent = "Listening. Your position saves automatically.";
    saveProgress();
});
audio.addEventListener("timeupdate", () => {
    if (Date.now() - lastSavedAt >= 5000) saveProgress();
});
for (const event of ["pause", "seeked", "ended"]) {
    audio.addEventListener(event, saveProgress);
}
audio.addEventListener("error", reportMediaError);
window.addEventListener("pagehide", saveProgress);
document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") saveProgress();
});

get("lectures").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-id]");
    if (button) {
        selectLecture(lectures.find((lecture) => lecture.id === button.dataset.id));
    }
});
get("previous").addEventListener("click", () => {
    selectLecture(lectures[lectures.indexOf(current) - 1]);
});
get("next").addEventListener("click", () => {
    selectLecture(lectures[lectures.indexOf(current) + 1]);
});
get("search").addEventListener("input", renderCatalog);
get("volume").addEventListener("change", renderCatalog);
get("forget").addEventListener("click", () => {
    remember = false;
    try {
        document.cookie = progressCookie({}, cookiePath, secure, 0);
        if (document.cookie.split(";").some(
            (entry) => entry.trim().startsWith(`${COOKIE_NAME}=`),
        )) {
            throw new Error("The browser did not remove the cookie.");
        }
        get("storage-error").hidden = true;
        get("saved-position").textContent =
            "Progress forgotten. Saving resumes when you next press Play or choose a lecture.";
    } catch (error) {
        showError("storage-error", `Progress could not be cleared. ${error.message}`);
    }
});

async function initialize() {
    try {
        const response = await fetch("./catalog.json");
        if (!response.ok) throw new Error(`Catalog request failed (${response.status}).`);
        lectures = (await response.json()).lectures;
        if (!Array.isArray(lectures) || !lectures.length) {
            throw new Error("The lecture catalog is empty or invalid.");
        }
    } catch (error) {
        get("now-playing").textContent = "The catalog is unavailable";
        showError("catalog-error", `${error.message} Reload the page or visit the original Caltech site.`);
        return;
    }
    let restored = null;
    try {
        restored = readProgress(
            document.cookie,
            new Set(lectures.map((lecture) => lecture.id)),
        );
    } catch (error) {
        showError("storage-error", `Progress could not be restored. ${error.message}`);
    }
    const lecture = lectures.find((entry) => entry.id === restored?.id) ?? lectures[0];
    selectLecture(lecture, restored?.time ?? 0, restored !== null);
}

initialize();
