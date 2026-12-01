import React, { useEffect, useState } from 'react';
import { Sparkles, Gift, Wrench, ChevronRight } from 'lucide-react';
import { BottomDrawer } from './BottomDrawer';
import changelogData from '../../data/changelog.json';

interface VersionInfo {
  version: string;
  date: string;
  features?: string[];
  fixes?: string[];
}

export const ChangelogViewer: React.FC<{
  buttonClassName?: string;
}> = ({ buttonClassName }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [hasNewUpdate, setHasNewUpdate] = useState(false);
  
  const currentVersion = import.meta.env.VITE_APP_VERSION || '1.0.0';
  const versions: VersionInfo[] = changelogData.versions;

  useEffect(() => {
    const lastSeen = localStorage.getItem('lastSeenVersion');
    if (lastSeen !== currentVersion) {
      setHasNewUpdate(true);
    }
  }, [currentVersion]);

  const handleOpen = () => {
    setIsOpen(true);
    setHasNewUpdate(false);
    localStorage.setItem('lastSeenVersion', currentVersion);
  };

  return (
    <>
      <div 
        onClick={handleOpen}
        className={buttonClassName || "flex items-center justify-between p-4 active:bg-black/5 dark:active:bg-white/10 transition-colors cursor-pointer group"}
      >
        <div className="flex items-center gap-3">
          <div className="text-apple-blue relative">
            <Sparkles size={20} />
            {hasNewUpdate && (
              <div className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-white dark:border-[#1C1C1E]" />
            )}
          </div>
          <span className="font-medium text-sm">O que há de novo?</span>
        </div>
        <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-apple-gray uppercase tracking-widest">v{currentVersion}</span>
            <ChevronRight size={16} className="text-apple-light-gray group-active:text-apple-blue transition-colors" />
        </div>
      </div>

      <BottomDrawer
        open={isOpen}
        onOpenChange={setIsOpen}
        title={`Novidades (v${currentVersion})`}
      >
        <div className="space-y-6 py-4">
          {versions.slice(0, 3).map((v, idx) => (
            <div key={v.version} className={`space-y-3 ${idx !== 0 ? 'opacity-60' : ''}`}>
              <div className="flex items-center justify-between">
                <h3 className="font-black text-lg text-apple-text tracking-tight">
                  {v.version}
                  {idx === 0 && <span className="ml-2 text-[10px] bg-apple-blue/10 text-apple-blue px-2 py-0.5 rounded-full uppercase tracking-wider">Atual</span>}
                </h3>
                <span className="text-[11px] font-bold text-apple-gray uppercase tracking-wider">
                  {v.date.split('-').reverse().join('/')}
                </span>
              </div>

              {v.features && v.features.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-apple-blue">
                    <Gift size={14} />
                    <span className="text-[11px] font-black uppercase tracking-wider">Novidades</span>
                  </div>
                  <ul className="space-y-1.5">
                    {v.features.map((feat, i) => (
                      <li key={i} className="flex items-start gap-2 text-[13px] font-medium text-apple-gray leading-tight">
                        <span className="text-apple-blue mt-0.5">•</span>
                        {feat}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {v.fixes && v.fixes.length > 0 && (
                <div className="space-y-2 mt-4">
                  <div className="flex items-center gap-1.5 text-orange-500">
                    <Wrench size={14} />
                    <span className="text-[11px] font-black uppercase tracking-wider">Correções</span>
                  </div>
                  <ul className="space-y-1.5">
                    {v.fixes.map((fix, i) => (
                      <li key={i} className="flex items-start gap-2 text-[13px] font-medium text-apple-gray leading-tight">
                        <span className="text-orange-500 mt-0.5">•</span>
                        {fix}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ))}
        </div>
      </BottomDrawer>
    </>
  );
};
