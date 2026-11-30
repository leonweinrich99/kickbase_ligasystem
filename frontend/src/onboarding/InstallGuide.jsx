import React, { useState } from 'react';
import appLogo from '../assets/app_logo.png';

// PWA-Installationsanleitung (iOS-Screenshots / Android-Auto-Install).
// Unverändert aus der alten Neulings-Tour übernommen, jetzt als eigener Baustein
// am Ende der Neulings-Reise.
// Offizielle SVG Marken-Logos & Echte Browser-Icons
const AppleIcon = ({ className = "w-6 h-6" }) => (
  <svg className={className} viewBox="0 0 384 512" fill="currentColor">
    <path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-92.1zm-56.3-157.9c21.1-25.5 35.3-61.1 31.4-96.8-30.4 1.2-67.4 20.3-89.2 45.8-19.6 22.8-36.8 59-32.2 93.9 33.9 2.6 68.9-17.4 90-42.9z"/>
  </svg>
);

const AndroidIcon = ({ className = "w-6 h-6" }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M17.523 15.3414c-.5511 0-.998.4469-.998.998 0 .551.4469.998.998.998.551 0 .998-.447.998-.998 0-.5511-.447-.998-.998-.998zm-11.046 0c-.5511 0-.998.4469-.998.998 0 .551.4469.998.998.998.5511 0 .998-.447.998-.998 0-.5511-.4469-.998-.998-.998zM6.16 7.5022l-1.674-2.899c-.1446-.2504-.0587-.571.1917-.7157.2505-.1446.5711-.0587.7157.1917l1.7062 2.9547c1.4704-.6721 3.1258-1.0491 4.9004-1.0491 1.7746 0 3.43.377 4.9004 1.0491l1.7062-2.9547c.1446-.2504.4652-.3363.7157-.1917.2504.1446.3363.4653.1917.7157l-1.674 2.899C20.6133 9.0768 22 11.3853 22 14.0204H2C2 11.3853 3.3867 9.0768 6.16 7.5022zM12 21.02c-4.9706 0-4.0294-9-9-9 0-.34.0205-.675.0592-1.004h17.8816c.0387.329.0592.664.0592 1.004 0 4.9706-4.0294 9-9 9z"/>
  </svg>
);

const SafariIcon = ({ className = "w-4 h-4" }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10"/>
    <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>
  </svg>
);

const SafariShareIcon = ({ className = "w-4 h-4" }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/>
    <polyline points="16 6 12 2 8 6"/>
    <line x1="12" y1="2" x2="12" y2="15"/>
  </svg>
);

const ChromeIcon = ({ className = "w-4 h-4" }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10"/>
    <circle cx="12" cy="12" r="4"/>
    <line x1="21.17" y1="8" x2="12" y2="8"/>
    <line x1="3.95" y1="6.06" x2="8.54" y2="14"/>
    <line x1="10.88" y1="21.94" x2="15.46" y2="14"/>
  </svg>
);

