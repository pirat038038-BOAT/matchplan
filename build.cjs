// Package the web app as one offline HTML file. No external tools or libraries.
const fs = require("node:fs");
const path = require("node:path");
const read = (name) => fs.readFileSync(path.join(__dirname, name), "utf8");
const html = read("index.html")
  .replace(
    /<link rel="stylesheet" href="([^"]+)"\s*\/?>/g,
    (_, file) => "<style>\n" + read(file) + "\n</style>",
  )
  .replace(
    /url\(["']?thai.woff2["']?\)/g,
    () =>
      "url(data:font/woff2;base64," +
      fs.readFileSync(path.join(__dirname, "thai.woff2")).toString("base64") +
      ")",
  )
  .replace(
    /<script src="([^"]+)"><\/script>/g,
    (_, file) =>
      "<script>\n" +
      read(file).replace(/<\/script/gi, "<\\/script") +
      "\n</script>",
  );
if (/<script src=|<link rel="stylesheet"|url\(["']?thai\.woff2/.test(html))
  throw new Error("Unbundled assets");
const destination = path.resolve(process.argv[2] || "MatchPlan.html");
fs.writeFileSync(
  destination,
  html + "\n<!--\n" + read("LICENSES.txt").replaceAll("--", "–") + "\n-->\n",
);
console.log(destination);
