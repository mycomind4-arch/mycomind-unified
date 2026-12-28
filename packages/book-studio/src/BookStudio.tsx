import { useEffect } from 'react';
import App from './App';
import { startMyCoMindBookSync } from './lib/mycomind-book-sync';
import ErrorBoundary from './components/ErrorBoundary';
import './styles/book-studio.css';

/** Mounts Book Studio and mirrors its IndexedDB library to the local MyCoMind agent API. */
export function BookStudio() {
  useEffect(() => startMyCoMindBookSync(), []);
  return (
    <div id="perch-book-studio">
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </div>
  );
}
