export const COOKIE_NAME = "feynman-progress";
export const MAX_AGE = 60 * 60 * 24 * 365;

export function parseProgress(value, ids) {
    const progress = JSON.parse(decodeURIComponent(value));
    if (
        progress?.v !== 1 ||
        typeof progress.id !== "string" ||
        !ids.has(progress.id) ||
        !Number.isFinite(progress.time) ||
        progress.time < 0
    ) {
        throw new Error("The saved listening position is invalid or outdated.");
    }
    return progress;
}

export function readProgress(cookie, ids) {
    const entry = cookie
        .split(";")
        .map((part) => part.trim())
        .find((part) => part.startsWith(`${COOKIE_NAME}=`));
    return entry ? parseProgress(entry.slice(COOKIE_NAME.length + 1), ids) : null;
}

export function progressCookie(progress, path, secure, maxAge = MAX_AGE) {
    const value = encodeURIComponent(JSON.stringify(progress));
    return `${COOKIE_NAME}=${value}; Path=${path}; Max-Age=${maxAge}; SameSite=Lax${secure ? "; Secure" : ""}`;
}

export function formatTime(seconds) {
    const total = Math.floor(seconds);
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const remainder = String(total % 60).padStart(2, "0");
    return hours
        ? `${hours}:${String(minutes).padStart(2, "0")}:${remainder}`
        : `${minutes}:${remainder}`;
}
