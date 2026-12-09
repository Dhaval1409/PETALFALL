import { useState } from 'react';
import { ArrowRight, ChevronDown, Play } from 'lucide-react';

export interface HomePortalPageProps {
  signedInName?: string | null;
  onLaunchPlay: () => void;
  onLaunchMall: () => void;
  onLaunchDead: () => void;
}

interface PortalImageProps {
  src: string;
  alt: string;
  fallbackTitle: string;
  className?: string;
}

function PortalImage({ src, alt, fallbackTitle, className = '' }: PortalImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`w-full h-full flex items-center justify-center bg-gradient-to-br from-[#19132c] via-[#10172c] to-[#0a0d18] p-6 text-center ${className}`}
      >
        <span className="font-display text-lg font-semibold text-slate-200">{fallbackTitle}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

const SEO_LANDING_HUBS = [
  {
    href: '/free-browser-games/',
    title: 'Free 3D Browser Games (No Download)',
    desc: 'Instant WebGL multiplayer worlds, shooters, and simulators running in Chrome, Edge, and Safari.',
    category: 'Browser Games',
  },
  {
    href: '/games-like-roblox-browser/',
    title: 'Games Like Roblox in Browser Without Download',
    desc: 'Play customizable 3D blocky R15 avatars, hangouts, shopping malls, and PVP arenas right in your browser.',
    category: '3D Avatars',
  },
  {
    href: '/multiplayer-hangout-games/',
    title: 'Free 3D Online Multiplayer Hangout & Chat Games',
    desc: 'Meet friends with 9-digit Game IDs, sit on lantern-lit Sakura benches, ride the metro, and chat live.',
    category: 'Social World',
  },
  {
    href: '/cashier-simulator/',
    title: '3D Indian Rupee Cashier Simulator Online',
    desc: 'Scan items with a laser barcode scanner, return exact ₹1 to ₹500 change, and verify UPI QR payments.',
    category: 'Cashier Sim',
  },
  {
    href: '/sakura-grand-mall/',
    title: 'Sakura Grand Mall (₹) — 3D Shopping Game',
    desc: 'Explore 3 floors and 7 realistic Indian-priced departments, complete Money Quests, and work cashier shifts.',
    category: 'Mall Simulator',
  },
  {
    href: '/free-fps-shooter-browser/',
    title: 'Free Online 3D FPS Shooter in Browser (60 FPS)',
    desc: 'Switch between First-Person and Third-Person combat with Surge AR, Sniper, Shotgun, and SMG loadouts.',
    category: 'FPS Shooter',
  },
  {
    href: '/dead-tdm/',
    title: '/DEAD 40-Kill Abandoned Hospital TDM',
    desc: 'Fast-paced Red vs. Blue horror hospital Team Deathmatch with pickups, grenades, and 60 FPS mobile play.',
    category: 'Team Deathmatch',
  },
  {
    href: '/3d-driving-city-game/',
    title: 'Free 3D Open World Car & Bike Driving Game',
    desc: 'Ride street cycles, drift scooters, and sports coupes across cherry-blossom boulevards and Shibuya crossings.',
    category: '3D Driving',
  },
  {
    href: '/anime-open-world-game/',
    title: '3D Anime Japan Open World — Sakura City & Mt. Fuji',
    desc: 'Explore Tokyo Tower views, Matsuri Mela lanterns, Petalfall Station, and dynamic Day/Night Mt. Fuji skies.',
    category: 'Open World',
  },
  {
    href: '/mobile-browser-games/',
    title: 'Best Free Mobile Browser Games for Low-End Phones',
    desc: 'Auto-tuned Low, Medium, and High graphics presets with responsive touch joysticks for 2 GB–4 GB phones.',
    category: 'Mobile Web',
  },
  {
    href: '/sakura-village/',
    title: 'Sakura Village Safe Zone & 6-Car Sakura Metro',
    desc: 'Board the elevated 6-car metro train, snap Photo Mode memories, and explore every landmark across the map.',
    category: 'World Map',
  },
  {
    href: '/hospital-pvp/',
    title: 'Sakura General Hospital 15-Player PVP Arena',
    desc: 'Drop straight from the safe zone into competitive multi-floor hospital combat with live kill feeds.',
    category: 'PVP Arena',
  },
];

