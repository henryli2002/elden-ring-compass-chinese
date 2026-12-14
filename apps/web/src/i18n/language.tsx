import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
  Fragment,
} from 'react';
import { selectLanguage, storageKey, type Language } from './text';

const Locale = createContext<(() => void) | undefined>(undefined);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<Language>('zh-CN');
  function apply(next: Language) {
    selectLanguage(next);
    setCurrent(next);
  }
  useEffect(() => {
    try {
      if (localStorage.getItem(storageKey) === 'en') apply('en');
    } catch {
      /* Storage may be disabled. */
    }
  }, []);
  function toggle() {
    const next = current === 'en' ? 'zh-CN' : 'en';
    apply(next);
    try {
      localStorage.setItem(storageKey, next);
    } catch {
      /* session only */
    }
  }
  // Rebuild memoized table/Leaflet renderers, keeping the save registry mounted.
  return (
    <Locale.Provider value={toggle}>
      <Fragment key={current}>{children}</Fragment>
    </Locale.Provider>
  );
}
export function LanguageButton() {
  const toggle = useContext(Locale);
  return (
    <button
      type='button'
      onClick={toggle}
      className='shrink-0 rounded-md border px-2 py-1 text-xs hover:bg-muted'
      aria-label='简体中文 / English'
    >
      中 / EN
    </button>
  );
}
