<!--

  ______     ___      .______   .___________.    ___       __  .__   __. 
 /      |   /   \     |   _  \  |           |   /   \     |  | |  \ |  | 
|  ,----'  /  ^  \    |  |_)  | `---|  |----`  /  ^  \    |  | |   \|  | 
|  |      /  /_\  \   |   ___/      |  |      /  /_\  \   |  | |  . `  | 
|  `----./  _____  \  |  |          |  |     /  _____  \  |  | |  |\   | 
 \______/__/     \__\ | _|          |__|    /__/     \__\ |__| |__| \__| 
                                                                         
     _______.  ______   ______   .______        ______  __    __         
    /       | /      | /  __  \  |   _  \      /      ||  |  |  |        
   |   (----`|  ,----'|  |  |  | |  |_)  |    |  ,----'|  |__|  |        
    \   \    |  |     |  |  |  | |      /     |  |     |   __   |        
.----)   |   |  `----.|  `--'  | |  |\  \----.|  `----.|  |  |  |        
|_______/     \______| \______/  | _| `._____| \______||__|  |__|        

Designed & developed by captainscor.ch (https://captainscor.ch)

-->
<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" class="dark">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, viewport-fit=cover, initial-scale=1, minimal-ui, maximum-scale=1, user-scalable=no">
    <title>@yield('title') - Daniel Schmier</title>
    
    <meta name="theme-color" content="#f2f0ef" media="(prefers-color-scheme: light)" id="theme-color-light">
    <meta name="theme-color" content="#040e0c" media="(prefers-color-scheme: dark)" id="theme-color-dark">

    <link rel="manifest" href="/img/favicons/site.webmanifest" />
    <link rel="icon" type="image/png" href="/img/favicons/favicon-96x96.png" sizes="96x96" />
    <link rel="icon" type="image/svg+xml" href="/img/favicons/favicon.svg" />
    <link rel="shortcut icon" href="/img/favicons/favicon.ico" />
    <link rel="apple-touch-icon" sizes="180x180" href="/img/favicons/apple-touch-icon.png" />
    <meta name="apple-mobile-web-app-title" content="Daniel Schmier – Design Engineer" />

    <meta name="apple-mobile-web-app-capable" content="yes">
    <meta name="mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">

    @vite(['resources/css/app.css', 'resources/js/error-terminal.ts'])
</head>
<body class="antialiased font-mono min-h-screen flex items-center justify-center p-4 overflow-hidden selection:bg-teal-black selection:text-off-white dark:selection:bg-off-white dark:selection:text-teal-black bg-background bg-[linear-gradient(160deg,_#f2f0ef_0%,_rgb(242,240,239)_50%,_rgb(229_228_228)_80%,_rgb(42_177_147_/_100%)_100%)] dark:bg-[linear-gradient(160deg,_#040e0c_0%,_rgb(1_2_2)_50%,_rgb(9_28_25)_80%,_rgb(42_177_147_/_35%)_100%)] bg-no-repeat bg-cover bg-center">
    
    <main id="terminal-window" class="relative z-10 w-full max-w-4xl shadow-2xl rounded-xl overflow-hidden border border-[#115e59] scorch-theme transition-shadow duration-300 hover:shadow-[0_0_60px_-15px_rgba(42,177,147,0.3)] flex flex-col min-h-[330px] max-h-[85vh] h-auto">
        
        <!-- Window Header (Draggable Handle) -->
        <div id="terminal-header" class="bg-[#0a1a18] px-4 py-3 relative flex items-center justify-end md:justify-center border-b border-[#115e59]/40 cursor-grab active:cursor-grabbing select-none">
            <!-- Window Controls (Left) -->
            <div class="absolute left-4 flex items-center space-x-2 group">
                <button onclick="window.location.href='/'" class="h-3 w-3 flex items-center justify-center rounded-full bg-[#ff5f56] text-[12px] font-bold text-black/50 opacity-100 transition-all hover:bg-[#ff5f56]/80" title="Close">
                    <span class="opacity-0 group-hover:opacity-100">✕</span>
                </button>
                <div class="h-3 w-3 flex items-center justify-center rounded-full bg-[#ffbd2e] text-[12px] font-bold text-black/50 opacity-100 transition-all hover:bg-[#ffbd2e]/80" title="Minimize">
                    <span class="opacity-0 group-hover:opacity-100">−</span>
                </div>
                <button id="terminal-fullscreen" class="h-3 w-3 flex items-center justify-center rounded-full bg-[#27c93f] text-[6px] font-bold text-black/50 opacity-100 transition-all hover:bg-[#27c93f]/80" title="Toggle Fullscreen">
                    <span class="opacity-0 group-hover:opacity-100">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 512" class="w-2 h-2 fill-current"><path d="M32 32C14.3 32 0 46.3 0 64v96c0 17.7 14.3 32 32 32s32-14.3 32-32V96h64c17.7 0 32-14.3 32-32s-14.3-32-32-32H32zM64 352c0-17.7-14.3-32-32-32S0 334.3 0 352v96c0 17.7 14.3 32 32 32h96c17.7 0 32-14.3 32-32s-14.3-32-32-32H64V352zM320 32c-17.7 0-32 14.3-32 32s14.3 32 32 32h64v64c0 17.7 14.3 32 32 32s32-14.3 32-32V64c0-17.7-14.3-32-32-32H320zM448 352c0-17.7-14.3-32-32-32s-32 14.3-32 32v64H320c-17.7 0-32 14.3-32 32s14.3 32 32 32h96c17.7 0 32-14.3 32-32V352z"/></svg>
                    </span>
                </button>
            </div>
            
            <!-- Title (Centered) -->
            <div class="flex items-center gap-2 pl-2 opacity-60 md:pl-0">
                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-folder-open text-[#ccfbf1]"><path d="m6 14 1.45-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.55 6a2 2 0 0 1-1.94 1.5H4a2 2 0 0 1-2-2V5c0-1.1.9-2 2-2h3.93a2 2 0 0 1 1.66.9l.82 1.2a2 2 0 0 0 1.66.9H18a2 2 0 0 1 2 2v2"/></svg>
                <span class="text-sm font-medium text-[#ccfbf1]"
                    ><span class="hidden md:inline">user &mdash; </span>user@scorchOS &mdash; -zsh &mdash; 80x24</span
                >
            </div>
        </div>

        <!-- Terminal Content -->
        <div id="terminal-body" class="p-6 md:p-8 text-sm md:text-base font-mono leading-relaxed relative flex-1 overflow-y-auto terminal-scrollbar">
            <div class="scanline"></div>
            
            <!-- Last Login -->
            <div class="mb-6 text-[#64748b]">Last login: {{ now()->format('D M d H:i:s') }} on ttys008</div>

            <!-- Initial Command Block -->
            <div id="initial-command" class="mb-4 hidden">
                <div class="flex flex-wrap gap-x-3 gap-y-1 mb-2">
                    <span class="text-[#2ab193] font-bold">➜</span>
                    <span class="text-[#2ab193] font-bold">~/scorchOS</span>
                    <span class="text-[#64748b]">$</span>
                    <span class="text-[#a78bfa] font-bold">cat</span>
                    <span class="text-[#ccfbf1]">resources/views/errors/@yield('code').blade.php</span>
                </div>
            </div>

            <!-- Error Output Block (Initially Hidden for Typing Effect) -->
            <div id="error-output" class="space-y-4 mb-8 pl-2 border-l-2 border-[#115e59]/50 ml-1 hidden">
                <div class="flex gap-2 text-[#ff5f56]">
                    <span>[ERROR]</span>
                    <span class="font-bold">@yield('code') @yield('message')</span>
                </div>
                
                <div class="text-[#ccfbf1] opacity-90">
                    <p>@yield('description')</p>
                </div>

                <!-- Custom Terminal Output from View -->
                <div class="text-[#2ab193] text-xs font-mono opacity-80 mt-4">
                    @yield('terminal')
                </div>
            </div>

            <!-- Suggested Actions (Appears after error) -->
            <div id="suggested-actions" class="mt-8 pt-6 border-t border-[#115e59]/30 hidden">
                <div class="mb-3 text-[#64748b] italic"># Suggested actions:</div>
                <div class="flex flex-wrap gap-4">
                    <a href="{{ url('/') }}" class="group flex items-center gap-2 text-[#60a5fa] hover:text-[#2ab193] transition-colors hover:cursor-pointer">
                        <span class="text-[#2ab193]">></span>
                        <span class="underline decoration-transparent group-hover:decoration-current transition-all">cd /home</span>
                    </a>
                    <button onclick="window.location.reload()" class="group flex items-center gap-2 text-[#60a5fa] hover:text-[#2ab193] transition-colors hover:cursor-pointer">
                        <span class="text-[#2ab193]">></span>
                        <span class="underline decoration-transparent group-hover:decoration-current transition-all">sudo retry --force</span>
                    </button>
                    @yield('actions')
                </div>
            </div>

            <!-- What has been run, and the prompt (resources/js/error-terminal.ts) -->
            <div id="terminal-session" class="mt-6"></div>
        </div>

        <!-- Bottom Bar -->
        <div class="bg-[#0a1a18] border-t border-[#115e59]/30 px-4 py-2 flex items-center justify-between text-[10px] text-[#64748b] select-none">
            <div class="flex items-center gap-4">
                <div class="flex items-center gap-1.5">
                    <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-git-branch"><line x1="6" x2="6" y1="3" y2="15"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M18 9a9 9 0 0 1-9 9"/></svg>
                    <span>main</span>
                </div>
                <div class="flex items-center gap-1.5">
                    <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-hash"><line x1="4" x2="20" y1="9" y2="9"/><line x1="4" x2="20" y1="15" y2="15"/><line x1="10" x2="8" y1="3" y2="21"/><line x1="16" x2="14" y1="3" y2="21"/></svg>
                    <span>31ab968</span>
                </div>
            </div>
            <div class="flex items-center gap-4">
                <div class="flex items-center gap-1.5">
                    <div class="w-1.5 h-1.5 rounded-full bg-[#27c93f]"></div>
                    <span>Online</span>
                </div>
                <div class="hidden items-center gap-1.5 sm:flex">
                    <kbd class="rounded-xs border border-[#115e59]/60 px-1 font-mono leading-4">tab</kbd>
                    <span>complete</span>
                </div>
                <div class="hidden items-center gap-1.5 sm:flex">
                    <kbd class="rounded-xs border border-[#115e59]/60 px-1 font-mono leading-4">↑</kbd>
                    <span>history</span>
                </div>
                <div>UTF-8</div>
                <div>Blade</div>
            </div>
        </div>
    </main>

</body>
</html>
