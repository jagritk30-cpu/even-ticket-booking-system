import { useEffect } from 'react';

export function usePageTitle(title: string): void {
  useEffect(() => {
    document.title = `${title} | Event Ticket Booking System`;
  }, [title]);
}
