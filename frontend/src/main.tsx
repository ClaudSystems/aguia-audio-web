import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import Portao from './web/Portao';
import './index.css';

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <Portao />
    </StrictMode>,
);
