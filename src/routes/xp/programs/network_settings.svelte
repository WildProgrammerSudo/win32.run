<script>
  import Window from '../../../lib/components/xp/Window.svelte';
  import { onMount, onDestroy } from 'svelte';
  import { runningPrograms } from '../../../lib/store';
  import { getNetworkSettings, saveNetworkSettings, networkStatus } from '../../../lib/network';
  export let id;
  export let window;
  export let self;
  export let exec_path;
  let mode = 'internal';
  let remoteUrl = '';
  let message = '';
  let messageType = 'info';
  let status = 'offline';
  let unsubscribe;
  const options = { title: "Network Connections", min_width: 430, min_height: 300, width: 520, height: 360, icon: "/images/xp/icons/NetworkConnections.png", id, exec_path };
  onMount(() => {
    const saved = getNetworkSettings(); mode = saved.mode; remoteUrl = saved.remoteUrl;
    unsubscribe = networkStatus.subscribe(value => status = value);
  });
  onDestroy(() => { if (unsubscribe) unsubscribe(); });
  function destroy() { runningPrograms.update(programs => programs.filter(program => program !== self)); self.$destroy(); }
  async function apply() {
    try { await saveNetworkSettings({ mode, remoteUrl }); message = "تنظیمات ذخیره شد؛ مرورگر از این اتصال استفاده می‌کند."; messageType = "success"; }
    catch (error) { message = error.message || "اتصال ناموفق بود."; messageType = "error"; }
  }
  function reconnect() { globalThis.dispatchEvent(new CustomEvent("win32-network-reconnect")); message = "درخواست اتصال مجدد ارسال شد."; messageType = "info"; }
</script>

<Window options={options} bind:this={window} on_click_close={destroy}>
  <div slot="content" class="absolute inset-1 top-0 bg-[#ece9d8] p-4 text-[12px] text-slate-800 flex flex-col gap-3">
    <div class="flex items-center gap-3 border-b border-white pb-3">
      <img src="/images/xp/icons/NetworkConnections.png" alt="" class="w-10 h-10" />
      <div><div class="font-bold">Internet connection settings</div><div>Choose the WISP network used by Internet Explorer and web applications.</div></div>
    </div>
    <label class="flex items-center gap-2"><input type="radio" bind:group={mode} value="internal" /><span><b>Internal WISP</b> — hosted on this Vercel deployment</span></label>
    <div class="ml-6 -mt-2 text-[11px] text-slate-500">wss://{typeof location !== "undefined" ? location.host : "your-site.vercel.app"}/api/wisp/</div>
    <label class="flex items-center gap-2"><input type="radio" bind:group={mode} value="remote" /><span><b>Remote WISP</b> — use your own WISP server</span></label>
    <div class="ml-6 -mt-2 flex flex-col gap-1">
      <input class="border border-slate-400 bg-white px-2 py-1 outline-blue-500" bind:value={remoteUrl} placeholder="wss://wisp.example.com/" disabled={mode !== "remote"} />
      <span class="text-[10px] text-slate-500">The address must use wss:// and should end with /.</span>
    </div>
    <div class="mt-auto border-t border-white pt-2 flex items-center justify-between">
      <div><div>Network status: <b>{status}</b></div>{#if message}<div class={messageType === "error" ? "text-red-700" : messageType === "success" ? "text-green-700" : "text-slate-600"}>{message}</div>{/if}</div>
      <div class="flex gap-2"><button class="border border-slate-500 bg-gradient-to-b from-white to-slate-200 px-3 py-1" on:click={reconnect}>Reconnect</button><button class="border border-blue-700 bg-gradient-to-b from-blue-100 to-blue-300 px-4 py-1 font-bold" on:click={apply}>Apply</button></div>
    </div>
  </div>
</Window>
