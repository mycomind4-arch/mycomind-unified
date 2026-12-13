import App from './App';
import ErrorBoundary from './components/ErrorBoundary';
import './styles/book-studio.css';

/** Mounts the original PerchReedsy editor inside the MycoMind application shell. */
export function BookStudio() {
  return (
    <div id="perch-book-studio">
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </div>
  );
}
