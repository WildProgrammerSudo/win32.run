<svelte:options accessors={true} />
<script>
    import { onMount } from 'svelte';
    import Window from '../../../lib/components/xp/Window.svelte';
    import { runningPrograms } from '../../../lib/store';
    import * as fs from '../../../lib/fs';

    export let id;
    export let window;
    export let self;
    export let parentNode;
    export let fs_item;
    export let exec_path;

    let output = 'Preparing Windows application...';
    let state = 'loading';
    let mountPoint;

    export let options = {
        title: fs_item?.name || 'Windows application',
        min_width: 520,
        min_height: 300,
        width: 720,
        height: 440,
        icon: '/images/xp/icons/ApplicationWindow.png',
        id,
        exec_path
    };

    onMount(async () => {
        try {
            if (!fs_item || fs_item.ext?.toLowerCase() !== '.exe') {
                throw new Error('Only Windows .exe files can be opened by this runner.');
            }
            const file = await fs.get_file(fs_item.id);
            // BoxedWine is deliberately loaded only for real .exe files.
            // The runtime adapter is supplied in static/boxedwine/runner.js.
            const runtimePath = ['/boxedwine', 'runner.js'].join('/');
            const runtime = await import(/* @vite-ignore */ runtimePath);
            const run = runtime.default || runtime.run;
            if (typeof run !== 'function') {
                throw new Error('The BoxedWine adapter does not export a run() function.');
            }
            state = 'running';
            output = 'Starting ' + fs_item.name + ' in BoxedWine...';
            await run({ file, filename: fs_item.name, mountPoint });
            output = 'The application has exited.';
            state = 'finished';
        } catch (error) {
            state = 'error';
            output = error?.message || String(error);
        }
    });

    export async function destroy() {
        runningPrograms.update(programs => programs.filter(program => program !== self));
        self.$destroy();
    }
</script>

<Window options={options} bind:this={window} on_click_close={destroy}>
    <div slot="content" class="absolute inset-0 bg-[#ece9d8] p-5 font-MSSS text-sm">
        <div class="flex items-center gap-3 border-b border-[#aaa] pb-3 mb-4">
            <img src="/images/xp/icons/ApplicationWindow.png" alt="" class="w-10 h-10">
            <div>
                <div class="font-bold">Windows application loader</div>
                <div class="text-xs text-gray-600">{fs_item?.name}</div>
            </div>
        </div>
        <div class="bg-white border border-[#888] p-4 min-h-28">
            <div class="font-bold mb-2">{state === 'error' ? 'Unable to start application' : state === 'finished' ? 'Application closed' : 'BoxedWine'}</div>
            <p>{output}</p>
            <div bind:this={mountPoint} class="mt-3 min-h-10"></div>
        </div>
        {#if state === 'error' && output.includes('Failed to fetch')}
            <p class="mt-3 text-xs text-gray-600">Install the BoxedWine WebAssembly runtime and its runner adapter under static/boxedwine/. See docs/BOXEDWINE.md.</p>
        {/if}
    </div>
</Window>