const BLOG_GUIDES = [
  {
    href: '/blog/best-browser-multiplayer-co-op-sandbox-games-2026/',
    title: 'Best Free Browser Multiplayer & Social Sandbox Games to Play With Friends',
    meta: 'Multiplayer Guide · 6 min read',
  },
  {
    href: '/blog/indian-rupee-cashier-simulator-trending/',
    title: 'Why 3D Indian Rupee Cashier Simulator Games Are Trending in Mobile Browsers',
    meta: 'Cashier Sim · 5 min read',
  },
  {
    href: '/blog/best-free-3d-browser-fps-games-2026/',
    title: 'Best Free 3D Browser FPS & Team Deathmatch Games With Zero Downloads',
    meta: 'FPS Arena · 6 min read',
  },
  {
    href: '/blog/best-low-end-mobile-browser-games-no-download/',
    title: 'Top Free Mobile Browser Games for Low-End Phones & Chromebooks',
    meta: 'Mobile Performance · 5 min read',
  },
  {
    href: '/blog/count-indian-rupee-change-fast-cashier-guide/',
    title: 'How to Count Indian Rupee Change Faster: Real Cashier Tricks (₹10 to ₹500)',
    meta: 'Money Skills · 5 min read',
  },
  {
    href: '/blog/how-webgl-3d-browser-games-hit-60fps-without-downloads/',
    title: 'How 3D WebGL Browser Games Hit 60 FPS Without Downloads (+ Easy FPS Boost Tips)',
    meta: 'Tech Guide · 5 min read',
  },
];

const FAQS = [
  {
    q: 'Can I play PETALFALL free online without downloading anything?',
    a: 'Yes. PETALFALL runs directly inside Chrome, Edge, Safari, and Firefox on Android, iOS, Windows, macOS, and Chromebooks with a 0 MB install. Click Play Free Now to enter the 3D lobby immediately.',
  },
  {
    q: 'Do I need an account to try PETALFALL?',
    a: 'You can enter Sakura Grand Mall (₹) and /DEAD 40-Kill TDM right away, or try the main 3D Sakura Village world as a Zero-Sign-Up Guest Visitor. Signing in with Google unlocks persistent outfits, 9-digit Friend IDs, cycles, and Hospital PVP stats.',
  },
  {
    q: 'What makes PETALFALL similar to Roblox in a web browser?',
    a: 'PETALFALL features customizable blocky R15 avatars, multiple distinct 3D experiences in one world—including an open-world Japanese city, a 3-floor Indian Rupee Shopping Mall & Cashier Simulator, and competitive FPP/TPP shooters—all running natively in your browser without installing an app.',
  },
  {
    q: 'How does the 3D Indian Rupee (₹) Cashier Simulator work?',
    a: 'Inside Sakura Grand Mall (/mall), step behind the checkout counter in First-Person view, drag grocery and retail items across the red laser barcode scanner, open the 3D cash drawer to return exact ₹1 to ₹500 notes and coins, or verify UPI QR Soundbox payments to earn mall salary.',
  },
  {
    q: 'Does PETALFALL work smoothly on low-end phones and school Chromebooks?',
    a: 'Yes. Open Graphics Settings anytime to switch between Low, Medium, High, or Max quality presets, adjust resolution scaling, and choose 30 or 60 FPS targets for smooth touch or keyboard controls.',
  },
  {
    q: 'How do I play PETALFALL online with friends?',
    a: 'Share your unique 9-digit Game ID from your profile or open the Friends panel in the lobby to add friends, send 1-on-1 direct messages, join the same 15-player Sakura Village area, or invite your squad to /DEAD 40-Kill TDM.',
  },
];

