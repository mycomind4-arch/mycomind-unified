import '@mycomind/newsletter-components/styles.css'; import React from 'react'; import {createRoot} from 'react-dom/client'; import './style.css';
function App(){return <main><h1>Your new app</h1><p>Built with MycoMind. Replace this starter with your idea.</p></main>}
createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);
