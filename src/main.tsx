import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { ErrorGuard } from './ui/ErrorGuard'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorGuard>
      <App />
    </ErrorGuard>
  </StrictMode>,
)