export function HomePortalPage({
  signedInName,
  onLaunchPlay,
  onLaunchMall,
  onLaunchDead,
}: HomePortalPageProps) {
  const [openFaq, setOpenFaq] = useState<number>(0);

  return (
    <div className="min-h-screen bg-[#070a14] text-slate-50 selection:bg-pink-400/30 selection:text-white">
      {/* Top Bar Contract: 3 zones (Wordmark — 5 clean nav links — 1 primary CTA) */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#070a14]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1160px] items-center justify-between gap-8 px-4 sm:px-6">
          <a
            href="/"
            className="font-display text-lg font-bold tracking-[0.06em] text-white whitespace-nowrap shrink-0"
          >
            PETALFALL
          </a>

          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300"
          >
            <a
              href="#modes"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Game Modes
            </a>
            <a
              href="/sakura-grand-mall/"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Grand Mall
            </a>
            <a
              href="/cashier-simulator/"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Cashier Sim
            </a>
            <a
              href="/guide/"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Controls
            </a>
            <a
              href="/blog/"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Blog
            </a>
          </nav>

          <button
            type="button"
            onClick={onLaunchPlay}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-pink-400 px-4 py-2 min-h-[40px] font-display text-sm font-bold text-[#070a14] hover:bg-pink-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
            <span>{signedInName ? 'Continue Playing' : 'Play Free Now'}</span>
          </button>
        </div>
      </header>

      <main>
        {/* Hero Section: Proposition + Dominant 16:9 Focal Visual + 4-Column Facts Strip */}
        <section className="mx-auto max-w-[1160px] px-4 pt-10 pb-14 sm:px-6 lg:pt-14 lg:pb-16">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-stretch">
            <div className="flex flex-col justify-center lg:col-span-6">
              <div className="mb-4 flex flex-wrap items-center gap-2 text-xs font-medium text-slate-400">
                <span>Free 3D Browser Game</span>
                <span aria-hidden="true">·</span>
                <span>Zero Downloads</span>
                <span aria-hidden="true">·</span>
                <span>Mobile, Chromebook &amp; PC</span>
              </div>

              <h1
                className="font-display text-[clamp(2.2rem,4vw,3.45rem)] font-bold leading-[1.08] tracking-tight text-white mb-5"
                style={{ textWrap: 'balance' }}
              >
                Explore Sakura City, Run a 3D Cashier Mall, or Battle Live in Your Browser
              </h1>

              <p className="max-w-[58ch] text-base leading-relaxed text-slate-300 mb-7">
                PETALFALL is a free-to-play 3D multiplayer web world that launches straight in Chrome
                or Safari. Hang out with friends across lantern-lit Sakura Village, drive street
                cycles and sports cars, work the First-Person 3D Indian Rupee (₹) Cashier Simulator
                inside Sakura Grand Mall, or jump into 15-player Hospital PVP and /DEAD 40-Kill TDM.
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onLaunchPlay}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-pink-400 px-6 py-3 min-h-[44px] font-display text-sm font-bold text-[#070a14] hover:bg-pink-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  <span>
                    {signedInName ? `Enter Lobby as ${signedInName}` : 'Play PETALFALL Free'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onLaunchMall}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/[0.03] px-5 py-3 min-h-[44px] font-display text-sm font-semibold text-white hover:bg-white/[0.08] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>Open Cashier Mall (₹)</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[260px] overflow-hidden rounded-xl border border-white/10 bg-[#0d1222]">
                <PortalImage
                  src="/src/assets/images/petalfall_sakura_city_hero_1796811770949.jpg"
                  alt="PETALFALL Sakura Village 3D multiplayer browser open world with elevated metro train, cherry blossom trees, and Mount Fuji"
                  fallbackTitle="PETALFALL — Sakura Village 3D Open World"
                  className="h-full w-full object-cover"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070a14]/80 via-[#070a14]/15 to-transparent"
                />
                <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-4">
                  <p className="text-xs font-medium text-slate-200">
                    Sakura Village Safe Zone · Elevated 6-Car Metro · Live 15-Player World
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Full-Width 4-Column Game Facts Strip */}
          <div className="mt-10 grid grid-cols-2 gap-4 border-t border-white/10 pt-8 md:grid-cols-4">
            <div className="rounded-xl border border-white/10 bg-[#0d1222] p-4">
              <p className="font-mono-num text-xl font-semibold text-white">0 MB</p>
              <p className="mt-1 text-xs text-slate-400">Install size — instant WebGL launch</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#0d1222] p-4">
              <p className="font-mono-num text-xl font-semibold text-white">15 Players</p>
              <p className="mt-1 text-xs text-slate-400">Live multiplayer per Sakura area</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#0d1222] p-4">
              <p className="font-mono-num text-xl font-semibold text-white">30–60 FPS</p>
              <p className="mt-1 text-xs text-slate-400">Tuned presets for mobile &amp; PC</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#0d1222] p-4">
              <p className="font-mono-num text-xl font-semibold text-white">₹1 – ₹500</p>
              <p className="mt-1 text-xs text-slate-400">Practice Indian Rupee Cashier Sim</p>
            </div>
          </div>
        </section>

        {/* Section 1: Asymmetric Bento Grid of Core Playable Modes */}
        <section id="modes" className="border-t border-white/10 py-14 sm:py-16">
          <div className="mx-auto max-w-[1160px] px-4 sm:px-6">
            <div className="mb-9 max-w-[700px]">
              <h2
                className="font-display text-[clamp(1.6rem,2.8vw,2.35rem)] font-bold tracking-tight text-white mb-3"
                style={{ textWrap: 'balance' }}
              >
                Four 3D Browser Worlds Under One Roof
              </h2>
              <p className="text-base text-slate-300">
                Switch between chill open-world exploration, hands-on Indian Rupee retail simulation,
                city driving, and fast FPP/TPP combat without leaving your browser tab.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
              {/* Marquee Card 1 (span 2) */}
              <article className="flex flex-col justify-between gap-5 rounded-xl border border-white/10 bg-[#0d1222] p-6 lg:col-span-2">
                <div className="overflow-hidden rounded-lg border border-white/10 aspect-[16/9] bg-[#12182d]">
                  <PortalImage
                    src="/src/assets/images/petalfall_sakura_city_hero_1796811770949.jpg"
                    alt="Sakura Village 3D multiplayer hangout game with blocky avatars, benches, and metro train"
                    fallbackTitle="Sakura Village 3D Multiplayer World"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div>
                  <div className="mb-2 flex items-center gap-2 text-xs text-slate-400">
                    <span>Open World Hangout</span>
                    <span aria-hidden="true">·</span>
                    <span>Live Chat &amp; 9-Digit Friend IDs</span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-white mb-2">
                    Sakura Village, Petalfall Station &amp; 6-Car Sakura Metro
                  </h3>
                  <p className="text-sm leading-relaxed text-slate-300 mb-4">
                    Stroll beneath drifting cherry blossoms, sit with friends on glowing street
                    benches, board the elevated 6-car Sakura Metro loop, take scenic Photo Mode
                    snapshots in front of Mt. Fuji and Tokyo Tower, and customize your 3D R15 avatar.
                  </p>
                  <div className="flex flex-wrap items-center gap-5">
                    <button
                      type="button"
                      onClick={onLaunchPlay}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-pink-300 hover:text-pink-200 cursor-pointer"
                    >
                      <span>Play Sakura Village</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <a
                      href="/sakura-village/"
                      className="text-sm font-medium text-slate-300 hover:text-white underline-offset-4 hover:underline"
                    >
                      Explore World Guide
                    </a>
                  </div>
                </div>
              </article>

              {/* Card 2 (span 1) */}
              <article className="flex flex-col justify-between gap-5 rounded-xl border border-white/10 bg-[#0d1222] p-6">
                <div className="overflow-hidden rounded-lg border border-white/10 aspect-[16/9] bg-[#12182d]">
                  <PortalImage
                    src="/src/assets/images/petalfall_grand_mall_cashier_1796811770601.jpg"
                    alt="Sakura Grand Mall 3D Indian Rupee Cashier Simulator with barcode scanner, cash drawer, and UPI QR stand"
                    fallbackTitle="Sakura Grand Mall & 3D Cashier Simulator"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div>
                  <div className="mb-2 flex items-center gap-2 text-xs text-slate-400">
                    <span>Cashier Simulator</span>
                    <span aria-hidden="true">·</span>
                    <span>Indian Rupees (₹) &amp; UPI</span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-white mb-2">
                    Sakura Grand Mall &amp; 3D Cashier Job
                  </h3>
                  <p className="text-sm leading-relaxed text-slate-300 mb-4">
                    Shop across 3 floors and 7 realistic Indian-priced departments, or clock in as a
                    First-Person cashier: drag items across the red laser scanner, open the 3D cash
                    drawer, hand back exact ₹ notes &amp; coins, and verify UPI QR Soundbox alerts.
                  </p>
                  <div className="flex flex-wrap items-center gap-5">
                    <button
                      type="button"
                      onClick={onLaunchMall}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-pink-300 hover:text-pink-200 cursor-pointer"
                    >
                      <span>Launch /mall</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <a
                      href="/cashier-simulator/"
                      className="text-sm font-medium text-slate-300 hover:text-white underline-offset-4 hover:underline"
                    >
                      Cashier Sim Guide
                    </a>
                  </div>
                </div>
              </article>

              {/* Card 3 (span 1) */}
              <article className="flex flex-col justify-between gap-5 rounded-xl border border-white/10 bg-[#0d1222] p-6">
                <div className="overflow-hidden rounded-lg border border-white/10 aspect-[16/9] bg-[#12182d]">
                  <PortalImage
                    src="/src/assets/images/petalfall_hospital_pvp_arena_1796811771316.jpg"
                    alt="PETALFALL Sakura General Hospital PVP and /DEAD 40-Kill Team Deathmatch 3D browser FPS shooter"
                    fallbackTitle="Hospital PVP & /DEAD 40-Kill TDM"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div>
                  <div className="mb-2 flex items-center gap-2 text-xs text-slate-400">
                    <span>3D FPS &amp; TPS Combat</span>
                    <span aria-hidden="true">·</span>
                    <span>40-Kill TDM</span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-white mb-2">
                    Hospital PVP &amp; /DEAD 40-Kill TDM
                  </h3>
                  <p className="text-sm leading-relaxed text-slate-300 mb-4">
                    Step across the Sakura General Hospital boundary for live 15-player combat or
                    enter /DEAD for Red vs. Blue 40-Kill Horror Hospital Team Deathmatch with MED-50
                    Surge AR, AMP-10 Sniper, Shotgun, grenades, and instant FPP/TPP switching.
                  </p>
                  <div className="flex flex-wrap items-center gap-5">
                    <button
                      type="button"
                      onClick={onLaunchDead}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-pink-300 hover:text-pink-200 cursor-pointer"
                    >
                      <span>Play /DEAD TDM</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <a
                      href="/dead-tdm/"
                      className="text-sm font-medium text-slate-300 hover:text-white underline-offset-4 hover:underline"
                    >
                      TDM Tactics
                    </a>
                  </div>
                </div>
              </article>

              {/* Marquee Card 4 (span 2) */}
              <article className="flex flex-col justify-between gap-5 rounded-xl border border-white/10 bg-[#0d1222] p-6 lg:col-span-2">
                <div className="overflow-hidden rounded-lg border border-white/10 aspect-[16/9] bg-[#12182d]">
                  <PortalImage
                    src="/src/assets/images/petalfall_driving_night_city_1796811771622.jpg"
                    alt="3D open world car and street cycle driving through cherry blossom avenue toward Tokyo Tower and Mount Fuji"
                    fallbackTitle="3D City Driving, Cycles & Sports Coupes"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div>
                  <div className="mb-2 flex items-center gap-2 text-xs text-slate-400">
                    <span>3D Driving &amp; Vehicles</span>
                    <span aria-hidden="true">·</span>
                    <span>Cycles, Scooters &amp; Coupes</span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-white mb-2">
                    Open-World Car Driving, Street Cycles &amp; Night City Cruising
                  </h3>
                  <p className="text-sm leading-relaxed text-slate-300 mb-4">
                    Grab a free Sakura Street Cycle from Petalfall Station stands or open your
                    garage to drive high-speed sports coupes, muscle cars, and drift scooters down
                    cherry-blossom avenues with dynamic real-time Day, Sunset, and Starlight skies.
                  </p>
                  <div className="flex flex-wrap items-center gap-5">
                    <button
                      type="button"
                      onClick={onLaunchPlay}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-pink-300 hover:text-pink-200 cursor-pointer"
                    >
                      <span>Drive in Sakura City</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <a
                      href="/3d-driving-city-game/"
                      className="text-sm font-medium text-slate-300 hover:text-white underline-offset-4 hover:underline"
                    >
                      Vehicle &amp; Driving Guide
                    </a>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* Section 2: Numbered Editorial Capabilities (Why Players Choose PETALFALL) */}
        <section className="border-t border-white/10 py-14 sm:py-16">
          <div className="mx-auto max-w-[1160px] px-4 sm:px-6">
            <div className="mb-10 max-w-[700px]">
              <h2
                className="font-display text-[clamp(1.6rem,2.8vw,2.35rem)] font-bold tracking-tight text-white mb-3"
                style={{ textWrap: 'balance' }}
              >
                Built for Instant Multiplayer Play on Any Browser
              </h2>
              <p className="text-base text-slate-300">
                No app store wait times, no multi-gigabyte updates, and no forced hardware barriers.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-x-10 gap-y-8 md:grid-cols-2">
              <div className="border-t border-white/10 pt-5">
                <h3 className="font-display text-lg font-semibold text-white mb-2">
                  01. Play 3D Avatar Worlds Like Roblox Without Downloading
                </h3>
                <p className="text-sm leading-relaxed text-slate-300 mb-3">
                  Customize blocky R15 boy and girl avatars, unlock outfits and emotes, and roam a
                  shared 3D city directly in Chrome, Safari, or Edge.
                </p>
                <a
                  href="/games-like-roblox-browser/"
                  className="text-sm font-semibold text-pink-300 hover:text-pink-200"
                >
                  Read browser 3D avatar guide →
                </a>
              </div>

              <div className="border-t border-white/10 pt-5">
                <h3 className="font-display text-lg font-semibold text-white mb-2">
                  02. Real-Time Social Hangout With 9-Digit Friend IDs &amp; Direct Chat
                </h3>
                <p className="text-sm leading-relaxed text-slate-300 mb-3">
                  Every signed-in player gets a permanent 9-digit Game ID to add friends, send
                  private direct messages, use global world chat, and squad up together.
                </p>
                <a
                  href="/multiplayer-hangout-games/"
                  className="text-sm font-semibold text-pink-300 hover:text-pink-200"
                >
                  See multiplayer hangout features →
                </a>
              </div>

              <div className="border-t border-white/10 pt-5">
                <h3 className="font-display text-lg font-semibold text-white mb-2">
                  03. Learn &amp; Practice Real Indian Rupee (₹) Cashier Math in 3D
                </h3>
                <p className="text-sm leading-relaxed text-slate-300 mb-3">
                  Handle realistic whole-rupee prices using ₹10 to ₹500 notes, ₹1 to ₹10 coins,
                  GST/discount bills, cash register change counting, and UPI QR confirmations.
                </p>
                <a
                  href="/cashier-simulator/"
                  className="text-sm font-semibold text-pink-300 hover:text-pink-200"
                >
                  Explore 3D Cashier Simulator →
                </a>
              </div>

              <div className="border-t border-white/10 pt-5">
                <h3 className="font-display text-lg font-semibold text-white mb-2">
                  04. Optimized WebGL Graphics for Low-End Phones &amp; Chromebooks
                </h3>
                <p className="text-sm leading-relaxed text-slate-300 mb-3">
                  Adaptive device scaling, responsive dual touch controls, and instant Low/Medium/High
                  quality toggles keep frame rates smooth on budget Android phones and laptops.
                </p>
                <a
                  href="/mobile-browser-games/"
                  className="text-sm font-semibold text-pink-300 hover:text-pink-200"
                >
                  Check mobile &amp; Chromebook tips →
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: Controls & Platform Specs Table */}
        <section className="border-t border-white/10 py-14 sm:py-16">
          <div className="mx-auto max-w-[1160px] px-4 sm:px-6">
            <div className="mb-8 max-w-[700px]">
              <h2
                className="font-display text-[clamp(1.5rem,2.6vw,2.15rem)] font-bold tracking-tight text-white mb-2"
                style={{ textWrap: 'balance' }}
              >
                Controls &amp; Device Compatibility
              </h2>
              <p className="text-base text-slate-300">
                Full keyboard-and-mouse precision on desktop plus dedicated touch controls on phones
                and tablets.
              </p>
            </div>

            <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#0d1222]">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-white/10 bg-[#12182d] font-display text-white">
                    <th className="px-5 py-3.5 font-semibold">Platform</th>
                    <th className="px-5 py-3.5 font-semibold">Movement &amp; Aim</th>
                    <th className="px-5 py-3.5 font-semibold">Action &amp; Perspective</th>
                    <th className="px-5 py-3.5 font-semibold">Target FPS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 text-slate-300">
                  <tr>
                    <td className="px-5 py-3.5 font-medium text-white">Windows / macOS PC</td>
                    <td className="px-5 py-3.5">WASD + Mouse Look + Shift Sprint + Space Jump</td>
                    <td className="px-5 py-3.5">V (FPP/TPP) · E (Interact) · G (Garage) · P (Photo)</td>
                    <td className="px-5 py-3.5 font-mono-num text-white">60 FPS</td>
                  </tr>
                  <tr>
                    <td className="px-5 py-3.5 font-medium text-white">Android Chrome / Edge</td>
                    <td className="px-5 py-3.5">Left Virtual Joystick + Right Drag Camera Look</td>
                    <td className="px-5 py-3.5">On-Screen Jump, Fire, Scope, Sit &amp; Metro Buttons</td>
                    <td className="px-5 py-3.5 font-mono-num text-white">30–60 FPS</td>
                  </tr>
                  <tr>
                    <td className="px-5 py-3.5 font-medium text-white">iPhone &amp; iPad Safari</td>
                    <td className="px-5 py-3.5">Touch Joystick + Smooth Swipe Look + Landscape HUD</td>
                    <td className="px-5 py-3.5">1-Tap Cashier Scan, Cash Drawer &amp; FPP/TPP Toggle</td>
                    <td className="px-5 py-3.5 font-mono-num text-white">60 FPS</td>
                  </tr>
                  <tr>
                    <td className="px-5 py-3.5 font-medium text-white">Chromebook Browser</td>
                    <td className="px-5 py-3.5">Full Keyboard WASD + Trackpad / Mouse Support</td>
                    <td className="px-5 py-3.5">Zero Install · Instant Browser Play at /play</td>
                    <td className="px-5 py-3.5 font-mono-num text-white">45–60 FPS</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Section 4: Complete Crawlable Directory of PETALFALL Pages & Guides */}
        <section className="border-t border-white/10 py-14 sm:py-16">
          <div className="mx-auto max-w-[1160px] px-4 sm:px-6">
            <div className="mb-9 flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-[700px]">
                <h2
                  className="font-display text-[clamp(1.5rem,2.6vw,2.15rem)] font-bold tracking-tight text-white mb-2"
                  style={{ textWrap: 'balance' }}
                >
                  Explore PETALFALL Modes, Guides &amp; Gaming Hub
                </h2>
                <p className="text-base text-slate-300">
                  Browse dedicated pages for every gameplay mode, browser gaming guide, and cashier
                  simulator tutorial.
                </p>
              </div>
              <a
                href="/blog/"
                className="text-sm font-semibold text-pink-300 hover:text-pink-200 whitespace-nowrap"
              >
                View all blog articles →
              </a>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {SEO_LANDING_HUBS.map((page) => (
                <a
                  key={page.href}
                  href={page.href}
                  className="group flex flex-col justify-between rounded-xl border border-white/10 bg-[#0d1222] p-5 hover:border-white/25 transition-colors"
                >
                  <div>
                    <p className="mb-1.5 text-xs text-slate-400">{page.category}</p>
                    <h3 className="font-display text-base font-semibold text-white group-hover:text-pink-300 transition-colors mb-2">
                      {page.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-slate-400">{page.desc}</p>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-pink-300">
                    <span>Read page</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </a>
              ))}
            </div>

            {/* Featured Blog Articles Row */}
            <div className="mt-10 rounded-xl border border-white/10 bg-[#0d1222] p-6">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-display text-lg font-bold text-white">
                  Latest Browser Gaming Guides &amp; Tips
                </h3>
                <a
                  href="/blog/"
                  className="text-xs font-semibold text-pink-300 hover:text-pink-200"
                >
                  Open PETALFALL Blog →
                </a>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {BLOG_GUIDES.map((post) => (
                  <a
                    key={post.href}
                    href={post.href}
                    className="block border-t border-white/10 pt-3.5 group"
                  >
                    <p className="text-xs text-slate-400 mb-1">{post.meta}</p>
                    <p className="font-display text-sm font-semibold text-slate-100 group-hover:text-pink-300 transition-colors leading-snug">
                      {post.title}
                    </p>
                  </a>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Section 5: Interactive FAQ Accordion */}
        <section className="border-t border-white/10 py-14 sm:py-16">
          <div className="mx-auto max-w-[1160px] px-4 sm:px-6">
            <div className="mb-8 max-w-[700px]">
              <h2
                className="font-display text-[clamp(1.5rem,2.6vw,2.15rem)] font-bold tracking-tight text-white mb-2"
                style={{ textWrap: 'balance' }}
              >
                Frequently Asked Questions
              </h2>
              <p className="text-base text-slate-300">
                Everything you need to know before jumping into PETALFALL.
              </p>
            </div>

            <div className="max-w-[840px] space-y-3">
              {FAQS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div
                    key={item.q}
                    className="rounded-xl border border-white/10 bg-[#0d1222] overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                      aria-expanded={isOpen}
                      className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-display text-base font-semibold text-white hover:bg-white/[0.03] transition-colors cursor-pointer"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-pink-300 transition-transform duration-200 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-5 text-sm leading-relaxed text-slate-300">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Final Conversion CTA Band */}
        <section className="border-t border-white/10 py-14">
          <div className="mx-auto max-w-[1160px] px-4 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-6 rounded-2xl border border-white/15 bg-[#12182d] p-7 sm:p-9">
              <div className="max-w-[620px]">
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mb-2">
                  Ready to Drop Into Sakura City?
                </h2>
                <p className="text-sm sm:text-base text-slate-300">
                  Launch PETALFALL directly in your browser on mobile, Chromebook, or PC—free with
                  zero downloads.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onLaunchPlay}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-pink-400 px-6 py-3 min-h-[44px] font-display text-sm font-bold text-[#070a14] hover:bg-pink-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  <span>Play PETALFALL Now</span>
                </button>
                <button
                  type="button"
                  onClick={onLaunchDead}
                  className="inline-flex items-center justify-center rounded-lg border border-white/15 px-5 py-3 min-h-[44px] font-display text-sm font-semibold text-white hover:bg-white/[0.06] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>Jump Into /DEAD TDM</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer Mirroring All Crawlable Site Links */}
      <footer className="border-t border-white/10 py-10">
        <div className="mx-auto flex max-w-[1160px] flex-col gap-6 px-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <a
              href="/"
              className="font-display text-base font-bold tracking-[0.06em] text-white"
            >
              PETALFALL
            </a>
            <nav aria-label="Footer Navigation" className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-400">
              <a href="/play" onClick={(e) => { e.preventDefault(); onLaunchPlay(); }} className="hover:text-white">
                Play Lobby
              </a>
              <a href="/free-browser-games/" className="hover:text-white">
                Free Browser Games
              </a>
              <a href="/games-like-roblox-browser/" className="hover:text-white">
                Games Like Roblox
              </a>
              <a href="/multiplayer-hangout-games/" className="hover:text-white">
                Multiplayer Hangout
              </a>
              <a href="/cashier-simulator/" className="hover:text-white">
                Cashier Simulator
              </a>
              <a href="/sakura-grand-mall/" className="hover:text-white">
                Sakura Grand Mall
              </a>
              <a href="/free-fps-shooter-browser/" className="hover:text-white">
                Browser FPS
              </a>
              <a href="/dead-tdm/" className="hover:text-white">
                /DEAD TDM
              </a>
              <a href="/3d-driving-city-game/" className="hover:text-white">
                3D Driving
              </a>
              <a href="/anime-open-world-game/" className="hover:text-white">
                Anime Open World
              </a>
              <a href="/mobile-browser-games/" className="hover:text-white">
                Mobile Games
              </a>
              <a href="/guide/" className="hover:text-white">
                Controls Guide
              </a>
              <a href="/about/" className="hover:text-white">
                About
              </a>
              <a href="/faq/" className="hover:text-white">
                FAQ
              </a>
              <a href="/blog/" className="hover:text-white">
                Blog
              </a>
            </nav>
          </div>
          <p className="text-xs text-slate-500">
            © 2026 PETALFALL. Free 3D multiplayer browser open world, Sakura Grand Mall (₹) Cashier Simulator, and Hospital PVP arena.
          </p>
        </div>
      </footer>
    </div>
  );
}
