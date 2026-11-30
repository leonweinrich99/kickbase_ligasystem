import { X, ArrowLeft, ChevronLeft } from './icons';

// Einheitlicher Schließen-Button (App-weiter Mehrheitsstandard) - ersetzt die
// vielen leicht unterschiedlichen Varianten (verschiedene Größen, teils reines
// "✕"-Textzeichen statt Icon), die historisch entstanden sind.
export default function CloseButton({ onClick, className = '', size = 'default', ...props }) {
  const sizeClasses = size === 'compact' ? 'w-8 h-8' : 'w-10 h-10';
  const iconSize = size === 'compact' ? 14 : 18;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Schließen"
      className={`oct-md shrink-0 flex items-center justify-center bg-[#171717] border border-[#2e2e2e] rounded-xl text-[#8b92a5] hover:text-white hover:border-[#404040] active:scale-95 transition-colors cursor-pointer ${sizeClasses} ${className}`}
      {...props}
    >
      <X size={iconSize} strokeWidth={2.5} />
    </button>
  );
}

// Einheitlicher, moderner Zurueck-Icon-Button im selben rounded-xl-Stil wie
// CloseButton / Trading-Advisor-Buttons (fuer Manager- & Spieler-Detailseiten).
export function IconBackButton({ onClick, className = '', size = 'default', ...props }) {
  const sizeClasses = size === 'compact' ? 'w-8 h-8' : 'w-10 h-10';
  const iconSize = size === 'compact' ? 15 : 18;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Zurück"
      className={`oct-md shrink-0 flex items-center justify-center bg-[#171717] border border-[#2e2e2e] rounded-xl text-gray-200 hover:text-white hover:border-[#404040] active:scale-95 transition-colors cursor-pointer ${sizeClasses} ${className}`}
      {...props}
    >
      <ArrowLeft size={iconSize} strokeWidth={2.4} />
    </button>
  );
}

// Einheitlicher Icon-Button (z.B. "Daten aktualisieren" im Admin-Header) im
// exakt gleichen Stil wie CloseButton / IconBackButton.
export function IconActionButton({ onClick, icon: Icon, label, iconClassName = '', className = '', size = 'default', ...props }) {
  const sizeClasses = size === 'compact' ? 'w-8 h-8' : 'w-10 h-10';
  const iconSize = size === 'compact' ? 14 : 18;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`oct-md shrink-0 flex items-center justify-center bg-[#171717] border border-[#2e2e2e] rounded-xl text-gray-200 hover:text-white hover:border-[#404040] active:scale-95 transition-colors cursor-pointer disabled:cursor-default disabled:active:scale-100 ${sizeClasses} ${className}`}
      {...props}
    >
      {Icon && <Icon size={iconSize} strokeWidth={2.4} className={iconClassName} />}
    </button>
  );
}

// Einheitlicher Aktions-Button fuer Detail-Header (z.B. "Vergleichen" im
// Manager-Profil) im selben rounded-xl-Design wie IconBackButton / CloseButton.
export function SubpageActionButton({ onClick, icon: Icon, label, iconClassName = '', className = '', ...props }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`oct-md shrink-0 h-10 px-3.5 inline-flex items-center gap-2 bg-[#171717] border border-[#2e2e2e] rounded-xl text-xs font-bold text-gray-200 hover:text-white hover:border-[#404040] active:scale-95 transition-colors cursor-pointer ${className}`}
      {...props}
    >
      {Icon && <Icon size={15} strokeWidth={2.3} className={`shrink-0 ${iconClassName}`} />}
      {label && <span className="whitespace-nowrap">{label}</span>}
    </button>
  );
}

// Zurück-Button mit Pfeil + Text (Mehrheitsstandard für "Zurück"-Navigation,
// z.B. UserDetail/CompareView) - eigene Komponente, damit Icon/Text/Hover
// überall exakt gleich sind.
export function BackButton({ onClick, label = 'Zurück', className = '' }) {
  return (
    <button
      onClick={onClick}
      className={`group flex items-center gap-2 text-[#8b92a5] hover:text-white transition-colors ${className}`}
    >
      <ChevronLeft size={20} strokeWidth={2.5} className="group-hover:-translate-x-1 transition-transform" />
      <span className="font-bold text-sm">{label}</span>
    </button>
  );
}
