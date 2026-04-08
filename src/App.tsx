import { useState } from 'react'
import { Layout, Calendar, CheckSquare, Upload } from 'lucide-react'
// Components will be imported here
import Dashboard from './components/Dashboard'
import CalendarView from './components/CalendarView'
import FileUploader from './components/FileUploader'

function App() {
    const [view, setView] = useState<'dashboard' | 'calendar' | 'upload'>('dashboard')

    return (
        <div className="layout" style={{ display: 'flex', width: '100%' }}>
            {/* Sidebar */}
            <aside style={{
                width: '240px',
                borderRight: '1px solid var(--color-border)',
                background: 'var(--color-surface)',
                padding: '24px 12px',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px'
            }}>
                <div style={{ padding: '0 12px 24px 12px', fontWeight: 600, fontSize: '18px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div style={{ width: 24, height: 24, background: 'var(--color-accent)', borderRadius: 4 }}></div>
                    MasteryFlow
                </div>

                <button
                    className={`btn-ghost ${view === 'dashboard' ? 'active' : ''}`}
                    style={{ justifyContent: 'flex-start', background: view === 'dashboard' ? 'rgba(0,0,0,0.04)' : '' }}
                    onClick={() => setView('dashboard')}
                >
                    <CheckSquare size={18} /> Dagens Gjøremål
                </button>

                <button
                    className={`btn-ghost ${view === 'calendar' ? 'active' : ''}`}
                    style={{ justifyContent: 'flex-start', background: view === 'calendar' ? 'rgba(0,0,0,0.04)' : '' }}
                    onClick={() => setView('calendar')}
                >
                    <Calendar size={18} /> Kalenderoversikt
                </button>

                <button
                    className={`btn-ghost ${view === 'upload' ? 'active' : ''}`}
                    style={{ justifyContent: 'flex-start', background: view === 'upload' ? 'rgba(0,0,0,0.04)' : '' }}
                    onClick={() => setView('upload')}
                >
                    <Upload size={18} /> Last opp timeplan
                </button>
            </aside>

            {/* Main Content */}
            <main style={{ flex: 1, overflowY: 'auto' }}>
                <div className="container">
                    {view === 'dashboard' && <Dashboard />}
                    {view === 'calendar' && <CalendarView />}
                    {view === 'upload' && <FileUploader />}
                </div>
            </main>
        </div>
    )
}

export default App
