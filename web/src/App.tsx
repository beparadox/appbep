import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import Home from './pages/Home';
import NotFound from './pages/NotFound';
import FunhouseEntrance from './funhouse/Entrance';
import FunhouseRoom from './funhouse/Room';
import Projects from './pages/Projects';
import Contact from './pages/Contact';
import SkillTester from './skilltester/SkillTester';

// Loaded only when someone opens a card.
const BirthdayCard = lazy(() => import('./birthday/BirthdayCard'));
// Unlinked on purpose: a running joke for whoever knows the address.
const FirstOfTheMonth = lazy(() => import('./payday/FirstOfTheMonth'));

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/projects" element={<Projects />} />
      <Route path="/contact" element={<Contact />} />
      <Route path="/funhouse" element={<FunhouseEntrance />} />
      <Route path="/funhouse/:roomId" element={<FunhouseRoom />} />
      <Route path="/funhouse/arcade/skill-tester" element={<SkillTester />} />
      <Route
        path="/birthday/:id"
        element={
          <Suspense fallback={null}>
            <BirthdayCard />
          </Suspense>
        }
      />
      <Route
        path="/first-of-the-month"
        element={
          <Suspense fallback={null}>
            <FirstOfTheMonth />
          </Suspense>
        }
      />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
