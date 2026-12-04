import { cpSync, mkdirSync, rmSync } from "node:fs";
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
