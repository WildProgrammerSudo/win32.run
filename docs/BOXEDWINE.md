# BoxedWine runtime integration

WIN32.RUN keeps built-in web applications (Internet Explorer shell, Notepad, Paint, file dialogs, and the other Svelte applications) in the native browser UI. They must never initialize BoxedWine.

Only files whose extension is exactly `.exe` are dispatched to the BoxedWine runner window.

## Runtime files

The upstream repository does not include a BoxedWine WebAssembly build or a browser adapter. Add the runtime build to:

- `static/boxedwine/boxedwine.js`
- `static/boxedwine/boxedwine.wasm`
- `static/boxedwine/runner.js`

The last file is the integration adapter imported by the application at `/boxedwine/runner.js`. It must have a default export (or named `run`) with this contract:

```js
export async function run({ file, filename, mountPoint }) {
  // Initialize the BoxedWine WebAssembly build.
  // Mount the supplied File into the emulated Windows filesystem.
  // Start filename and render the emulator into mountPoint.
}
export default run;
```

The runner window reports a clear runtime error if the adapter is missing or does not implement this contract. Do not add a BoxedWine import to the normal desktop boot path.

## Validation

1. Open Notepad, Paint, Internet Explorer, and My Computer: no BoxedWine asset should be requested.
2. Open a real `.exe` file: only then should `/boxedwine/runner.js` be imported.
3. Confirm the adapter mounts the selected file and renders its output inside the runner window.
