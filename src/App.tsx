import { HashRouter, Route, Routes } from 'react-router-dom'
import EntryScreen from './screens/EntryScreen'
import ExercisePicker from './screens/ExercisePicker'
import Home from './screens/Home'
import Session from './screens/Session'

function Placeholder({ name }: { name: string }) {
  return <h1>{name}</h1>
}

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/session/:sessionId" element={<Session />} />
        <Route path="/session/:sessionId/add" element={<ExercisePicker />} />
        <Route path="/session/:sessionId/entry/:entryId" element={<EntryScreen />} />
        <Route path="/exercises" element={<Placeholder name="Exercises" />} />
        <Route path="/backup" element={<Placeholder name="Backup" />} />
      </Routes>
    </HashRouter>
  )
}
