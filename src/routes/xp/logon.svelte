<script>
    import { onMount, createEventDispatcher } from 'svelte';
    import { ensureProfiles, createProfile } from '../../lib/profiles';

    const dispatch = createEventDispatcher();
    let profiles = [];
    let selectedId = null;
    let newName = '';
    let creating = false;
    let error = '';

    onMount(async () => {
        profiles = await ensureProfiles();
        selectedId = localStorage.getItem('active_user_id') || profiles[0]?.id || null;
    });

    function signIn(profile) {
        if (!profile) return;
        localStorage.setItem('active_user_id', profile.id);
        localStorage.setItem('active_user_name', profile.name);
        dispatch('load_page', { url: './xp/starting.svelte' });
    }

    async function addUser() {
        error = '';
        try {
            const profile = await createProfile(newName);
            profiles = [...profiles, profile];
            newName = '';
            creating = false;
            signIn(profile);
        } catch (e) {
            error = e.message || 'Could not create this user.';
        }
    }
</script>

<svelte:head><title>Welcome to Windows XP</title></svelte:head>

<div class="absolute inset-0 overflow-hidden bg-[#5a7edc] font-MSSS text-white">
    <div class="absolute inset-x-0 top-0 h-[43%] bg-gradient-to-b from-[#245ed0] to-[#3f75d8]"></div>
    <div class="absolute inset-x-0 bottom-0 h-[57%] bg-gradient-to-b from-[#2454b8] to-[#173c91] border-t-2 border-[#f5b52e]">
        <div class="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[min(760px,92vw)]">
            <div class="flex items-center justify-between border-b border-blue-200/30 pb-5 mb-6">
                <div>
                    <div class="text-3xl font-bold tracking-tight">Welcome</div>
                    <div class="text-sm mt-1 text-blue-100">To Windows XP</div>
                </div>
                <img src="/images/xp_logo_horizontal.png" alt="Windows XP" class="w-44 object-contain">
            </div>

            {#if creating}
                <div class="max-w-md mx-auto rounded-lg bg-[#17469d]/80 border border-blue-200/30 p-6 shadow-xl">
                    <div class="text-lg font-bold mb-3">Create a new user</div>
                    <input bind:value={newName} maxlength="24" placeholder="User name"
                        class="w-full px-3 py-2 text-black rounded-sm outline-none"
                        on:keydown={(e) => e.key === 'Enter' && addUser()} />
                    {#if error}<p class="text-yellow-200 text-sm mt-2">{error}</p>{/if}
                    <div class="flex justify-end gap-2 mt-4">
                        <button class="px-4 py-2 bg-blue-900 rounded border border-blue-200/50" on:click={() => {creating=false; error='';}}>Cancel</button>
                        <button class="px-4 py-2 bg-[#f0f0f0] text-[#173c91] font-bold rounded border border-white" on:click={addUser}>Create</button>
                    </div>
                </div>
            {:else}
                <div class="flex flex-wrap justify-center gap-5">
                    {#each profiles as profile (profile.id)}
                        <button class="w-40 p-3 rounded-md text-left hover:bg-white/15 focus:bg-white/15 border border-transparent focus:border-white/70"
                            class:selected={selectedId === profile.id}
                            on:click={() => selectedId = profile.id}
                            on:dblclick={() => signIn(profile)}>
                            <div class="w-20 h-20 mx-auto mb-3 rounded-md bg-gradient-to-br from-slate-100 to-slate-400 border-2 border-white/80 shadow-lg flex items-center justify-center">
                                <img src="/images/xp/icons/Default.png" alt="" class="w-12 h-12 object-contain">
                            </div>
                            <div class="text-center text-sm font-bold truncate">{profile.name}</div>
                        </button>
                    {/each}
                    <button class="w-40 p-3 rounded-md hover:bg-white/15 border border-dashed border-blue-200/60" on:click={() => creating = true}>
                        <div class="w-20 h-20 mx-auto mb-3 rounded-md bg-blue-950/50 border border-blue-200/50 flex items-center justify-center text-4xl">+</div>
                        <div class="text-center text-sm">Create new user</div>
                    </button>
                </div>
                <div class="flex justify-center mt-7">
                    <button class="px-7 py-2 bg-gradient-to-b from-[#fff] to-[#d7d7d7] text-[#173c91] font-bold rounded border border-white shadow"
                        disabled={!profiles.some(profile => profile.id === selectedId)}
                        on:click={() => signIn(profiles.find(profile => profile.id === selectedId))}>Log On</button>
                </div>
            {/if}
            <p class="text-center text-xs text-blue-100 mt-8">Each user has a separate desktop and personal files on this browser.</p>
        </div>
    </div>
    <div class="absolute bottom-5 left-6 text-xs text-blue-100">To begin, select your user name</div>
    <div class="absolute bottom-5 right-6 text-xs text-blue-100">Windows XP Professional</div>
</div>

<style>
    button.selected { background: rgba(255,255,255,.16); border-color: rgba(255,255,255,.8); }
    button:disabled { opacity: .45; cursor: not-allowed; }
</style>