export default function InstallGuide({ deferredPrompt, onDone, doneLabel = 'Weiter →' }) {
  const [selectedOS, setSelectedOS] = useState(null);
  const [pwaStep, setPwaStep] = useState(0);
  const advanceToFeatureTour = onDone;
  const tour = { deferredPrompt };
  // IOS Tutorial Content definition (unter Nutzung der echten Screenshots aus Downloads)
  const iosSteps = [
    {
      title: '1. Safari Menü ( ... ) öffnen',
      text: 'Tippe unten in der Adressleiste von Safari auf die drei Punkte ( ... ) auf der rechten Seite.',
      renderGraphic: () => (
        <div className="oct-md w-full bg-[#111] border border-[#2e2e2e] rounded-xl p-2 my-2 text-center shadow-inner">
          <img src="/tutorial/ios_1.jpg" alt="Safari Menü" className="w-full max-h-[160px] object-contain mx-auto rounded-lg mb-2" />
          <button
            onClick={async (e) => {
              e.stopPropagation();
              if (navigator.share) {
                try {
                  await navigator.share({
                    title: 'Kickbase Ligasystem',
                    text: 'Ligasystem App auf Home-Bildschirm speichern',
                    url: window.location.href
                  });
                  setPwaStep(2);
                } catch {
                  setPwaStep(1);
                }
              } else {
                setPwaStep(1);
              }
            }}
            className="oct-md w-full py-2 px-3 bg-sky-500 hover:bg-sky-400 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-lg flex items-center justify-center gap-2 transition-all transform active:scale-95 cursor-pointer"
          >
            <SafariShareIcon className="w-4 h-4 text-white" /> Teilen-Menü direkt öffnen [↑]
          </button>
        </div>
      )
    },
    {
      title: '2. Auf "Teilen" tippen',
      text: 'Tippe ganz oben im aufstappenden Safari-Menü auf "Teilen" mit dem Quadrat-Symbol [↑].',
      renderGraphic: () => (
        <div className="oct-md w-full bg-[#111] border border-[#2e2e2e] rounded-xl p-2 my-2 text-center shadow-inner">
          <img src="/tutorial/ios_2.jpg" alt="Teilen wählen" className="w-full max-h-[180px] object-contain mx-auto rounded-lg" />
        </div>
      )
    },
    {
      title: '3. "Zum Home-Bildschirm" wählen',
      text: 'Scrolle im iOS-Freigabefenster nach unten und tippe auf den Menüeintrag "Zum Home-Bildschirm" mit dem Plus-Icon (+).',
      renderGraphic: () => (
        <div className="oct-md w-full bg-[#111] border border-[#2e2e2e] rounded-xl p-2 my-2 text-center shadow-inner">
          <img src="/tutorial/ios_3.jpg" alt="Zum Home-Bildschirm" className="w-full max-h-[190px] object-contain mx-auto rounded-lg" />
        </div>
      )
    },
    {
      title: '4. "Als Web-App öffnen" prüfen & Hinzufügen 🚀',
      text: 'Achte darauf, dass der Schalter "Als Web-App öffnen" GRÜN ist, und tippe oben rechts auf "Hinzufügen".',
      renderGraphic: () => (
        <div className="oct-md w-full bg-[#111] border border-[#2e2e2e] rounded-xl p-2 my-2 text-center shadow-inner">
          <img src="/tutorial/ios_4.jpg" alt="Als Web-App öffnen & Hinzufügen" className="w-full max-h-[180px] object-contain mx-auto rounded-lg" />
        </div>
      )
    }
  ];

  // Android Tutorial Content definition
  const androidSteps = [
    {
      title: '1. Chrome 3-Punkte-Menü & Auto-Install',
      text: 'Nutze den Button für die automatische 1-Klick Installation oder tippe oben rechts auf das Drei-Punkte-Menü ( ⋮ ).',
      renderGraphic: () => (
        <div className="oct-md w-full bg-[#111] border border-[#2e2e2e] rounded-xl p-3 my-2 text-left shadow-inner">
          <button
            onClick={async (e) => {
              e.stopPropagation();
              if (tour.deferredPrompt) {
                tour.deferredPrompt.prompt();
                const { outcome } = await tour.deferredPrompt.userChoice;
                if (outcome === 'accepted') {
                  advanceToFeatureTour();
                }
              } else {
                setPwaStep(1);
              }
            }}
            className="oct-md w-full py-2.5 px-3 bg-[#ff5c3e] hover:bg-[#ff5c3e]/90 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-lg flex items-center justify-center gap-2 transition-all transform active:scale-95 mb-2 cursor-pointer"
          >
            <AndroidIcon className="w-4 h-4 text-white" /> Jetzt automatisch installieren 📲
          </button>
          <div className="text-[10px] text-gray-400 text-center font-semibold">
            Oder manuell oben rechts in Chrome auf ( ⋮ ) tippen
          </div>
        </div>
      )
    },
    {
      title: '2. "App installieren" wählen',
      text: 'Suche im geöffneten Menü nach der Option "App installieren" 📲 oder "Zum Startbildschirm hinzufügen".',
      renderGraphic: () => (
        <div className="oct-md w-full bg-[#111] border border-[#2e2e2e] rounded-xl p-3 my-2 text-left">
          <div className="space-y-1.5 text-xs text-gray-300">
            <div className="px-3 py-1.5 text-gray-500">Neuer Tab</div>
            <div className="px-3 py-1.5 text-gray-500">Lesezeichen</div>
            <div className="flex items-center justify-between px-3 py-2 bg-[#ff5c3e]/20 border border-[#ff5c3e] rounded-lg text-white font-bold animate-pulse">
              <span className="flex items-center gap-2">
                <AndroidIcon className="w-4 h-4 text-emerald-400" /> App installieren
              </span>
              <span className="text-[10px] bg-[#ff5c3e] px-2 py-0.5 rounded text-white font-black">HIER TIPPEN</span>
            </div>
            <div className="px-3 py-1.5 text-gray-500">Zum Startbildschirm...</div>
          </div>
        </div>
      )
    },
    {
      title: '3. Bestätigen & Schnellzugriff nutzen 🚀',
      text: 'Tippe im Bestätigungs-Popup auf "Installieren". Die App wird direkt auf deinem Home-Bildschirm abgelegt!',
      renderGraphic: () => (
        <div className="oct-md w-full bg-[#111] border border-[#2e2e2e] rounded-xl p-4 my-2 text-center">
          <div className="w-12 h-12 mx-auto mb-2 bg-[#1f1f1f] border border-[#333] rounded-2xl oct-md flex items-center justify-center text-emerald-400 shadow-lg">
            <AndroidIcon className="w-7 h-7" />
          </div>
          <div className="text-xs font-bold text-white mb-1">Ligasystem App installieren?</div>
          <div className="inline-block bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 text-[10px] font-black uppercase px-3 py-1 rounded-full oct-pill">
            ✓ Bereit zur Installation
          </div>
        </div>
      )
    }
  ];

  return (
            <div>
              {selectedOS === null && (
                <div className="text-center">
                  <img src={appLogo} alt="" aria-hidden="true" className="w-20 h-20 mx-auto mb-2 rounded-2xl object-contain shadow-[0_8px_24px_rgba(255,92,62,0.25)]" />
                  <div className="text-[10px] font-black uppercase tracking-widest text-[#ff5c3e] mb-1">
                    Fast geschafft
                  </div>
                  <h3 className="text-base font-black uppercase text-white mb-2">
                    App auf Home-Bildschirm speichern
                  </h3>
                  <p className="text-xs text-[#8b92a5] leading-relaxed mb-5">
                    Für schnellen Zugriff und echtes App-Feeling kannst du das Ligasystem als App speichern. Welches Betriebssystem nutzt du?
                  </p>

                  <div className="grid grid-cols-2 gap-3 mb-4">
                    <button
                      onClick={async (e) => {
                        e.stopPropagation();
                        setSelectedOS('ios');
                        setPwaStep(0);
                        if (navigator.share) {
                          try {
                            await navigator.share({
                              title: 'Kickbase Ligasystem',
                              text: 'Kickbase Ligasystem App auf Home-Bildschirm speichern',
                              url: window.location.href
                            });
                          } catch { /* Teilen abgebrochen */ }
                        }
                      }}
                      className="oct-md flex flex-col items-center justify-center p-4 bg-[#222222] hover:bg-[#2e2e2e] border border-[#3a3a3a] hover:border-[#ff5c3e]/60 rounded-xl transition-all group cursor-pointer"
                    >
                      <div className="oct-md w-10 h-10 mb-2 rounded-xl bg-white/10 flex items-center justify-center text-white group-hover:scale-110 group-hover:bg-white/20 transition-all">
                        <AppleIcon className="w-6 h-6 text-white" />
                      </div>
                      <span className="text-xs font-black text-white uppercase tracking-wider">Apple (iOS)</span>
                      <span className="text-[10px] text-sky-400 font-bold mt-1 bg-sky-500/10 px-2 py-0.5 rounded border border-sky-500/30">
                        ⚡ Teilen öffnen [↑]
                      </span>
                    </button>

                    <button
                      onClick={async (e) => {
                        e.stopPropagation();
                        setSelectedOS('android');
                        setPwaStep(0);
                        if (tour.deferredPrompt) {
                          tour.deferredPrompt.prompt();
                        }
                      }}
                      className="oct-md flex flex-col items-center justify-center p-4 bg-[#222222] hover:bg-[#2e2e2e] border border-[#3a3a3a] hover:border-[#ff5c3e]/60 rounded-xl transition-all group cursor-pointer"
                    >
                      <div className="oct-md w-10 h-10 mb-2 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-400 group-hover:scale-110 group-hover:bg-emerald-500/20 transition-all">
                        <AndroidIcon className="w-6 h-6 text-emerald-400" />
                      </div>
                      <span className="text-xs font-black text-white uppercase tracking-wider">Android</span>
                      <span className="text-[10px] text-emerald-400 font-bold mt-1 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/30">
                        📲 Auto-Install
                      </span>
                    </button>
                  </div>

                  <button
                    onClick={advanceToFeatureTour}
                    className="oct-md oct-bd-none w-full py-2.5 text-[10px] font-black uppercase tracking-widest text-white bg-[#ff5c3e] hover:bg-[#ff5c3e]/90 rounded-xl transition-colors cursor-pointer shadow-lg"
                  >
                    {doneLabel}
                  </button>
                </div>
              )}

              {selectedOS === 'ios' && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="text-[9px] font-black uppercase tracking-widest text-[#ff5c3e] flex items-center gap-1.5">
                      <AppleIcon className="w-3.5 h-3.5 text-white" /> Apple iOS • Schritt {pwaStep + 1} / {iosSteps.length}
                    </div>
                    <button
                      onClick={() => setSelectedOS(null)}
                      className="text-[9px] font-bold text-[#8b92a5] hover:text-white underline cursor-pointer"
                    >
                      System wechseln
                    </button>
                  </div>

                  <h3 className="text-sm font-black uppercase text-white mb-1 flex items-center gap-1.5">
                    {iosSteps[pwaStep].title}
                  </h3>
                  <p className="text-xs text-[#8b92a5] leading-relaxed mb-2">
                    {iosSteps[pwaStep].text}
                  </p>

                  {/* Render Screenshot Graphic */}
                  {iosSteps[pwaStep].renderGraphic()}

                  <div className="flex items-center gap-2 mt-4">
                    {pwaStep > 0 ? (
                      <button
                        onClick={() => setPwaStep((s) => s - 1)}
                        className="text-[10px] font-black uppercase tracking-widest text-[#8b92a5] hover:text-white transition-colors px-3 py-2 cursor-pointer"
                      >
                        Zurück
                      </button>
                    ) : (
                      <button
                        onClick={() => setSelectedOS(null)}
                        className="text-[10px] font-black uppercase tracking-widest text-[#8b92a5] hover:text-white transition-colors px-2 py-2 cursor-pointer"
                      >
                        Abbrechen
                      </button>
                    )}

                    {pwaStep < iosSteps.length - 1 ? (
                      <button
                        onClick={() => setPwaStep((s) => s + 1)}
                        className="ml-auto text-[10px] font-black uppercase tracking-widest text-white bg-[#ff5c3e] hover:bg-[#ff5c3e]/90 transition-colors px-4 py-2 rounded-lg oct-sm oct-bd-none cursor-pointer"
                      >
                        Weiter ({pwaStep + 1}/{iosSteps.length})
                      </button>
                    ) : (
                      <button
                        onClick={advanceToFeatureTour}
                        className="ml-auto text-[10px] font-black uppercase tracking-widest text-white bg-emerald-500 hover:bg-emerald-600 transition-colors px-4 py-2 rounded-lg oct-sm oct-bd-none cursor-pointer"
                      >
                        {doneLabel}
                      </button>
                    )}
                  </div>
                </div>
              )}

              {selectedOS === 'android' && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="text-[9px] font-black uppercase tracking-widest text-[#ff5c3e] flex items-center gap-1.5">
                      <AndroidIcon className="w-3.5 h-3.5 text-emerald-400" /> Android • Schritt {pwaStep + 1} / {androidSteps.length}
                    </div>
                    <button
                      onClick={() => setSelectedOS(null)}
                      className="text-[9px] font-bold text-[#8b92a5] hover:text-white underline cursor-pointer"
                    >
                      System wechseln
                    </button>
                  </div>

                  <h3 className="text-sm font-black uppercase text-white mb-1 flex items-center gap-1.5">
                    {androidSteps[pwaStep].title}
                  </h3>
                  <p className="text-xs text-[#8b92a5] leading-relaxed mb-2">
                    {androidSteps[pwaStep].text}
                  </p>

                  {androidSteps[pwaStep].renderGraphic()}

                  <div className="flex items-center gap-2 mt-4">
                    {pwaStep > 0 ? (
                      <button
                        onClick={() => setPwaStep((s) => s - 1)}
                        className="text-[10px] font-black uppercase tracking-widest text-[#8b92a5] hover:text-white transition-colors px-3 py-2 cursor-pointer"
                      >
                        Zurück
                      </button>
                    ) : (
                      <button
                        onClick={() => setSelectedOS(null)}
                        className="text-[10px] font-black uppercase tracking-widest text-[#8b92a5] hover:text-white transition-colors px-2 py-2 cursor-pointer"
                      >
                        Abbrechen
                      </button>
                    )}

                    {pwaStep < androidSteps.length - 1 ? (
                      <button
                        onClick={() => setPwaStep((s) => s + 1)}
                        className="ml-auto text-[10px] font-black uppercase tracking-widest text-white bg-[#ff5c3e] hover:bg-[#ff5c3e]/90 transition-colors px-4 py-2 rounded-lg oct-sm oct-bd-none cursor-pointer"
                      >
                        Weiter ({pwaStep + 1}/{androidSteps.length})
                      </button>
                    ) : (
                      <button
                        onClick={advanceToFeatureTour}
                        className="ml-auto text-[10px] font-black uppercase tracking-widest text-white bg-emerald-500 hover:bg-emerald-600 transition-colors px-4 py-2 rounded-lg oct-sm oct-bd-none cursor-pointer"
                      >
                        {doneLabel}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
  );
}
