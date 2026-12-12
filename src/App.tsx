import { HashRouter, Route, Routes } from 'react-router-dom'
import Backup from './screens/Backup'
import EntryScreen from './screens/EntryScreen'
import ExercisePicker from './screens/ExercisePicker'
import Exercises from './screens/Exercises'
import Home from './screens/Home'
import Session from './screens/Session'

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/session/:sessionId" element={<Session />} />
        <Route path="/session/:sessionId/add" element={<ExercisePicker />} />
        <Route path="/session/:sessionId/entry/:entryId" element={<EntryScreen />} />
        <Route path="/exercises" element={<Exercises />} />
        <Route path="/backup" element={<Backup />} />
        <Route path="*" element={<Home />} />
      </Routes>
    </HashRouter>
  )
}
