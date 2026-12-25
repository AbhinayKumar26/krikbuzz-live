import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import MatchCentrePage from './pages/MatchCentrePage';
import AuthPage from './pages/AuthPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<MatchCentrePage />} />
        <Route path="/match/:id" element={<MatchCentrePage />} />
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/signup" element={<AuthPage mode="signup" />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
