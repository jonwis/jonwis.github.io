import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const source = "https://www.feynmanlectures.caltech.edu/flptapes.js";
const input = process.argv[2];
const text = input
    ? await readFile(input, "utf8")
    : await fetch(source).then((response) => {
          if (!response.ok) {
              throw new Error(`Catalog request failed (${response.status}).`);
          }
          return response.text();
      });

// Extract only catalog facts; never execute the upstream site's JavaScript.
const records = [...text.matchAll(
    /title:\s*"([^"]+)"\s*,\s*m4a:\s*"protectedaudio\/mp4\/(FLP_[^"/]+)\.mp4"/g,
)];
const chaptersText = text.match(/var flpPlaylistLectures\s*=\s*\[([\s\S]*?)\]/)?.[1];
const chapters = [...(chaptersText ?? "").matchAll(/"((?:I{1,3}|TIPS)_\d+)"/g)]
    .map((match) => match[1]);
if (!records.length || records.length !== chapters.length) {
    throw new Error("Upstream catalog format changed: recording/chapter counts differ.");
}
const lectures = records.map(([, title, id], index) => {
    const match = title.match(/^<span(?: class='nonum')?>#?([^<]*)<\/span>\s*(.*?)\s*\(([^()]*)\)\s*$/);
    if (!match) throw new Error(`Unrecognized recording title: ${title}`);
    return {
        id,
        number: match[1] || id.split("_")[1],
        title: match[2],
        date: match[3],
        chapter: chapters[index],
    };
});
if (new Set(lectures.map((lecture) => lecture.id)).size !== lectures.length) {
    throw new Error("Duplicate recording identifiers in the upstream catalog.");
}
await writeFile(
    fileURLToPath(new URL("./catalog.json", import.meta.url)),
    `${JSON.stringify({ source, lectures }, null, 4)}\n`,
);
console.log(`Updated ${lectures.length} recording references. No audio was downloaded.`);
