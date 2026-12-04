import { cpSync, copyFileSync, mkdirSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { scramjetPath } from "@mercuryworkshop/scramjet/path";
import { controllerPath } from "@mercuryworkshop/scramjet-controller/path";

const targets = [
  [scramjetPath, resolve("static/scramjet")],
  [controllerPath, resolve("static/controller")]
];

for (const [source, destination] of targets) {
  rmSync(destination, { recursive: true, force: true });
  mkdirSync(destination, { recursive: true });
  cpSync(source, destination, { recursive: true });
}

console.log("Scramjet assets copied to static/");

const vendor = resolve("static/vendor");
mkdirSync(resolve(vendor, "jquery"), { recursive: true });
mkdirSync(resolve(vendor, "jquery-ui/images"), { recursive: true });
copyFileSync(resolve("node_modules/jquery/dist/jquery.min.js"), resolve(vendor, "jquery/jquery.min.js"));
copyFileSync(resolve("node_modules/jquery-ui-dist/jquery-ui.min.js"), resolve(vendor, "jquery-ui/jquery-ui.min.js"));
copyFileSync(resolve("node_modules/jquery-ui-dist/jquery-ui.min.css"), resolve(vendor, "jquery-ui/jquery-ui.min.css"));
cpSync(resolve("node_modules/jquery-ui-dist/images"), resolve(vendor, "jquery-ui/images"), { recursive: true });
console.log("jQuery and jQuery UI assets copied to static/vendor/");
