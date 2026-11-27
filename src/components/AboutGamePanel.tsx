import { ExternalLink, Play } from 'lucide-react';
import { GameButton } from './GameButton';

interface AboutGamePanelProps {
  onStartBattle: () => void;
  onBackToLobby: () => void;
}

export function AboutGamePanel({
  onStartBattle,
  onBackToLobby,
}: AboutGamePanelProps) {
  return (
    <div className="fixed inset-0 z-30 pt-14 bg-[#070a14]/96 backdrop-blur-md overflow-y-auto select-text">
      <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 sm:py-12 space-y-12 text-slate-100">
        {/* Hero Split */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span>Free 3D Browser Multiplayer</span>
              <span aria-hidden="true">·</span>
              <span>Mobile &amp; PC</span>
              <span aria-hidden="true">·</span>
              <span>Zero Download</span>
            </div>
            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-white leading-[1.08] [text-wrap:balance]">
              PETALFALL — Sakura Village &amp; Hospital PVP
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
              Explore a lantern-lit Japanese-inspired open world, ride or sprint across the elevated
              6-car Sakura Metro line, squad up with friends via 9-digit Game IDs, and battle up to 15
              live players inside Sakura General Hospital in FPP or TPP view.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <GameButton
                variant="active"
                onClick={onStartBattle}
                className="px-5 h-11 rounded-xl font-display text-sm font-bold tracking-wide uppercase flex items-center gap-2 whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Enter Live Arena</span>
              </GameButton>
              <GameButton
                variant="glass"
                onClick={onBackToLobby}
                className="px-5 h-11 rounded-xl font-display text-sm font-semibold whitespace-nowrap"
              >
                Back to Lobby
              </GameButton>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-xl overflow-hidden border border-white/12 bg-[#0d1222] min-h-[240px]">
            <img
              src="/src/assets/images/petalfall_sakura_village_1795781874733.jpg"
              alt="PETALFALL Sakura Village twilight street with falling cherry blossom petals and Sakura Metro"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </section>

        {/* Key Facts Strip */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-6 border-t border-white/10">
          <div className="p-4 rounded-xl bg-[#0d1222] border border-white/10">
            <div className="font-mono tabular-nums text-xl font-semibold text-white">15 Players</div>
            <div className="text-xs text-slate-400 mt-1">Live players per area room</div>
          </div>
          <div className="p-4 rounded-xl bg-[#0d1222] border border-white/10">
            <div className="font-mono tabular-nums text-xl font-semibold text-white">5 Stations</div>
            <div className="text-xs text-slate-400 mt-1">6-car closed-loop Sakura Metro</div>
          </div>
          <div className="p-4 rounded-xl bg-[#0d1222] border border-white/10">
            <div className="font-mono tabular-nums text-xl font-semibold text-white">FPP &amp; TPP</div>
            <div className="text-xs text-slate-400 mt-1">Live Killer FPP POV killcam</div>
          </div>
          <div className="p-4 rounded-xl bg-[#0d1222] border border-white/10">
            <div className="font-mono tabular-nums text-xl font-semibold text-white">Free Web</div>
            <div className="text-xs text-slate-400 mt-1">Instant play on phone &amp; PC</div>
          </div>
        </section>

        {/* Two Core Zones */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-6 border-t border-white/10">
          <article className="p-6 rounded-xl bg-[#0d1222] border border-white/10 space-y-3">
            <div className="text-xs text-slate-400">
              <span>Safe Zone</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span>Exploration &amp; Social</span>
            </div>
            <h2 className="font-display text-xl font-bold text-white">
              01. Sakura Village &amp; Sakura Metro
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Roam Sakura Village Centre, Pagoda Temple, Matsuri Mela, Garba Plaza, Tokyo Tower,
              Waterfall Gorge, and Shibuya Crossing with weapons safely holstered. Press{' '}
              <span className="font-mono text-white">R</span> at any station to ride the 6-car metro,
              or sprint across the walkable elevated tracks—just watch out for the oncoming train.
            </p>
            <a
              href="/sakura-village/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-pink-300 hover:text-pink-200 underline underline-offset-4"
            >
              <span>Read Sakura Village &amp; Metro Guide</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </article>

          <article className="p-6 rounded-xl bg-[#0d1222] border border-white/10 space-y-3">
            <div className="rounded-lg overflow-hidden border border-white/10 aspect-video mb-3">
              <img
                src="/src/assets/images/petalfall_hospital_pvp_1795781872330.jpg"
                alt="PETALFALL Sakura General Hospital PVP courtyard and rooftop helipad"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="text-xs text-slate-400">
              <span>Combat Zone</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span>Auto-Equipped Loadout</span>
            </div>
            <h2 className="font-display text-xl font-bold text-white">
              02. Sakura General Hospital PVP
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Cross the Hospital Gate to auto-equip the MED-50 Surge AR, one-shot AMP-10 Surge Sniper,
              Surge Scissors melee, and Surge Nova shockwave. Solo players get two automatic AI combat
              bots that turn off the moment a second real player enters the PVP zone.
            </p>
            <a
              href="/hospital-pvp/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-pink-300 hover:text-pink-200 underline underline-offset-4"
            >
              <span>Read Hospital PVP Tactics</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </article>
        </section>

        {/* Controls Quick Reference */}
        <section className="space-y-4 pt-6 border-t border-white/10">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-2xl font-bold text-white">Quick Controls</h2>
            <a
              href="/guide/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-pink-300 hover:text-pink-200 underline underline-offset-4"
            >
              <span>Full Weapons &amp; Controls Page</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
          <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#0d1222]">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="bg-[#12182d] border-b border-white/10 text-slate-200">
                  <th className="py-3 px-4 font-display font-semibold">Action</th>
                  <th className="py-3 px-4 font-display font-semibold">PC Controls</th>
                  <th className="py-3 px-4 font-display font-semibold">Mobile Touch</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8 text-slate-300">
                <tr>
                  <td className="py-3 px-4">Move &amp; Sprint</td>
                  <td className="py-3 px-4 font-mono tabular-nums text-white">WASD + Shift</td>
                  <td className="py-3 px-4">Left Thumb Joystick</td>
                </tr>
                <tr>
                  <td className="py-3 px-4">Jump &amp; Slide (PVP)</td>
                  <td className="py-3 px-4 font-mono tabular-nums text-white">Space / C</td>
                  <td className="py-3 px-4">Jump &amp; Slide Buttons</td>
                </tr>
                <tr>
                  <td className="py-3 px-4">Shoot, Scope &amp; Reload</td>
                  <td className="py-3 px-4 font-mono tabular-nums text-white">LMB / RMB / R</td>
                  <td className="py-3 px-4">Fire, Scope &amp; Reload Controls</td>
                </tr>
                <tr>
                  <td className="py-3 px-4">Weapons &amp; Surge Nova</td>
                  <td className="py-3 px-4 font-mono tabular-nums text-white">1 · 2 · 3 / Q</td>
                  <td className="py-3 px-4">Bottom Weapon Bar &amp; Nova</td>
                </tr>
                <tr>
                  <td className="py-3 px-4">Board Metro / Sit / Camera</td>
                  <td className="py-3 px-4 font-mono tabular-nums text-white">R / F / V</td>
                  <td className="py-3 px-4">Metro Prompt &amp; View Toggle</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Quiet Footer with Crawlable Site Links */}
        <footer className="pt-6 pb-8 border-t border-white/10 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
          <div className="font-display font-bold tracking-wider text-white">PETALFALL</div>
          <nav className="flex flex-wrap items-center gap-4" aria-label="PETALFALL Information Pages">
            <a href="/about/" className="hover:text-white transition-colors">About</a>
            <a href="/guide/" className="hover:text-white transition-colors">Game Guide</a>
            <a href="/sakura-village/" className="hover:text-white transition-colors">Sakura Village</a>
            <a href="/hospital-pvp/" className="hover:text-white transition-colors">Hospital PVP</a>
            <a href="/faq/" className="hover:text-white transition-colors">FAQ</a>
          </nav>
          <span>© 2026 PETALFALL</span>
        </footer>
      </div>
    </div>
  );
}
