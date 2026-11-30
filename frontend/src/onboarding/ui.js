// Gemeinsame Klassen für Neulings-Reise, Bewerbung & Gastmodus – exakt nach
// den bestehenden App-Referenzen, damit alles im Oktagon-Design bleibt:
//   Inputs        -> Profile.jsx / AdminMessengerCard.jsx
//   Primary-Button -> AdminMessengerCard.jsx (Senden)
//   Modal-Hülle   -> PushPromptModal.jsx
//   Icon-Buttons  -> ui/CloseButton.jsx
// Runde Formen bekommen oct-*/hex-beacon (siehe index.css "OKTAGON / CHAMFERED UI SYSTEM").

export const MODAL_SHELL = 'oct-box rounded-2xl bg-[#141414] border border-[#2e2e2e] shadow-2xl';

export const INPUT = 'oct-md w-full bg-[#0a0a0d] border border-[#2a2a30] rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-[#626978] focus:outline-none focus:border-[#ff5c3e] transition-colors';
export const INPUT_LG = 'oct-md w-full bg-[#0a0a0d] border border-[#2a2a30] rounded-xl px-4 py-3.5 text-base text-white placeholder-[#626978] focus:outline-none focus:border-[#ff5c3e] transition-colors';

const PRIMARY_BASE = 'oct-md oct-bd-none rounded-xl bg-[#ff5c3e] hover:bg-[#ff4b2b] text-white text-[11px] font-black uppercase tracking-widest transition-all active:scale-[0.99] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-[0_8px_20px_-10px_rgba(255,92,62,0.75)]';
export const BTN_PRIMARY = `${PRIMARY_BASE} w-full py-3`;
export const BTN_PRIMARY_INLINE = `${PRIMARY_BASE} px-5 py-2.5`;

export const BTN_SECONDARY = 'oct-md w-full py-3 rounded-xl bg-[#171717] border border-[#2e2e2e] hover:border-[#404040] text-gray-200 hover:text-white text-[11px] font-black uppercase tracking-widest transition-colors active:scale-[0.99] cursor-pointer';

export const BTN_GHOST = 'text-[10px] font-black uppercase tracking-widest text-[#8b92a5] hover:text-white transition-colors px-2 py-2 cursor-pointer';

// Auswahl-Kachel (Antworten, Optionen)
export const OPTION = (selected, tone = 'accent') => `oct-md w-full text-left px-4 py-3 rounded-xl border flex items-center gap-3 transition-colors cursor-pointer ${
  selected
    ? tone === 'green' ? 'oct-bd-green bg-emerald-500/10 border-emerald-500/60' : 'oct-bd-accent bg-[#ff5c3e]/15 border-[#ff5c3e]'
    : 'bg-[#171717] border-[#2e2e2e] hover:border-[#404040]'
}`;

// Kleiner Auswahl-Indikator rechts in einer Option (Oktagon statt Kreis)
export const OPTION_MARK = (selected, tone = 'accent') => `oct-sm oct-bd-none w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
  selected
    ? tone === 'green' ? 'bg-emerald-500 text-black' : 'bg-[#ff5c3e] text-white'
    : 'bg-[#2e2e2e]'
}`;

// Kleine Chips (z.B. "Woher kennst du uns?")
export const CHIP = (selected) => `oct-sm px-2.5 py-2 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
  selected ? 'oct-bd-accent bg-[#ff5c3e]/15 border-[#ff5c3e] text-white' : 'bg-[#171717] border-[#2e2e2e] text-[#8b92a5] hover:text-white'
}`;

export const LABEL = 'block text-[10px] font-black uppercase tracking-[0.16em] text-[#626978] mb-1.5';
