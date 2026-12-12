import { HashRouter, Route, Routes } from 'react-router-dom'

function Placeholder({ name }: { name: string }) {
  return <h1>{name}</h1>
}

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Placeholder name="Workout Tracker" />} />
        <Route path="/session/:sessionId" element={<Placeholder name="Session" />} />
        <Route path="/session/:sessionId/add" element={<Placeholder name="Add exercise" />} />
        <Route path="/session/:sessionId/entry/:entryId" element={<Placeholder name="Entry" />} />
        <Route path="/exercises" element={<Placeholder name="Exercises" />} />
        <Route path="/backup" element={<Placeholder name="Backup" />} />
      </Routes>
    </HashRouter>
  )
}
