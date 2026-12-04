'use client';
import { createContext, useCallback, useContext, useState } from 'react';
import { Toast, ToastContainer } from 'react-bootstrap';

type Type = 'ok' | 'erreur' | 'alerte';
type Notif = { id: number; message: string; type: Type };
const Contexte = createContext<(message: string, type?: Type) => void>(() => {});
export const useToast = () => useContext(Contexte);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [notifs, setNotifs] = useState<Notif[]>([]);
  const notifier = useCallback((message: string, type: Type = 'ok') => {
    const id = Date.now() + Math.random();
    setNotifs(n => [...n, { id, message, type }]);
  }, []);
  const fermer = (id: number) => setNotifs(n => n.filter(x => x.id !== id));
  return (
    <Contexte.Provider value={notifier}>
      {children}
      <ToastContainer position="bottom-end" className="p-3" style={{ zIndex: 2000, position: 'fixed' }} aria-live="polite">
        {notifs.map(n => (
          <Toast key={n.id} onClose={() => fermer(n.id)} show autohide delay={5500} className={`t-${n.type}`}>
            <Toast.Body className="d-flex justify-content-between gap-3 py-3">
              <span>{n.message}</span>
              <button type="button" className="btn-close" aria-label="Fermer la notification" onClick={() => fermer(n.id)} />
            </Toast.Body>
          </Toast>
        ))}
      </ToastContainer>
    </Contexte.Provider>
  );
}
