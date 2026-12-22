import { useEffect } from 'react';
import { useLocation } from 'react-router';

/** Прокручує до елемента з #hash адреси, щойно дані сторінки завантажились (React Router сам цього не робить). */
export function useScrollToHash(ready: boolean) {
  const { hash, key } = useLocation();
  useEffect(() => {
    if (ready && hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [ready, hash, key]);
}
