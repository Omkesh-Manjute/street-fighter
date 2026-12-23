const fs = require("fs"),
  esbuild = require("esbuild");
let h = fs.readFileSync("page", "utf8");
for (let [k, name] of Object.entries({
  BTYPE: "title.woff2",
  STYPE: "body.woff2",
  "@@PULSE@@": "pulse.mp3",
  "@@IMPACT@@": "impact.mp3",
  "@@WORLDS@@": "worlds.webp",
  SCENE: "1.webp",
  "@@SUN@@": "0.webp",
  "@@CITY@@": "2.webp",
}))
  h = h.replace(k, () => fs.readFileSync("art/" + name, "base64"));
let data = ["Veer", "Nira", "Kaal", "Zara"]
  .map(
    (v, i) =>
      "<template id=data" +
      i +
      ">" +
      fs.readFileSync("art/" + v + ".gz", "base64") +
      "</template>",
  )
  .join("");
let js = esbuild.buildSync({
  entryPoints: ["main.js"],
  minify: true,
  bundle: true,
  write: false,
}).outputFiles[0].text;
h = h.replace(
  "<script>@@BUNDLE@@</script>",
  () =>
    data + "<script>" + js.replaceAll("</script", "<\\/script") + "</script>",
);
fs.writeFileSync(
  "../public/astra.html",
  h +
    "<!--" +
    ["peerjs/LICENSE", "three/LICENSE"]
      .map((f) =>
        fs.readFileSync(
          require
            .resolve(f.split("/")[0])
            .split("/" + f.split("/")[0] + "/")[0] +
            "/" +
            f,
          "utf8",
        ),
      )
      .join("\n") +
    ["art/space-grotesk.txt", "art/barlow-condensed.txt", "NOTICE.txt"]
      .map((f) => fs.readFileSync(f, "utf8"))
      .join("\n") +
    "-->",
);
